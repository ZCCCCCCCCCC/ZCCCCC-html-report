import importlib.util
import tempfile
import unittest
import zipfile
from pathlib import Path

spec = importlib.util.spec_from_file_location("pack_report", Path(__file__).resolve().parents[1] / "tools/pack-report.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class PackReportTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)
        self.root = self.base / "report"
        self.output = self.base / "test.zip"
        self.write("assets/manifest.json", '{"schema_version":1,"assets":[]}')
        self.write("index.html", '<!-- [STRUCTURE] --> <script>var structure=[{url:"pages/page.html"}];</script> <!-- [/STRUCTURE] -->')
        self.write("pages/page.html", "<h1>Test</h1>")

    def write(self, rel, data):
        target = self.root / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(data, encoding="utf-8")

    def test_package_filters_sources_and_cannot_overwrite(self):
        for path in (".git/config", "tools/script.js", "media/source/file.png", "media/raw/a.glb", "draft.html"):
            self.write(path, "not for delivery")
        count, _ = module.pack(self.root, self.output, True)
        with zipfile.ZipFile(self.output) as z:
            self.assertIsNone(z.testzip())
            self.assertEqual(count, 5)
            self.assertIn("test/点此开始演示.html", z.namelist())
        original = self.output.read_bytes()
        with self.assertRaises(FileExistsError):
            module.pack(self.root, self.output, True)
        self.assertEqual(self.output.read_bytes(), original)

    def test_rejects_missing_staged_dependency(self):
        self.write("pages/page.html", '<img src="../media/source/file.png">')
        self.write("media/source/file.png", "excluded")
        with self.assertRaisesRegex(ValueError, "missing file"):
            module.pack(self.root, self.output)
        self.assertFalse(self.output.exists())

    def test_rejects_output_inside_source(self):
        with self.assertRaises(ValueError):
            module.pack(self.root, self.root / "out.zip")


if __name__ == "__main__":
    unittest.main()
