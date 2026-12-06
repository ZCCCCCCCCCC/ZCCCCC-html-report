"""Check offline HTML/CSS dependencies, the asset manifest and release paths."""

import argparse
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

CSS_URL = re.compile(r"""url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]+))\s*\)""", re.I)
CSS_IMPORT = re.compile(r"""@import\s+["']([^"']+)["']""", re.I)
CSS_COMMENT = re.compile(r"/\*.*?\*/", re.S)
PAGE_URL = re.compile(r"""\burl["']?\s*:\s*["']([^"']+)["']""")
ASSET_ID = re.compile(r"[a-z0-9][a-z0-9._-]*")
SENSITIVE = re.compile(
    r"-----BEGIN [A-Z ]*PRIVATE KEY-----|[?&](?:token|api_key|access_token|password)=[^\s\"']+"
    r"|(?:file://|[a-z]:[/\\])(?:[^\s\"']*[/\\])?users[/\\]",
    re.I,
)

FETCH_TAGS = {
    "audio": ("src",), "embed": ("src",), "iframe": ("src",), "img": ("src",),
    "input": ("src",), "object": ("data",), "script": ("src",), "source": ("src",),
    "track": ("src",), "video": ("src", "poster", "data-src"),
}
MEDIA_TAGS = {"audio", "img", "source", "track", "video"}
LOAD_REL = {"stylesheet", "preload", "modulepreload", "icon", "manifest", "prefetch", "preconnect", "dns-prefetch"}
KINDS = {"font", "image", "video", "audio", "document", "other"}
STATES = {"available", "missing", "restricted"}
SCHEMA_FIELDS = {"id", "kind", "source", "version", "license", "visibility", "status"}


def css_urls(text):
    text = CSS_COMMENT.sub("", text)
    yield from (next(part for part in match.groups() if part is not None) for match in CSS_URL.finditer(text))
    yield from CSS_IMPORT.findall(text)


def srcset_urls(text):
    # A data URL can contain commas; only split its descriptor and the following candidates.
    while text:
        text = text.lstrip(", \t\n\r")
        match = re.match(r"\S+" if text.startswith("data:") else r"[^,\s]+", text)
        if not match:
            break
        value = match[0]
        yield value.rstrip(",")
        remainder = text[match.end():]
        if value.endswith(","):
            text = remainder
        else:
            _, _, text = remainder.partition(",")


