"""Bank statement parsing accuracy harness.

Compares anonymized fixture statements against expected golden outputs.
Run:
  python -m accuracy
  python -m unittest discover -s tests -v
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Tuple

from detector import detect_bank
from parsers.axis import AxisBankParser
from parsers.hdfc import HDFCBankParser
from parsers.icici import ICICIBankParser
from parsers.indian_bank import IndianBankParser
from parsers.kotak import KotakBankParser
from parsers.sbi import SBIBankParser

FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"

PARSERS = {
    "HDFC": HDFCBankParser,
    "ICICI": ICICIBankParser,
    "SBI": SBIBankParser,
    "Indian Bank": IndianBankParser,
    "Axis": AxisBankParser,
    "Kotak": KotakBankParser,
}


@dataclass
class AccuracyScore:
    bank: str
    fixture: str
    expected_count: int
    parsed_count: int
    date_matches: int
    amount_matches: int
    description_matches: int
    detection_ok: bool

    @property
    def count_score(self) -> float:
        if self.expected_count == 0:
            return 100.0 if self.parsed_count == 0 else 0.0
        return 100.0 * min(self.parsed_count, self.expected_count) / self.expected_count

    @property
    def field_score(self) -> float:
        if self.expected_count == 0:
            return 100.0
        total = self.expected_count * 3
        matched = self.date_matches + self.amount_matches + self.description_matches
        return 100.0 * matched / total

    @property
    def overall(self) -> float:
        detection = 100.0 if self.detection_ok else 0.0
        return round((detection * 0.2) + (self.count_score * 0.3) + (self.field_score * 0.5), 2)

    @property
    def passed(self) -> bool:
        return (
            self.detection_ok
            and self.parsed_count == self.expected_count
            and self.date_matches == self.expected_count
            and self.amount_matches == self.expected_count
            and self.description_matches == self.expected_count
        )


def _normalize_desc(value: str) -> str:
    return " ".join(str(value or "").lower().split())


def score_fixture(bank_dir: Path) -> AccuracyScore:
    statement = (bank_dir / "statement.txt").read_text(encoding="utf-8")
    expected = json.loads((bank_dir / "expected.json").read_text(encoding="utf-8"))
    bank_name = expected["bank"]
    expected_txs: List[Dict[str, Any]] = expected["transactions"]

    detected = detect_bank(statement)
    detection_ok = detected == bank_name

    parser_cls = PARSERS[bank_name]
    parsed = parser_cls().parse_statement_text(statement)

    date_matches = 0
    amount_matches = 0
    description_matches = 0
    pairs = min(len(parsed), len(expected_txs))
    for i in range(pairs):
        got = parsed[i]
        want = expected_txs[i]
        if str(got.get("date")) == str(want.get("date")):
            date_matches += 1
        if abs(float(got.get("amount") or 0) - float(want.get("amount") or 0)) < 0.01:
            amount_matches += 1
        got_desc = _normalize_desc(got.get("description"))
        want_desc = _normalize_desc(want.get("description"))
        if want_desc and want_desc in got_desc:
            description_matches += 1

    return AccuracyScore(
        bank=bank_name,
        fixture=bank_dir.name,
        expected_count=len(expected_txs),
        parsed_count=len(parsed),
        date_matches=date_matches,
        amount_matches=amount_matches,
        description_matches=description_matches,
        detection_ok=detection_ok,
    )


def run_all() -> Tuple[List[AccuracyScore], float]:
    scores: List[AccuracyScore] = []
    if not FIXTURES_DIR.exists():
        return scores, 0.0

    for bank_dir in sorted(path for path in FIXTURES_DIR.iterdir() if path.is_dir()):
        if not (bank_dir / "statement.txt").exists():
            continue
        if not (bank_dir / "expected.json").exists():
            continue
        scores.append(score_fixture(bank_dir))

    overall = round(sum(s.overall for s in scores) / len(scores), 2) if scores else 0.0
    return scores, overall


def main() -> int:
    scores, overall = run_all()
    print("Bank statement accuracy report")
    print("=" * 72)
    for score in scores:
        status = "PASS" if score.passed else "FAIL"
        print(
            f"[{status}] {score.bank:12} overall={score.overall:6.2f}% "
            f"count={score.parsed_count}/{score.expected_count} "
            f"dates={score.date_matches} amounts={score.amount_matches} "
            f"desc={score.description_matches} detect={score.detection_ok}"
        )
    print("=" * 72)
    print(f"Average accuracy: {overall:.2f}%")
    return 0 if scores and all(s.passed for s in scores) else 1


if __name__ == "__main__":
    raise SystemExit(main())
