"""Assemble the original nine examples as a standalone, offline demo."""

import argparse
import json
import re
import shutil
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def stage(destination, components=False):
    if destination.exists():
        raise FileExistsError(f"Choose a new demo output directory: {destination}")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".staging-demo-", dir=destination.parent) as temp:
        bundle = Path(temp) / "demo"
        shutil.copytree(ROOT / "template", bundle)
        entry = bundle / "index.html"
        document = entry.read_text(encoding="utf-8")
        document = document.replace('url: "../examples/', 'url: "pages/')
        examples = ROOT / "examples"
        component_pages = json.loads((examples / "components.json").read_text(encoding="utf-8"))
        if components:
            chapter = {"chapter": "通用展示组件", "prefix": "C08", "pages": [
                {"title": item["title"], "url": "pages/" + item["file"], "bridge": True}
                for item in component_pages
            ]}
            structure_end = document.index("        ];", document.index("var structure"))
            # The demo chapter inherits the established violet chapter accent.
            document = document[:structure_end].rstrip() + ",\n            " + json.dumps(
                chapter, ensure_ascii=False
            ) + "\n" + document[structure_end:]
            document = document.replace("'C07': '#94a3b8'", "'C07': '#94a3b8',\n            'C08': '#6366f1'")
        entry.write_text(document, encoding="utf-8")

        pages = bundle / "pages"
        pages.mkdir()
        optional = {item["file"] for item in component_pages}
        for file in sorted(examples.glob("*.html")):
            if not components and file.name in optional:
                continue
            document = file.read_text(encoding="utf-8")
            document = document.replace('="../template/', '="../')
            document = re.sub(r'<script type="application/json" data-src="(data/[\w.-]+\.json)"></script>',
                              lambda match: embed_data(examples, match[1]), document)
            (pages / file.name).write_text(document, encoding="utf-8")
        sample_assets = examples / "component-media"
        if components and sample_assets.exists():
            shutil.copytree(sample_assets / "files", bundle / "media" / "component-demo", dirs_exist_ok=True)
            manifest = bundle / "assets/manifest.json"
            data = json.loads(manifest.read_text(encoding="utf-8"))
            data["assets"].extend(json.loads((sample_assets / "manifest.json").read_text(encoding="utf-8")))
            manifest.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        bundle.rename(destination)


def embed_data(root, filename):
    data = json.loads((root / filename).read_text(encoding="utf-8"))
    text = json.dumps(data, ensure_ascii=False).replace("<", r"\u003c")
    return '<script type="application/json">' + text + "</script>"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="New folder for the standalone demo")
    parser.add_argument("--components", action="store_true", help="Include the P3.2 component examples")
    args = parser.parse_args()
    destination = args.destination.resolve()
    try:
        stage(destination, args.components)
    except OSError as error:
        parser.exit(1, f"{error}\n")
    print(destination / "index.html")
