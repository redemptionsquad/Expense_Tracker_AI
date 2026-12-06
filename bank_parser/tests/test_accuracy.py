import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from accuracy import run_all


class FixtureAccuracyTests(unittest.TestCase):
    def test_all_bank_fixtures_score_100(self):
        scores, overall = run_all()
        self.assertTrue(scores, "No bank fixtures found")
        failed = [s for s in scores if not s.passed]
        details = ", ".join(
            f"{s.bank}({s.overall}% count={s.parsed_count}/{s.expected_count})"
            for s in failed
        )
        self.assertFalse(failed, f"Accuracy failures: {details}")
        self.assertGreaterEqual(overall, 100.0)


if __name__ == "__main__":
    unittest.main()
