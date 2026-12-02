"""Run offline asset checks and the real-browser template regression suites."""

import argparse
import functools
import json
import re
import shutil
import subprocess
import sys
import tempfile
import threading
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
TESTS = ROOT / "tests"
CLI_VERSION = "0.1.25"


def timestamp():
    return datetime.now().astimezone().isoformat(timespec="milliseconds")


def write_json(path, content):
    path.write_text(json.dumps(content, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


class DemoHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def translate_path(self, url):
        path = Path(super().translate_path(url))
        components = Path(self.directory) / "qa-components"
        if path.is_relative_to(components):
            return str(Path(self.directory).parent / "components" / path.relative_to(components))
        checkout = Path(self.directory) / "checkout"
        if path.is_relative_to(checkout):
            tail = path.relative_to(checkout)
            if tail.parts[:1] in {("examples",), ("template",)}:
                return str(ROOT / tail)
        return str(path)

    def do_GET(self):
        req_range = self.headers.get("Range")
        path = Path(self.translate_path(self.path))
        if not req_range or not path.is_file() or path.suffix not in {".webm", ".mp4"}:
            return super().do_GET()
        size = path.stat().st_size
        parsed = re.fullmatch(r"bytes=(\d+)-(\d*)", req_range)
        start = int(parsed[1]) if parsed else size
        end = min(int(parsed[2]), size - 1) if parsed and parsed[2] else size - 1
        if start > end:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.end_headers()
            return
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Length", str(end - start + 1))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        with path.open("rb") as media:
            media.seek(start)
            try:
                self.wfile.write(media.read(end - start + 1))
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                pass


def install_fixtures(bundle):
    fixtures = TESTS / "fixtures"
    for name in ("controls", "legacy"):
        shutil.copyfile(fixtures / f"{name}.html", bundle / "pages" / f"qa-{name}.html")
    media = bundle / "media"
    media.mkdir(exist_ok=True)
    manifest = bundle / "assets/manifest.json"
    content = json.loads(manifest.read_text(encoding="utf-8"))
    for asset_id, name, kind in (("qa-webm", "test.webm", "video"), ("qa-mp4", "test.mp4", "video"),
                                 ("qa-image", "preview.svg", "image")):
        shutil.copyfile(fixtures / name, media / name)
        content["assets"].append({"id": asset_id, "kind": kind, "path": f"media/{name}",
                                  "source": "Locally generated browser test sample", "version": "1",
                                  "license": "Self-authored test fixture", "visibility": "public", "status": "available"})
    content["assets"].append({"id": "qa-missing", "kind": "image", "source": "Intentional unavailable test",
                              "version": "1", "license": "Test fixture", "visibility": "public",
                              "status": "missing", "placeholder": "待补测试素材"})
    write_json(manifest, content)


def asset_case(bundle, case_id, *, expected=(), forbidden=None, public_index=None):
    start = timestamp()
    command = [sys.executable, str(ROOT / "tools/check-assets.py"), str(bundle), "--public"]
    if forbidden:
        command.extend(["--forbidden-text-file", str(forbidden)])
    if public_index:
        command.extend(["--public-index", str(public_index)])
    process = subprocess.run(command, capture_output=True, encoding="utf-8")
    data = json.loads(process.stdout) if process.stdout else {"errors": [process.stderr]}
    checks = public_index is None or (
        public_index.is_file() and
        not any(item["source"].startswith("https:") for item in json.loads(public_index.read_text(encoding="utf-8"))["assets"])
    )
    errors = "\n".join(data["errors"])
    good = checks and (process.returncode == 0 if not expected else
                       process.returncode == 1 and all(message in errors for message in expected))
    return {"id": case_id, "status": "pass" if good else "fail",
            "start_at": start, "end_at": timestamp(), "expect": expected, "evidence": data}


def static_checks(bundle, temporary):
    results = [asset_case(bundle, "A01-original-bundle")]
    index = temporary / "approval-free-inventory.json"
    results.append(asset_case(bundle, "A02-public-index", public_index=index))
    install_fixtures(bundle)
    results.append(asset_case(bundle, "A03-picture-video-placeholder"))

    fault = bundle / "fault-probe.html"
    forbidden = temporary / "internal-references.txt"
    forbidden.write_text("private-case.example.invalid\n", encoding="utf-8")
    fault.write_text(
        '<link rel="stylesheet" href="https://outside.example.invalid/x.css">'
        '<img src="missing.png"><img src="media/preview-copy.svg" data-report-asset="unknown">'
        '<a href="../escape.txt">outside</a><a href="https://private-case.example.invalid">private</a>',
        encoding="utf-8",
    )
    shutil.copyfile(bundle / "media/preview.svg", bundle / "media/preview-copy.svg")
    (temporary / "escape.txt").touch()
    try:
        results.append(asset_case(bundle, "A04-reject-network-missing-escape-private",
                                  expected=("not a portable relative URL", "missing file", "outside the bundle",
                                            "sensitive reference", "unknown asset id", "not registered"),
                                  forbidden=forbidden))
    finally:
        fault.unlink()
        (bundle / "media/preview-copy.svg").unlink()
    return results


def browser_suite(output, temp, bundle, origin, browser, suite, headed, npx):
    started = timestamp()
    options = {"origin": origin, "fileEntry": (bundle / "index.html").as_uri(), "suite": suite}
    script = temp / f"audit-{suite}.js"
    name = "component-audit.js" if suite.startswith("g") else "presentation-audit.js"
    source = (TESTS / name).read_text(encoding="utf-8")
    script.write_text(source.replace('"__REPORT_QA_OPTIONS__"', json.dumps(options, ensure_ascii=False)), encoding="utf-8")
    session = f"report-qa-{uuid4().hex[:10]}"
    cli = [npx, "--package", f"@playwright/cli@{CLI_VERSION}", "playwright-cli", f"-s={session}"]

    def execute(args, timeout):
        return subprocess.run(cli + args, cwd=output, capture_output=True, encoding="utf-8", errors="replace", timeout=timeout)

    try:
        opened = execute(["open", "about:blank", f"--browser={browser}"] + (["--headed"] if headed else []), 60)
        if opened.returncode:
            raise RuntimeError(f"CLI open ({opened.returncode}): {opened.stderr or opened.stdout}")
        process = execute(["--json", "run-code", "--filename", str(script)], 140)
        response = json.loads(process.stdout) if process.stdout else {}
        if process.returncode or response.get("isError") or "result" not in response:
            raise RuntimeError(f"CLI run-code ({process.returncode}): {response.get('error') or process.stderr or process.stdout}")
        result = json.loads(response["result"])
        if not isinstance(result, dict) or "tests" not in result:
            raise ValueError(f"Unexpected browser result: {process.stdout[:700]}")
        return result
    except (OSError, ValueError, RuntimeError, subprocess.TimeoutExpired) as error:
        return {"suite": suite, "start_at": started, "end_at": timestamp(), "tests": [
            {"id": "BROWSER-" + suite, "status": "fail", "failure_type": "runner",
             "start_at": started, "end_at": timestamp(), "error": str(error)}
        ]}
    finally:
        try:
            execute(["close"], 20)
        except (OSError, subprocess.TimeoutExpired):
            pass


def main():
    started = timestamp()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--browser", choices=["chrome", "msedge"], default="chrome")
    parser.add_argument("--headless", action="store_true")
    parser.add_argument("--suite", choices=["layout", "input", "transitions", "g04", "g05", "g06", "g07", "g08"], action="append")
    args = parser.parse_args()
    output = args.output.resolve()
    (output / "screenshots").mkdir(parents=True, exist_ok=True)
    npx = shutil.which("npx.cmd") or shutil.which("npx")
    if not npx:
        parser.exit(2, "Node.js with npx is required for browser QA.\n")
    suites = {}
    with tempfile.TemporaryDirectory(prefix="zc-report-qa-") as directory:
        temp = Path(directory)
        bundle = temp / "demo"
        requested = args.suite or ["layout", "input", "transitions"]
        base = [sys.executable, str(ROOT / "tools/stage-examples.py")]
        subprocess.run([*base, str(bundle)], check=True, capture_output=True)
        static = static_checks(bundle, temp)
        write_json(output / "assets-validation.json", static)
        handler = functools.partial(DemoHandler, directory=bundle)
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            origin = f"http://127.0.0.1:{server.server_port}"
            worker = threading.Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                component_bundle = temp / "components"
                if any(suite.startswith("g") for suite in requested):
                    subprocess.run([*base, str(component_bundle), "--components"], check=True, capture_output=True)
                    static.append(asset_case(component_bundle, "A05-component-bundle"))
                    write_json(output / "assets-validation.json", static)
                for suite in requested:
                    is_component = suite.startswith("g")
                    results = browser_suite(output, temp, component_bundle if is_component else bundle,
                                            origin + ("/qa-components" if is_component else ""),
                                            args.browser, suite, not args.headless, npx)
                    write_json(output / f"{suite}.json", results)
                    suites[suite] = results
                    print(f"{suite}: " + ", ".join(f"{t['id']}={t['status']}" for t in results["tests"]), flush=True)
            finally:
                server.shutdown()
                worker.join()
    tests = static + [test for result in suites.values() for test in result["tests"]]
    count = {status: sum(test["status"] == status for test in tests) for status in ("pass", "fail", "skipped")}
    summary = {"start_at": started, "end_at": timestamp(), "browser": args.browser, "playwright_cli": CLI_VERSION,
               "suites": list(suites), "counts": count}
    write_json(output / "summary.json", summary)
    print(json.dumps(summary), flush=True)
    return bool(count["fail"])


if __name__ == "__main__":
    sys.exit(main())
