import csv
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class AuditRegressionTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.results = Path(temporary.name) / "results"
        shutil.copytree(ROOT / "results", self.results)

    def audit(self):
        return subprocess.run(
            [sys.executable, str(ROOT / "scripts" / "audit_results.py"), "--results", str(self.results)],
            env={**os.environ, "PYTHONIOENCODING": "utf-8"},
            capture_output=True, text=True, encoding="utf-8",
        )

    def test_first_pass(self):
        result = self.audit()
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_changed_cutoff_is_rejected(self):
        path = self.results / "calibration.json"
        calibration = json.loads(path.read_text(encoding="utf-8"))
        calibration["thresholds"]["global"]["95"] += 0.0000001
        path.write_text(json.dumps(calibration), encoding="utf-8")
        result = self.audit()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Calibration différente", result.stderr)

    def test_reordered_cases_are_rejected(self):
        path = self.results / "cases.csv"
        with path.open(encoding="utf-8", newline="") as stream:
            rows = list(csv.reader(stream))
        with path.open("w", encoding="utf-8", newline="") as stream:
            csv.writer(stream).writerows([rows[0], *reversed(rows[1:])])
        result = self.audit()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Sélection ou ordre des cas", result.stderr)


if __name__ == "__main__":
    unittest.main()
