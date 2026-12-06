import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from detector import detect_bank


class BankDetectionTests(unittest.TestCase):
    """Header-first bank detection for supported and missing Indian banks."""

    def test_detects_hdfc_from_header(self):
        text = "HDFC Bank Ltd\nAccount Statement\nIFSC: HDFC0001234\n"
        self.assertEqual(detect_bank(text), "HDFC")

    def test_detects_icici_from_header(self):
        text = "ICICI Bank\nStatement of Account\nIFSC: ICIC0001234\n"
        self.assertEqual(detect_bank(text), "ICICI")

    def test_detects_sbi_from_header(self):
        text = "State Bank of India\nAccount Statement\nIFSC: SBIN0001234\n"
        self.assertEqual(detect_bank(text), "SBI")

    def test_detects_indian_bank_from_header(self):
        text = "Indian Bank\nAccount Statement\nIFSC: IDIB0001234\n"
        self.assertEqual(detect_bank(text), "Indian Bank")

    def test_ignores_counterparty_ifsc_in_upi_body(self):
        # Counterparty IFSC in a UPI narration must not override an unknown bank header.
        text = (
            "Unknown Coop Bank\nAccount Statement\n"
            + ("x" * 2600)
            + "\nUPI/DR/123/NAME/HDFC0001234/upi\n"
        )
        self.assertEqual(detect_bank(text), "UNSUPPORTED")

    def test_detects_axis_from_header(self):
        text = "Axis Bank Ltd\nAccount Statement\nIFSC: UTIB0001234\n"
        self.assertEqual(detect_bank(text), "Axis")

    def test_detects_kotak_from_header(self):
        text = "Kotak Mahindra Bank\nAccount Statement\nIFSC: KKBK0001234\n"
        self.assertEqual(detect_bank(text), "Kotak")


if __name__ == "__main__":
    unittest.main()