class Dependencies(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.urls = []
        self.ids = []
        self.style = False

    def handle_starttag(self, tag, pairs):
        attributes = dict(pairs)
        line, _ = self.getpos()
        for key in FETCH_TAGS.get(tag, ()):
            if attributes.get(key):
                self.urls.append((attributes[key], tag in MEDIA_TAGS, False, line))
        if tag in {"img", "source"} and attributes.get("srcset"):
            self.urls.extend((url, True, False, line) for url in srcset_urls(attributes["srcset"]))
        if tag == "link" and LOAD_REL.intersection(attributes.get("rel", "").lower().split()) and attributes.get("href"):
            self.urls.append((attributes["href"], False, False, line))
        if tag == "a" and attributes.get("href"):
            self.urls.append((attributes["href"], False, True, line))
        if attributes.get("style"):
            self.urls.extend((url, False, False, line) for url in css_urls(attributes["style"]))
        if "data-report-asset" in attributes:
            self.ids.append((attributes["data-report-asset"], line))
        if tag == "style":
            self.style = True

    def handle_endtag(self, tag):
        if tag == "style":
            self.style = False

    def handle_data(self, text):
        if self.style:
            line, _ = self.getpos()
            self.urls.extend((url, False, False, line) for url in css_urls(text))


def local_path(value, base, root, *, allow_link=False):
    url = urlsplit(value.strip())
    if not url.path and not url.netloc and not url.scheme:
        return None
    if url.scheme == "data" or value == "about:blank":
        return None
    if allow_link and url.scheme in {"http", "https", "mailto", "tel"}:
        return None
    if url.scheme or url.netloc or url.path.startswith("/") or "\\" in url.path:
        raise ValueError(f"not a portable relative URL: {value}")
    path = (base / unquote(url.path)).resolve()
    if not path.is_relative_to(root):
        raise ValueError(f"references a file outside the bundle: {value}")
    if not path.is_file():
        raise ValueError(f"missing file: {value}")
    return path


def load_manifest(file, root, errors):
    try:
        manifest = json.loads(file.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        errors.append(f"asset manifest: {error}")
        return {}, {}
    if not isinstance(manifest, dict) or set(manifest) != {"schema_version", "assets"} or \
        type(manifest["schema_version"]) is not int or manifest["schema_version"] != 1 or \
        not isinstance(manifest["assets"], list):
        errors.append("asset manifest: expected schema_version 1 and an assets array")
        return {}, {}
    entries = {}
    files = {}
    for index, entry in enumerate(manifest["assets"], 1):
        prefix = f"asset manifest entry {index}"
        try:
            if not isinstance(entry, dict) or not SCHEMA_FIELDS <= entry.keys() or \
                entry.keys() - SCHEMA_FIELDS - {"path", "placeholder"} or \
                not all(isinstance(item, str) and item.strip() for item in entry.values()):
                raise ValueError("invalid or missing fields")
            asset_id = entry["id"]
            if not ASSET_ID.fullmatch(asset_id) or asset_id in entries:
                raise ValueError(f"invalid or duplicate id {asset_id}")
            if entry["kind"] not in KINDS or entry["status"] not in STATES or entry["visibility"] not in {"public", "internal"}:
                raise ValueError("invalid asset kind, status or visibility")
            if entry["status"] == "available":
                value = entry.get("path", "")
                if not value or ".." in Path(value).parts or "?" in value or "#" in value:
                    raise ValueError("expected a bundle-relative file path")
                path = local_path(value, root, root)
                if path is None:
                    raise ValueError("expected a local asset file")
                files[path] = entry
            elif "path" in entry or not entry.get("placeholder"):
                raise ValueError("unavailable assets need a placeholder and must omit the file path")
            entries[asset_id] = entry
        except ValueError as error:
            errors.append(f"{prefix}: {error}")
    return entries, files


def check(root, manifest, public=False, forbidden=()):
    errors = []
    entries, files = load_manifest(manifest, root, errors)
    checked = 0
    for file in sorted(root.rglob("*")):
        if not file.is_file():
            continue
        relative = file.relative_to(root)
        if public and (any(part.lower() in {".git", "history"} for part in relative.parts)
                       or relative.name.lower() in {".env", "execution.jsonl", "case-sources.json"}):
            errors.append(f"{relative}: internal path in public bundle")
        if file.suffix.lower() not in {".html", ".css", ".js", ".json", ".jsonl", ".svg", ".vtt"} or file == manifest:
            continue
        source = file.read_text(encoding="utf-8-sig")
        if public and (SENSITIVE.search(source) or any(value in source for value in forbidden)):
            errors.append(f"{relative}: sensitive reference in public bundle")
        urls = []
        if file.suffix.lower() == ".css":
            urls = [(url, False, False, 0) for url in css_urls(source)]
        elif file.suffix.lower() in {".html", ".svg"}:
            document = Dependencies()
            document.feed(source)
            urls = document.urls
            if "[STRUCTURE]" in source and "[/STRUCTURE]" in source:
                structure = source.split("[STRUCTURE]", 1)[1].split("[/STRUCTURE]", 1)[0]
                urls.extend((url, False, False, 0) for url in PAGE_URL.findall(structure))
            for asset_id, line in document.ids:
                if asset_id not in entries:
                    errors.append(f"{relative}:{line}: unknown asset id {asset_id}")
                elif public and entries[asset_id]["visibility"] != "public":
                    errors.append(f"{relative}:{line}: internal asset referenced by public page")
        for value, media, link, line in urls:
            checked += 1
            try:
                path = local_path(value, file.parent, root, allow_link=link)
                if media and path is not None and path not in files:
                    raise ValueError(f"media is not registered in the asset manifest: {value}")
                if public and path in files and files[path]["visibility"] != "public":
                    raise ValueError(f"asset is internal: {value}")
            except ValueError as error:
                errors.append(f"{relative}:{line}: {error}")
    if public:
        errors.extend(f"asset {entry['id']}: internal entry in the public manifest"
                      for entry in entries.values() if entry["visibility"] != "public")
        errors.extend(f"asset {entry['id']}: sensitive public metadata"
                      for entry in entries.values() if entry["visibility"] == "public"
                      and any(SENSITIVE.search(value) or any(item in value for item in forbidden)
                              for value in entry.values()))
    return entries, checked, errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="assembled report root")
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--public", action="store_true")
    parser.add_argument("--public-index", type=Path, help="write allowlisted public metadata")
    parser.add_argument("--forbidden-text-file", type=Path, help="one private literal per line to reject in public files")
    args = parser.parse_args()
    root = args.root.resolve()
    manifest = (args.manifest or root / "assets/manifest.json").resolve()
    forbidden = tuple(line.strip() for line in args.forbidden_text_file.read_text(encoding="utf-8-sig").splitlines()
                      if line.strip()) if args.forbidden_text_file else ()
    entries, checked, errors = check(root, manifest, args.public, forbidden)
    if not errors and args.public_index:
        public_fields = {"id", "kind", "path", "version", "license", "status", "placeholder"}
        published = [{key: value for key, value in item.items() if key in public_fields}
                     for item in entries.values() if item["visibility"] == "public"]
        for item in published:
            if any(SENSITIVE.search(value) or any(secret in value for secret in forbidden) for value in item.values()):
                errors.append(f"asset {item['id']}: sensitive public metadata")
            item.update(source="Source recorded in the internal inventory", visibility="public")
        if not errors:
            args.public_index.write_text(json.dumps({"schema_version": 1, "assets": published}, ensure_ascii=False, indent=2) + "\n",
                                         encoding="utf-8")
    print(json.dumps({"status": "fail" if errors else "pass", "checked_references": checked,
                      "registered_assets": len(entries), "errors": errors}, ensure_ascii=True, indent=2))
    return bool(errors)


if __name__ == "__main__":
    sys.exit(main())
