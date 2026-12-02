"""Assemble the original nine examples as a standalone, offline demo."""

import argparse
import shutil
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def stage(destination):
    if destination.exists():
        raise FileExistsError(f"Choose a new demo output directory: {destination}")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".staging-demo-", dir=destination.parent) as temp:
        bundle = Path(temp) / "demo"
        shutil.copytree(ROOT / "template", bundle)
        entry = bundle / "index.html"
        document = entry.read_text(encoding="utf-8")
        entry.write_text(document.replace('url: "../examples/', 'url: "pages/'), encoding="utf-8")

        pages = bundle / "pages"
        pages.mkdir()
        for file in sorted((ROOT / "examples").glob("*.html")):
            document = file.read_text(encoding="utf-8")
            (pages / file.name).write_text(document.replace('="../template/', '="../'), encoding="utf-8")
        bundle.rename(destination)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="New folder for the standalone demo")
    args = parser.parse_args()
    destination = args.destination.resolve()
    try:
        stage(destination)
    except OSError as error:
        parser.exit(1, f"{error}\n")
    print(destination / "index.html")
