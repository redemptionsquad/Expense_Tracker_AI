import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

import app as parser_app


class ParseTransactionCountTests(unittest.TestCase):
    """Regression: each parsed row must produce exactly one transaction.

    A duplicated ``final_transactions.append(tx_obj)`` in the /parse handler
    made every upload store two copies of every row.
    """

    def setUp(self):
        self._original_key = parser_app.PARSER_API_KEY
        parser_app.PARSER_API_KEY = None
        # Insights call external LLM providers; this test only cares about the
        # parsed row count, so keep it hermetic and fast.
        self._insights_patch = patch.object(
            parser_app,
            "generate_insights_summary",
            return_value={"summary": {}, "insights": []},
        )
        self._insights_patch.start()
        self.client = TestClient(parser_app.app)

    def tearDown(self):
        self._insights_patch.stop()
        parser_app.PARSER_API_KEY = self._original_key

    def test_csv_row_is_returned_once(self):
        csv_data = (
            b"Date,Description,Amount,Balance\n"
            b"2026-05-13,Swiggy,-250,500\n"
        )

        response = self.client.post(
            "/parse",
            files={"file": ("statement.csv", csv_data, "text/csv")},
        )

        self.assertEqual(response.status_code, 200, response.text)
        transactions = response.json()["transactions"]
        self.assertEqual(len(transactions), 1, transactions)
        self.assertEqual(transactions[0]["description"], "Swiggy")
        self.assertEqual(transactions[0]["amount"], -250)


if __name__ == "__main__":
    unittest.main()
