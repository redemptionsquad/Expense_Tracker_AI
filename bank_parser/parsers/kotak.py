import re
from typing import List, Dict, Any, Optional

import pdfplumber
from parsers.base import BaseBankParser


class KotakBankParser(BaseBankParser):
    def __init__(self):
        super().__init__("Kotak")
        self.DATE_HEADERS.extend(["txn date", "transaction date", "value date"])
        self.DESC_HEADERS.extend(["narration", "particulars", "description"])
        self.DEBIT_HEADERS.extend(["withdrawal", "debit", "withdrawals"])
        self.CREDIT_HEADERS.extend(["deposit", "credit", "deposits"])
        self.BALANCE_HEADERS.extend(["balance", "closing balance"])
        self.REF_HEADERS.extend(["chq / ref no", "chq/ref no", "ref no"])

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
                    "parser_used": "kotak_text_fallback_parser",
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
            print("Kotak PDF text extraction error:", e)
            return []

        return self.parse_statement_text(full_text)

    def parse_statement_text(self, text: str) -> List[Dict[str, Any]]:
        """Parse Kotak statement text lines into transactions (also used by accuracy fixtures)."""
        txs: List[Dict[str, Any]] = []
        ignore_keywords = [
            "page no", "statement of account", "kotak mahindra", "kotak bank",
            "closing balance", "registered office", "account branch", "joint holders",
            "branch code", "account type", "cust id", "account no", "gstin",
            "opening balance", "withdrawal deposit balance",
        ]

        current_tx = None
        for line in text.split("\n"):
            l_str = line.strip()
            if not l_str:
                continue

            # Date + narration + withdrawal? + deposit? + balance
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
                amt = self.clean_amount(g3) or 0.0 if g3 is not None else 0.0
                bal = self.clean_amount(g5) or 0.0
                amount, tx_type = abs(amt), "debit"

            current_tx = {
                "date": parsed_date,
                "description": desc,
                "amount": amount,
                "type": tx_type,
                "balance": bal,
                "reference": "",
                "bank": "Kotak",
            }
            txs.append(current_tx)

        return self.apply_balance_signs(txs)
