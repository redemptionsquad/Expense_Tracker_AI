import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from categorizer import categorize_transaction_with_metadata, strip_bank_footer


class NarrationParsingTests(unittest.TestCase):
    """HDFC and generic Indian bank narration formats should route to the
    right category without needing AI."""

    def test_hdfc_upi_debit_goes_to_transfers(self):
        """UPI-NAME-VPA-... outgoing debits are P2P transfers."""
        tx = {
            "description": "UPI-K MURUGAN-Q936476193@YBL-YESB0YBLUPI-104931794062-UPI",
            "amount": -20.0,
        }
        result = categorize_transaction_with_metadata(tx, -20.0)
        self.assertEqual(result["category"], "Transfers")
        self.assertEqual(result["categorizationSource"], "transaction_type")

    def test_slash_upi_debit_goes_to_transfers(self):
        """UPI/DR/ref/NAME/bank/... outgoing debits are P2P transfers."""
        tx = {
            "description": "UPI/DR/665845620824/PANDIAS/YESB/q100662/UPI",
            "amount": -20.0,
        }
        result = categorize_transaction_with_metadata(tx, -20.0)
        self.assertEqual(result["category"], "Transfers")
        self.assertEqual(result["categorizationSource"], "transaction_type")

    def test_ifsc_prefixed_upi_debit_goes_to_transfers(self):
        """IFSC-prefixed UPI narrations route to Transfers."""
        tx = {
            "description": "BARB0THULAI/PRAKASH S /XXXXX/sp.prakash0209@oksbi/UPI/657851785748/UPI/BRANCH : ATM SERVICE",
            "amount": -200.0,
        }
        result = categorize_transaction_with_metadata(tx, -200.0)
        self.assertEqual(result["category"], "Transfers")
        self.assertEqual(result["categorizationSource"], "transaction_type")

    def test_nwd_atm_goes_to_cash_withdrawal(self):
        """NWD- narrations are ATM cash withdrawals."""
        tx = {
            "description": "NWD-526099XXXXXX9341-48611910-THULAYANAT HAM",
            "amount": -5000.0,
        }
        result = categorize_transaction_with_metadata(tx, -5000.0)
        self.assertEqual(result["category"], "Cash Withdrawal")
        self.assertEqual(result["categorizationSource"], "transaction_type")

    def test_atw_atm_goes_to_cash_withdrawal(self):
        """ATW- narrations are ATM cash withdrawals."""
        tx = {
            "description": "ATW-526099XXXXXX9341-S1ANCI50-CHENNAI",
            "amount": -1000.0,
        }
        result = categorize_transaction_with_metadata(tx, -1000.0)
        self.assertEqual(result["category"], "Cash Withdrawal")
        self.assertEqual(result["categorizationSource"], "transaction_type")

    def test_upi_credit_goes_to_transfers_income(self):
        """UPI credits stay in Transfers/Income."""
        tx = {
            "description": "UPI-K MURUGAN-Q936476193@YBL-YESB0YBLUPI-104931794062-UPI",
            "amount": 5000.0,
        }
        result = categorize_transaction_with_metadata(tx, 5000.0)
        self.assertEqual(result["category"], "Transfers/Income")
        self.assertEqual(result["categorizationSource"], "amount_sign")

    def test_hdfc_bank_footer_is_stripped(self):
        """HDFC closing-balance footer text must not pollute matching."""
        stripped = strip_bank_footer(
            "upi k murugan q936476193 ybl hdfcbanklimited *closingbalanceincludesfundsearmarkedforholdandunclearedfunds cont"
        )
        self.assertNotIn("hdfcbanklimited", stripped)
        self.assertNotIn("closingbalanceincludesfunds", stripped)
        self.assertIn("upi", stripped)
        self.assertIn("murugan", stripped)

    def test_branch_atm_service_branch_is_stripped(self):
        """'BRANCH : ATM SERVICE BRANCH' footer must be stripped."""
        stripped = strip_bank_footer(
            "upi prakash s xxxxx sp prakash0209@oksbi upi 657851785748 upi branch : atm service branch"
        )
        self.assertNotIn("branch", stripped)
        self.assertNotIn("atm service", stripped)

    def test_no_remarks_is_stripped(self):
        """'NO REMARKS' footer must be stripped."""
        stripped = strip_bank_footer("upi nandha mukundha agencies paytmqr upi 083146760820 no remarks")
        self.assertNotIn("no remarks", stripped)

    def test_merchant_keywords_still_work(self):
        """Known merchant keywords still categorize via merchant_rule."""
        tx = {"description": "SWIGGY FOOD ORDER", "amount": -250.0}
        result = categorize_transaction_with_metadata(tx, -250.0)
        self.assertEqual(result["category"], "Food & Dining")
        self.assertEqual(result["categorizationSource"], "merchant_rule")

    def test_upi_swiggy_is_food_not_transfer(self):
        """Merchant brand inside a UPI narration must beat the UPI catch-all."""
        tx = {
            "description": "UPI-SWIGGY-FOOD-ORDER-swiggy@oksbi-123456-UPI",
            "amount": -320.0,
        }
        result = categorize_transaction_with_metadata(tx, -320.0)
        self.assertEqual(result["category"], "Food & Dining")
        self.assertEqual(result["categorizationSource"], "merchant_rule")

    def test_upi_amazon_is_shopping_not_transfer(self):
        tx = {
            "description": "UPI/DR/998877/AMAZON/HDFC/amazon@apl/UPI",
            "amount": -1499.0,
        }
        result = categorize_transaction_with_metadata(tx, -1499.0)
        self.assertEqual(result["category"], "Shopping")
        self.assertEqual(result["categorizationSource"], "merchant_rule")

    def test_upi_uber_is_transport_not_transfer(self):
        tx = {
            "description": "UPI-UBER INDIA-uber@icici-445566-UPI",
            "amount": -210.0,
        }
        result = categorize_transaction_with_metadata(tx, -210.0)
        self.assertEqual(result["category"], "Transport")
        self.assertEqual(result["categorizationSource"], "merchant_rule")

    def test_unknown_debit_goes_to_others(self):
        """A debit with no recognisable signal lands in Others."""
        tx = {"description": "XYZ UNKNOWN MERCHANT 12345", "amount": -99.0}
        result = categorize_transaction_with_metadata(tx, -99.0)
        self.assertEqual(result["category"], "Others")
        self.assertEqual(result["categorizationSource"], "unknown")


if __name__ == "__main__":
    unittest.main()
