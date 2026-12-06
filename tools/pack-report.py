"""Package an assembled HTML report as an offline share ZIP."""
import argparse
import importlib.util
import json
import stat
import sys
import zipfile
from pathlib import Path
from urllib.parse import unquote

spec = importlib.util.spec_from_file_location("report_assets", Path(__file__).with_name("check-assets.py"))
assets = importlib.util.module_from_spec(spec)
spec.loader.exec_module(assets)

ROOT_FILES = {"index.html", "player.js", "player-bridge.js", "asset-status.js",
              "fonts.css", "tailwind.css", "page-behavior.css"}
RUNTIME = {"pages", "media", "fonts", "assets", "components"}
EXT = {".html", ".css", ".js", ".mjs", ".json", ".svg", ".png", ".jpg", ".jpeg",
       ".webp", ".avif", ".gif", ".ico", ".mp4", ".webm", ".mp3", ".wav", ".ogg",
       ".vtt", ".woff", ".woff2", ".ttf", ".otf", ".glb", ".gltf", ".bin", ".wasm"}
REGISTERED_DOC_EXT = {".csv", ".pdf", ".docx", ".pptx", ".xlsx", ".txt"}
EXCLUDED = {"source", "sources", "raw", "draft", "drafts", "backup", "backups",
            "history", "node_modules", "qa", "tools", "__pycache__"}
GUIDE = """使用说明

1. 请完整解压 ZIP，不要在压缩包窗口内直接播放。
2. 用 Edge 或 Chrome 打开「点此开始演示.html」。
3. 请保留目录结构；手机静态预览请使用另发的 PDF（如果有）。
"""
START = """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<title>点此开始演示</title><meta http-equiv="refresh" content="0;url=index.html">
<a href="index.html">点此开始演示</a></html>
"""


def runtime_files(root):
    manifest = root / "assets/manifest.json"
    data = json.loads(manifest.read_text(encoding="utf-8-sig"))
    registered_documents = {unquote(entry["path"]) for entry in data.get("assets", [])
                            if isinstance(entry, dict) and entry.get("status") == "available"
                            and isinstance(entry.get("path"), str)}
    for path in sorted(root.iterdir()):
        if path.name.startswith(".") or path.is_symlink() or not path.resolve().is_relative_to(root):
            continue
        if path.is_file() and path.name in ROOT_FILES:
            yield path
        if not path.is_dir() or path.name not in RUNTIME:
            continue
        for item in sorted(path.rglob("*")):
            rel = item.relative_to(root)
            if not item.is_file() or any(part.startswith(".") or part.casefold() in EXCLUDED for part in rel.parts):
                continue
            links = [root.joinpath(*rel.parts[:i]) for i in range(1, len(rel.parts)+1)]
            if any(p.is_symlink() or getattr(p.lstat(), "st_file_attributes", 0) &
                   getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0) for p in links):
                continue
            if not item.resolve().is_relative_to(root):
                continue
            approved_document = item.suffix.lower() in REGISTERED_DOC_EXT and rel.as_posix() in registered_documents
            if item.suffix.lower() in EXT or approved_document or item.name.upper().startswith(("LICENSE", "OFL", "NOTICE")):
                yield item


def pack(root, output, public=False):
    root, output = root.resolve(), output.resolve()
    if not (root / "index.html").is_file() or not (root / "pages").is_dir():
        raise ValueError("Expected an assembled folder with index.html and pages/.")
    if not (root / "assets/manifest.json").is_file():
        raise ValueError("Expected assets/manifest.json in the assembled report.")
    if output.suffix.lower() != ".zip" or output.is_relative_to(root):
        raise ValueError("Write a .zip outside the assembled report folder.")
    if output.exists():
        raise FileExistsError(f"Not overwriting existing file: {output}")

    import shutil
    import tempfile
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".report-release-", dir=output.parent) as tmp:
        stage = Path(tmp) / "bundle"
        stage.mkdir()
        for file in runtime_files(root):
            target = stage / file.relative_to(root)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(file, target)
        (stage / "点此开始演示.html").write_text(START, encoding="utf-8")
        (stage / "使用说明.txt").write_text(GUIDE, encoding="utf-8-sig")
        manifest = stage / "assets/manifest.json"
        if not manifest.is_file():
            raise ValueError("Expected assets/manifest.json in the assembled report.")
        _, checked, errors = assets.check(stage, manifest, public, ())
        if errors:
            raise ValueError("Release checks failed:\n" + "\n".join(errors))
        archive = Path(tmp) / "release.zip"
        with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=5) as zip_file:
            for file in sorted(stage.rglob("*")):
                if file.is_file():
                    zip_file.write(file, output.stem + "/" + file.relative_to(stage).as_posix())
        with zipfile.ZipFile(archive) as zip_file:
            bad = zip_file.testzip()
            if bad:
                raise ValueError(f"ZIP integrity check failed: {bad}")
            count = len(zip_file.namelist())
        try:
            handle = output.open("xb")
        except FileExistsError:
            raise FileExistsError(f"Not overwriting existing file: {output}") from None
        try:
            with handle, archive.open("rb") as staged:
                shutil.copyfileobj(staged, handle)
        except OSError:
            output.unlink(missing_ok=True)
            raise
    return count, checked


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("report", type=Path, help="assembled report folder")
    parser.add_argument("output", type=Path, help="new ZIP outside the report folder")
    parser.add_argument("--public", action="store_true", help="reject non-public manifest entries and sensitive references")
    args = parser.parse_args()
    try:
        count, checked = pack(args.report, args.output, args.public)
    except (OSError, ValueError) as exc:
        parser.exit(1, f"{exc}\n")
    print(f"Packaged {count} files; verified {checked} references: {args.output}")


if __name__ == "__main__":
    main()
