import re
from typing import List, Dict, Any, Optional

import pdfplumber
from parsers.base import BaseBankParser


class IndianBankParser(BaseBankParser):
    def __init__(self):
        super().__init__("Indian Bank")
        self.DATE_HEADERS.extend(["date"])
        self.DESC_HEADERS.extend(["transaction details", "details"])
        self.DEBIT_HEADERS.extend(["debits", "debit"])
        self.CREDIT_HEADERS.extend(["credits", "credit"])
        self.BALANCE_HEADERS.extend(["balance"])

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
                    "parser_used": "indian_bank_text_fallback_parser",
                }

        return table_res

    def parse_text_fallback(self, pdf_path: str, password: Optional[str] = None) -> List[Dict[str, Any]]:
        full_text = ""
        try:
            with pdfplumber.open(pdf_path, password=password) as pdf:
                for page in pdf.pages:
                    text = page.extract_text()
                    if text:
                        full_text += text + "\n"
        except Exception as e:
            print("Indian Bank text fallback parser error:", e)
            return []
        return self.parse_statement_text(full_text)

    def parse_statement_text(self, text: str) -> List[Dict[str, Any]]:
        transactions = []
        lines = [line.strip() for line in text.split("\n") if line.strip()]

        date_regex = re.compile(
            r"^(\d{1,2}\s+[A-Za-z]{3}\s+\d{4}|\d{2}[/\.-]\d{2}[/\.-]\d{2,4})"
        )
        debit_pattern = re.compile(
            r"INR\s+([\d,]+\.\d{2})\s+-\s*INR\s+([\d,]+\.\d{2})", re.IGNORECASE
        )
        credit_pattern = re.compile(
            r"-\s*INR\s+([\d,]+\.\d{2})\s+INR\s+([\d,]+\.\d{2})", re.IGNORECASE
        )

        noise_patterns = [
            r"^account statement",
            r"^last \d+ transactions",
            r"^account details",
            r"^account summary",
            r"^account holder name",
            r"^opening balance",
            r"^account type",
            r"^total credits",
            r"^account number",
            r"^customer\'s address",
            r"^total debits",
            r"^street",
            r"^ending balance",
            r"^branch name",
            r"^ifsc",
            r"^account currency",
            r"^account activity",
            r"^date transaction details",
            r"^total inr",
            r"^indian bank \|",
        ]

        def is_noise(line_str: str) -> bool:
            line_lower = line_str.lower()
            return any(re.search(pat, line_lower) for pat in noise_patterns)

        has_active_txn = False

        for line in lines:
            if is_noise(line):
                has_active_txn = False
                continue

            date_match = date_regex.match(line)
            if date_match:
                date_str = date_match.group(1)
                parsed_date = self.parse_date(date_str)
                deb_match = debit_pattern.search(line)
                cred_match = credit_pattern.search(line)

                if parsed_date and (deb_match or cred_match):
                    amount = 0.0
                    tx_type = "debit"
                    balance = 0.0
                    pat_start = len(line)

                    if deb_match:
                        amount_val = self.clean_amount(deb_match.group(1))
                        balance_val = self.clean_amount(deb_match.group(2))
                        amount = -abs(amount_val) if amount_val else 0.0
                        tx_type = "debit"
                        balance = balance_val or 0.0
                        pat_start = deb_match.start(0)
                    elif cred_match:
                        amount_val = self.clean_amount(cred_match.group(1))
                        balance_val = self.clean_amount(cred_match.group(2))
                        amount = abs(amount_val) if amount_val else 0.0
                        tx_type = "credit"
                        balance = balance_val or 0.0
                        pat_start = cred_match.start(0)

                    date_end = date_match.end(1)
                    desc_start = line[date_end:pat_start].strip()

                    transactions.append(
                        {
                            "date": parsed_date,
                            "description": desc_start,
                            "amount": amount,
                            "type": tx_type,
                            "balance": balance,
                            "reference": "",
                            "bank": self.bank_name,
                        }
                    )
                    has_active_txn = True
            elif has_active_txn and transactions:
                cleaned_line = line.strip()
                if cleaned_line:
                    transactions[-1]["description"] = (
                        transactions[-1]["description"] + " " + cleaned_line
                    ).strip()

        return transactions
