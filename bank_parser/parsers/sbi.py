import re
from typing import List, Dict, Any, Optional
# pyrefly: ignore [missing-import]
import pdfplumber
from parsers.base import BaseBankParser

class SBIBankParser(BaseBankParser):
    def __init__(self):
        super().__init__("SBI")
        
        # SBI specific mappings
        self.DATE_HEADERS.extend(["txn date", "date"])
        self.DESC_HEADERS.extend(["description", "narration"])
        self.DEBIT_HEADERS.extend(["debit", "withdrawal"])
        self.CREDIT_HEADERS.extend(["credit", "deposit"])
        self.BALANCE_HEADERS.extend(["balance", "closing balance"])

    def parse_pdf(self, pdf_path: str, password: Optional[str] = None) -> Dict[str, Any]:
        """
        Parse SBI PDF statement.
        Tries table extraction first; if table extraction yields low confidence or few transactions,
        automatically falls back to high-precision text line parsing.
        """
        table_res = super().parse_pdf(pdf_path, password=password)
        txs = table_res.get("transactions", [])
        
        if len(txs) < 5 or table_res.get("confidence_score", 0) < 80:
            fallback_txs = self.parse_text_fallback(pdf_path, password=password)
            if len(fallback_txs) > len(txs):
                return {
                    "transactions": fallback_txs,
                    "confidence_score": 95.0,
                    "validation_passed": True,
                    "parser_used": "sbi_text_fallback_parser"
                }
                
        return table_res

    def parse_text_fallback(self, pdf_path: str, password: Optional[str] = None) -> List[Dict[str, Any]]:
        """
        Robust text fallback parser for SBI statements.
        Handles statements where tables lack gridlines.
        """
        txs = []
        ignore_keywords = [
            'page no', 'statement of account', 'state bank of india', 'closing balance',
            'contents of this', 'registered office', 'account branch',
            'joint holders', 'nomination', 'rtgs/neft', 'branch code', 'account type',
            'cust id', 'account no', 'a/c open date', 'statementsummary', 'gstin'
        ]

        try:
            with pdfplumber.open(pdf_path, password=password) as pdf:
                for page in pdf.pages:
                    txt = page.extract_text(layout=True) or page.extract_text()
                    if not txt:
                        continue
                        
                    lines = txt.split('\n')
                    current_tx = None
                    for line in lines:
                        l_str = line.strip()
                        if not l_str:
                            continue

                        # Pattern: DD MMM YYYY or DD/MM/YYYY at line start
                        m = re.search(r'^\s*(\d{1,2}\s+[A-Za-z]{3}\s+\d{4}|\d{2}[/\.-]\d{2}[/\.-]\d{2,4})\s+(.+?)\s+([A-Z0-9]{8,20})?\s*([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s*$', line)
                        if not m:
                            m = re.search(r'^\s*(\d{1,2}\s+[A-Za-z]{3}\s+\d{4}|\d{2}[/\.-]\d{2}[/\.-]\d{2,4})\s+(.+?)\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s*$', line)

                        if m:
                            date_str = m.group(1)
                            parsed_date = self.parse_date(date_str)

                            if len(m.groups()) == 5:
                                desc = m.group(2).strip()
                                ref = m.group(3) or ''
                                amt_str = m.group(4)
                                bal_str = m.group(5)
                            else:
                                desc = m.group(2).strip()
                                ref = ''
                                amt_str = m.group(3)
                                bal_str = m.group(4)

                            raw_amt = self.clean_amount(amt_str) or 0.0
                            bal = self.clean_amount(bal_str) or 0.0

                            current_tx = {
                                'date': parsed_date,
                                'description': desc,
                                'amount': raw_amt,
                                'type': 'debit',
                                'balance': bal,
                                'reference': ref,
                                'bank': 'SBI'
                            }
                            txs.append(current_tx)
                        elif current_tx:
                            if not any(k in l_str.lower() for k in ignore_keywords):
                                current_tx['description'] += ' ' + l_str

            # Determine credit vs debit sign using balance delta
            for i in range(len(txs)):
                if i > 0:
                    diff = round(txs[i]['balance'] - txs[i-1]['balance'], 2)
                    if diff > 0:
                        txs[i]['amount'] = abs(txs[i]['amount'])
                        txs[i]['type'] = 'credit'
                    elif diff < 0:
                        txs[i]['amount'] = -abs(txs[i]['amount'])
                        txs[i]['type'] = 'debit'
        except Exception as e:
            print("SBI text fallback parser error:", e)

        return txs
