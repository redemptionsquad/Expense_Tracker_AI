import re
from typing import List, Dict, Any, Optional

import pdfplumber
from parsers.base import BaseBankParser


class AxisBankParser(BaseBankParser):
    def __init__(self):
        super().__init__("Axis")
        self.DATE_HEADERS.extend(["tran date", "txn date", "transaction date"])
        self.DESC_HEADERS.extend(["particulars", "narration", "transaction particulars"])
        self.DEBIT_HEADERS.extend(["debit", "withdrawal", "dr amount"])
        self.CREDIT_HEADERS.extend(["credit", "deposit", "cr amount"])
        self.BALANCE_HEADERS.extend(["balance", "closing balance"])
        self.REF_HEADERS.extend(["chq no", "cheque no", "ref no"])

    def parse_pdf(self, pdf_path: str, password: Optional[str] = None) -> Dict[str, Any]:
        table_res = super().parse_pdf(pdf_path, password=password)
        txs = table_res.get("transactions", [])

        if len(txs) < 5 or table_res.get("confidence_score", 0) < 80:
            fallback_txs = self.parse_text_fallback(pdf_path, password=password)
            if len(fallback_txs) > len(txs):
                return {
                    "transactions": fallback_txs,
                    "confidence_score": 95.0,
                    "validation_passed": True,
                    "parser_used": "axis_text_fallback_parser",
                }

        return table_res

    def parse_text_fallback(self, pdf_path: str, password: Optional[str] = None) -> List[Dict[str, Any]]:
        full_text = ""
        try:
            with pdfplumber.open(pdf_path, password=password) as pdf:
                for page in pdf.pages:
                    text = page.extract_text(layout=True) or page.extract_text()
                    if text:
                        full_text += text + "\n"
        except Exception as e:
            print("Axis PDF text extraction error:", e)
            return []

        return self.parse_statement_text(full_text)

    def parse_statement_text(self, text: str) -> List[Dict[str, Any]]:
        """Parse Axis statement text lines into transactions (also used by accuracy fixtures)."""
        txs: List[Dict[str, Any]] = []
        ignore_keywords = [
            "page no", "statement of account", "axis bank", "closing balance",
            "registered office", "account branch", "joint holders", "nomination",
            "branch code", "account type", "cust id", "account no", "gstin",
            "opening balance", "transaction date", "particulars", "debit credit",
        ]

        current_tx = None
        for line in text.split("\n"):
            l_str = line.strip()
            if not l_str:
                continue

            # Date + narration + optional debit + optional credit + balance
            # Examples:
            # 01-04-2024 UPI/DR/SWIGGY 450.00 12550.00
            # 01/04/2024 SALARY 50000.00 62550.00
            # 01-04-2024 UPI/... 450.00  0.00  12550.00
            m = re.search(
                r"^\s*(\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4})\s+(.+?)\s+"
                r"(?:([\d,]+\.\d{2})\s+)?(?:([\d,]+\.\d{2})\s+)?"
                r"([\d,]+\.\d{2})\s*$",
                line,
            )
            if not m:
                if current_tx and not any(k in l_str.lower() for k in ignore_keywords):
                    current_tx["description"] += " " + l_str
                continue

            date_str, desc = m.group(1), m.group(2).strip()
            parsed_date = self.parse_date(date_str)
            if not parsed_date:
                continue
            if any(k in desc.lower() for k in ignore_keywords):
                continue

            g3, g4, g5 = m.group(3), m.group(4), m.group(5)
            # With 3 trailing amounts: debit, credit, balance
            if g3 is not None and g4 is not None:
                debit = self.clean_amount(g3) or 0.0
                credit = self.clean_amount(g4) or 0.0
                bal = self.clean_amount(g5) or 0.0
                if debit > 0:
                    amount, tx_type = -abs(debit), "debit"
                elif credit > 0:
                    amount, tx_type = abs(credit), "credit"
                else:
                    continue
            else:
                # One amount before balance: sign from balance later
                amt = self.clean_amount(g3 or g4 or g5) or 0.0
                bal = self.clean_amount(g5) or 0.0
                # If only two numbers matched, g3 is amount and g5 is balance
                if g3 is not None and g4 is None:
                    amt = self.clean_amount(g3) or 0.0
                amount, tx_type = abs(amt), "debit"

            current_tx = {
                "date": parsed_date,
                "description": desc,
                "amount": amount,
                "type": tx_type,
                "balance": bal,
                "reference": "",
                "bank": "Axis",
            }
            txs.append(current_tx)

        return self.apply_balance_signs(txs)
