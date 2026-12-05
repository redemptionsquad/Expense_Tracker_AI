import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from parsers.base import BaseBankParser


def make_transaction(amount, balance, transaction_type="debit"):
    return {
        "date": "2026-01-01",
        "description": "test row",
        "amount": amount,
        "type": transaction_type,
        "balance": balance,
        "reference": "",
        "bank": "Test",
    }


class StatementSignTests(unittest.TestCase):
    def setUp(self):
        self.parser = BaseBankParser("Test")

    def test_chronological_statement_is_signed_from_running_balance(self):
        transactions = [
            make_transaction(100, 1100, "credit"),
            make_transaction(-200, 900, "debit"),
            make_transaction(50, 950, "credit"),
        ]

        self.assertEqual(self.parser.infer_statement_order(transactions), "chronological")
        signed = self.parser.apply_balance_signs(transactions)

        self.assertEqual([tx["amount"] for tx in signed], [100, -200, 50])
        self.assertEqual([tx["type"] for tx in signed], ["credit", "debit", "credit"])

    def test_newest_first_statement_is_not_inverted(self):
        transactions = [
            make_transaction(50, 950, "debit"),
            make_transaction(-200, 900, "credit"),
            make_transaction(100, 1100, "credit"),
        ]

        self.assertEqual(self.parser.infer_statement_order(transactions), "reverse")
        signed = self.parser.apply_balance_signs(transactions)

        self.assertEqual([tx["amount"] for tx in signed], [50, -200, 100])
        self.assertEqual([tx["type"] for tx in signed], ["credit", "debit", "credit"])

    def test_rows_without_balance_evidence_stay_debits(self):
        transactions = [
            make_transaction(100, None, "debit"),
            make_transaction(200, None, "debit"),
        ]

        self.assertIsNone(self.parser.infer_statement_order(transactions))
        signed = self.parser.apply_balance_signs(transactions)

        self.assertEqual([tx["amount"] for tx in signed], [-100, -200])
        self.assertEqual([tx["type"] for tx in signed], ["debit", "debit"])

    def test_single_row_keeps_its_parser_sign(self):
        transactions = [make_transaction(100, None, "credit")]

        self.assertIsNone(self.parser.infer_statement_order(transactions))
        signed = self.parser.apply_balance_signs(transactions)

        self.assertEqual(signed[0]["amount"], 100)
        self.assertEqual(signed[0]["type"], "credit")


if __name__ == "__main__":
    unittest.main()
