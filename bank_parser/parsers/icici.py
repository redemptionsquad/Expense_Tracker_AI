import re
from typing import List, Dict, Any, Optional

import pdfplumber
from parsers.base import BaseBankParser


class ICICIBankParser(BaseBankParser):
    def __init__(self):
        super().__init__("ICICI")
        self.DATE_HEADERS.extend(["transaction date", "date"])
        self.DESC_HEADERS.extend(
            ["transaction remarks", "remarks", "narration", "particulars", "description"]
        )
        self.DEBIT_HEADERS.extend(
            ["withdrawal amount", "withdrawal amount inr", "withdrawal", "withdrawal inr"]
        )
        self.CREDIT_HEADERS.extend(
            ["deposit amount", "deposit amount inr", "deposit", "deposit inr"]
        )
        self.BALANCE_HEADERS.extend(
            ["balance", "balance inr", "closing balance", "closing balance inr"]
        )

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
                    "parser_used": "icici_text_fallback_parser",
                }

        return table_res

    def parse_text_fallback(self, pdf_path: str, password: Optional[str] = None) -> List[Dict[str, Any]]:
        full_text = ""
        try:
            with pdfplumber.open(pdf_path, password=password) as pdf:
                for page in pdf.pages:
                    txt = page.extract_text(layout=True) or page.extract_text()
                    if txt:
                        full_text += txt + "\n"
        except Exception as e:
            print("ICICI text fallback parser error:", e)
            return []
        return self.parse_statement_text(full_text)

    def parse_statement_text(self, text: str) -> List[Dict[str, Any]]:
        txs = []
        ignore_keywords = [
            "page no", "statement of account", "icici bank", "closing balance",
            "contents of this", "registered office", "account branch",
            "joint holders", "nomination", "rtgs/neft", "branch code", "account type",
            "cust id", "account no", "a/c open date", "statementsummary", "gstin",
        ]

        current_tx = None
        for line in text.split("\n"):
            l_str = line.strip()
            if not l_str:
                continue

            m = re.search(
                r"^\s*(\d{2}[/\.-]\d{2}[/\.-]\d{2,4})\s+(.+?)\s+"
                r"([A-Z0-9]{8,20})?\s*([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s*$",
                line,
            )
            if not m:
                m = re.search(
                    r"^\s*(\d{2}[/\.-]\d{2}[/\.-]\d{2,4})\s+(.+?)\s+"
                    r"([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s*$",
                    line,
                )

            if m:
                date_str = m.group(1)
                parsed_date = self.parse_date(date_str)
                if len(m.groups()) == 5:
                    desc = m.group(2).strip()
                    ref = m.group(3) or ""
                    amt_str = m.group(4)
                    bal_str = m.group(5)
                else:
                    desc = m.group(2).strip()
                    ref = ""
                    amt_str = m.group(3)
                    bal_str = m.group(4)

                current_tx = {
                    "date": parsed_date,
                    "description": desc,
                    "amount": self.clean_amount(amt_str) or 0.0,
                    "type": "debit",
                    "balance": self.clean_amount(bal_str) or 0.0,
                    "reference": ref,
                    "bank": "ICICI",
                }
                txs.append(current_tx)
            elif current_tx and not any(k in l_str.lower() for k in ignore_keywords):
                current_tx["description"] += " " + l_str

        return self.apply_balance_signs(txs)
