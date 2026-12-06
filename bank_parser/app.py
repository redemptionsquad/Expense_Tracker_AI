import os
import secrets
import tempfile
import json
import re
from typing import List, Dict, Any, Optional
from datetime import datetime
# pyrefly: ignore [missing-import]
import pandas as pd
# pyrefly: ignore [missing-import]
from fastapi import FastAPI, UploadFile, File, HTTPException, Form, Header, Depends
# pyrefly: ignore [missing-import]
from fastapi.middleware.cors import CORSMiddleware
# pyrefly: ignore [missing-import]
from dotenv import load_dotenv

# Import our components
from detector import detect_bank
from models import ParseResponse, Transaction, CategorizeRequest, CategorizeResponse, CategorizeTransactionResult
from categorizer import CATEGORIES, categorize_transaction_rules, categorize_transaction_ai, categorize_transactions_batch
from insights import generate_insights_summary
from parsers.icici import ICICIBankParser
from parsers.indian_bank import IndianBankParser
from parsers.hdfc import HDFCBankParser
from parsers.sbi import SBIBankParser
from parsers.axis import AxisBankParser
from parsers.kotak import KotakBankParser

# Load environment variables (dynamically locate backend/.env relative to this file)
backend_env = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend", ".env"))
load_dotenv(dotenv_path=backend_env)
load_dotenv()  # also load local .env if present

app = FastAPI(
    title="Bank Statement Analyzer API",
    description="Microservice to parse bank statement PDFs and generate insights",
    version="1.0.0"
)

# This service is internal: only the Node backend calls it. Restrict CORS to
# the backend origin and do not accept browser credentials.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8000", "http://127.0.0.1:8000"],
    allow_credentials=False,
    allow_methods=["POST"],
    allow_headers=["Content-Type"],
)

MAX_UPLOAD_BYTES = 15 * 1024 * 1024

# Upper bound for a single AI provider call. Without it a hung provider holds
# the worker thread for the SDK default (several minutes) while the Node
# backend has already given up at 120 s.
AI_REQUEST_TIMEOUT_SECONDS = int(os.getenv("AI_REQUEST_TIMEOUT_SECONDS", "60"))


# The body cap allows for multipart boundaries and the (<=1 MB) category-cache
# field; the file itself is capped at MAX_UPLOAD_BYTES while it is copied.
MAX_REQUEST_BYTES = MAX_UPLOAD_BYTES + 2 * 1024 * 1024


@app.middleware("http")
async def cap_request_body(request, call_next):
    """Reject oversized uploads before Starlette spools them to disk."""
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > MAX_REQUEST_BYTES:
        from fastapi.responses import JSONResponse
        return JSONResponse(
            status_code=413,
            content={"detail": "The uploaded statement is too large (15 MB limit)."},
        )
    return await call_next(request)


# Optional shared secret for the internal backend -> parser call. When unset,
# the parser relies on binding to loopback only.
PARSER_API_KEY = os.getenv("PARSER_API_KEY")


def verify_parser_key(x_parser_key: Optional[str] = Header(default=None, alias="X-Parser-Key")):
    # Constant-time comparison so the key cannot be recovered byte by byte.
    if PARSER_API_KEY and not secrets.compare_digest(x_parser_key or "", PARSER_API_KEY):
        raise HTTPException(status_code=403, detail="Invalid parser API key.")


# API Keys dictionary for LLM calls
API_KEYS = {
    "OPENAI_API_KEY": os.getenv("OPENAI_API_KEY"),
    "GEMINI_API_KEY": os.getenv("GEMINI_API_KEY"),
    "GROQ_API_KEY": os.getenv("GROQ_API_KEY"),
    "DEEPSEEK_API_KEY": os.getenv("DEEPSEEK_API_KEY")
}

def parse_tabular_file(df: pd.DataFrame, bank: str) -> List[Dict[str, Any]]:
    def clean_amount(val):
        if pd.isna(val) or val is None:
            return 0.0
        val_str = str(val).strip().lower()
        if not val_str or val_str == 'nan':
            return 0.0

        # "500.00 Dr" / "500.00 debit" mean money out; "500.00 Cr" means money
        # in. Stripping the suffix as garbage (the old behaviour) recorded every
        # debit as a credit.
        negative = val_str.endswith(('dr', 'debit'))
        if negative:
            val_str = re.sub(r'(dr|debit)$', '', val_str)
        elif val_str.endswith(('cr', 'credit')):
            val_str = re.sub(r'(cr|credit)$', '', val_str)

        # Parentheses are accountant notation for a negative number.
        if val_str.strip().startswith('(') and val_str.strip().endswith(')'):
            negative = True
            val_str = val_str.strip()[1:-1]

        # Strip currency prefixes ("Rs. ", "INR ", "₹ ") then separators and
        # stray letters. The old pattern left the dot in "Rs." behind, which
        # made the amount unparseable.
        val_str = re.sub(r'^[^\d\-+(]*', '', val_str)
        val_str = re.sub(r'[\s,A-Za-z₹$]', '', val_str)
        try:
            amount = float(val_str)
        except (TypeError, ValueError):
            return 0.0
        return -abs(amount) if negative else amount

    def header_has(cell: str, keywords: List[str]) -> bool:
        # Token matching: the old substring test matched "cr" inside
        # "Description", which sent deposits to the wrong column and made
        # deposit-only spreadsheets parse as zero transactions. Single words
        # also match as a prefix ("desc" -> "description") and multi-word
        # keys match as a phrase ("value date").
        tokens = set(re.split(r'[^a-z0-9]+', cell))
        for keyword in keywords:
            if ' ' in keyword:
                if keyword in cell:
                    return True
            elif keyword in tokens or f"{keyword}s" in tokens:
                return True
            elif len(keyword) >= 4 and any(token.startswith(keyword) for token in tokens):
                return True
        return False

    all_rows = [list(df.columns)] + df.values.tolist()
    
    header_idx = -1
    date_idx, desc_idx, amount_idx, debit_idx, credit_idx, balance_idx = -1, -1, -1, -1, -1, -1
    
    date_keywords = ['date', 'txn date', 'transaction date', 'value date', 'date of transaction']
    desc_keywords = ['desc', 'narration', 'particular', 'remark', 'detail', 'payee', 'merchant']
    amount_keywords = ['amount']
    debit_keywords = ['debit', 'dr', 'withdrawal']
    credit_keywords = ['credit', 'cr', 'deposit']
    balance_keywords = ['balance']
    
    for i, row in enumerate(all_rows):
        row_strs = [str(cell).lower().strip() for cell in row]
        
        d_idx = next((j for j, c in enumerate(row_strs) if header_has(c, date_keywords)), -1)
        ds_idx = next((j for j, c in enumerate(row_strs) if header_has(c, desc_keywords)), -1)
        
        if d_idx != -1 and ds_idx != -1:
            header_idx = i
            date_idx = d_idx
            desc_idx = ds_idx
            amount_idx = next((j for j, c in enumerate(row_strs) if header_has(c, amount_keywords) and not header_has(c, debit_keywords) and not header_has(c, credit_keywords)), -1)
            debit_idx = next((j for j, c in enumerate(row_strs) if header_has(c, debit_keywords)), -1)
            credit_idx = next((j for j, c in enumerate(row_strs) if header_has(c, credit_keywords)), -1)
            balance_idx = next((j for j, c in enumerate(row_strs) if header_has(c, balance_keywords)), -1)
            break
            
    if header_idx == -1:
        return []
        
    def normalize_tabular_date(val: str) -> str:
        s = re.sub(r"\s+", " ", val.strip())
        for fmt in ("%d-%m-%Y", "%d/%m/%Y", "%Y-%m-%d", "%Y/%m/%d",
                    "%d-%m-%y", "%d/%m/%y", "%d %b %Y", "%d-%b-%Y",
                    "%d.%m.%Y", "%d.%m.%y", "%d %b %y", "%d-%b-%y",
                    "%b %d, %Y", "%Y-%m-%d %H:%M:%S"):
            try:
                return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
            except ValueError:
                continue
        return s

    transactions = []
    for row in all_rows[header_idx+1:]:
        if len(row) <= max(date_idx, desc_idx):
            continue
            
        date = str(row[date_idx]).strip()
        desc = str(row[desc_idx]).strip()
        if date.lower() == 'nan' or not date or desc.lower() == 'nan' or not desc:
            continue
            
        if "opening balance" in desc.lower() or "total" in date.lower():
            continue
            
        amount = 0.0
        if amount_idx != -1 and amount_idx < len(row):
            amount = clean_amount(row[amount_idx])

        if amount == 0.0:
            debit_val = clean_amount(row[debit_idx]) if (debit_idx != -1 and debit_idx < len(row)) else 0.0
            credit_val = clean_amount(row[credit_idx]) if (credit_idx != -1 and credit_idx < len(row)) else 0.0
            if debit_val != 0.0:
                amount = -abs(debit_val)
            elif credit_val != 0.0:
                amount = abs(credit_val)
            
        bal = 0.0
        if balance_idx != -1 and balance_idx < len(row):
            bal = clean_amount(row[balance_idx])
            
        if amount == 0.0:
            continue
            
        transactions.append({
            "date": normalize_tabular_date(date),
            "description": desc,
            "amount": amount,
            "type": "debit" if amount < 0 else "credit",
            "balance": bal,
            "reference": "",
            "bank": bank
        })
    return transactions

def parse_maybe_truncated_json_array(res_text: str) -> List[Dict[str, Any]]:
    """
    Attempts to parse a potentially truncated JSON list.
    First tries standard JSON parsing. If that fails, extracts all complete 
    flat JSON object blocks using regex.
    """
    clean_text = res_text.strip()
    if clean_text.startswith("```json"):
        clean_text = clean_text.replace("```json", "", 1).rstrip("`").strip()
    elif clean_text.startswith("```"):
        clean_text = clean_text.replace("```", "", 1).rstrip("`").strip()

    # 1. Try standard parsing
    try:
        parsed = json.loads(clean_text)
        if isinstance(parsed, list):
            return parsed
        elif isinstance(parsed, dict) and "results" in parsed and isinstance(parsed["results"], list):
            return parsed["results"]
    except Exception:
        pass

    # 2. Fallback: Find individual complete curly brace blocks that don't contain inner braces
    matches = re.findall(r'\{[^{}]*\}', clean_text)
    transactions = []
    for m in matches:
        try:
            obj = json.loads(m)
            if isinstance(obj, dict) and "date" in obj and "description" in obj:
                transactions.append(obj)
        except Exception:
            continue
            
    return transactions

def parse_pdf_generic_fallback(raw_text: str, bank: str) -> List[Dict[str, Any]]:
    """
    Non-AI fallback: extracts transactions from raw PDF text lines when
    bank-specific parsers and AI endpoints are unavailable.
    """
    date_formats = [
        "%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%Y/%m/%d",
        "%d/%m/%y", "%d-%m-%y", "%d %b %Y", "%d-%b-%Y",
        "%d %b %y", "%d-%b-%y", "%d %B %Y"
    ]

    def normalize_date(date_str: str) -> str:
        s = re.sub(r"\s+", " ", date_str.strip())
        for fmt in date_formats:
            try:
                return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
            except ValueError:
                continue
        return s

    date_prefix_re = re.compile(
        r"^\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2}|\d{1,2}[\s-][A-Za-z]{3,9}[\s-]\d{2,4})\s+(.+)$"
    )
    amount_re = re.compile(r"(?:₹|Rs\.?|INR)?\s*([+-]?\d[\d,]*\.\d{1,2})\s*(Cr|Dr|CR|DR)?")
    credit_hint_re = re.compile(r"\b(cr|credit|deposit|salary|refund|cashback|received|interest)\b", re.IGNORECASE)

    transactions: List[Dict[str, Any]] = []
    for raw_line in raw_text.splitlines():
        line = raw_line.strip()
        if not line:
            continue

        m = date_prefix_re.match(line)
        if not m:
            continue

        raw_date, rest = m.group(1), m.group(2)
        if any(skip in rest.lower() for skip in ("opening balance", "closing balance", "brought forward", "carried forward")):
            continue

        amt_matches = list(amount_re.finditer(rest))
        if not amt_matches:
            continue

        # If 2+ amounts appear, the last is usually running balance and second-to-last is txn amount.
        if len(amt_matches) >= 2:
            txn_match = amt_matches[-2]
            bal_match = amt_matches[-1]
            bal_val = float(bal_match.group(1).replace(",", ""))
        else:
            txn_match = amt_matches[-1]
            bal_val = 0.0

        raw_amt = float(txn_match.group(1).replace(",", ""))
        if raw_amt == 0.0:
            continue

        drcr = (txn_match.group(2) or "").lower()
        desc = rest[:txn_match.start()].strip(" -|:\t")
        if not desc:
            desc = rest.strip()

        if drcr == "cr" or (raw_amt > 0 and "+" in txn_match.group(0)):
            signed_amt = abs(raw_amt)
        elif drcr == "dr" or raw_amt < 0:
            signed_amt = -abs(raw_amt)
        elif credit_hint_re.search(rest):
            signed_amt = abs(raw_amt)
        else:
            signed_amt = -abs(raw_amt)

        transactions.append({
            "date": normalize_date(raw_date),
            "description": desc,
            "amount": signed_amt,
            "type": "credit" if signed_amt > 0 else "debit",
            "balance": bal_val,
            "reference": "",
            "bank": bank,
        })

    return transactions


def parse_pdf_via_ai(text: str, bank: str) -> List[Dict[str, Any]]:
    """
    Fallback method: Uses LLM to extract transaction objects from the PDF text.
    """
    prompt = f"""You are an expert financial data extractor. I will provide you with the raw text extracted from a bank statement PDF.
Your goal is to parse this text and extract all transactions into a structured JSON array.
Respond ONLY with the JSON array. Do not include markdown formatting like ```json or ```.

Each object in the array must have the exact following keys:
- "date": The date of the transaction in "YYYY-MM-DD" format.
- "description": The clean description or narration of the transaction.
- "amount": The transaction amount as a number. If it is an expense/debit/withdrawal, make it a negative number (e.g. -120.00). If it is income/credit/deposit, make it a positive number.
- "type": "debit" or "credit".
- "balance": The running balance after the transaction as a number.
- "reference": Cheque, reference, or UTR number if available, otherwise "".

Raw text from PDF:
{text}
"""
    errors = []
    
    # Try DeepSeek first
    if API_KEYS.get("DEEPSEEK_API_KEY"):
        try:
            # pyrefly: ignore [missing-import]
            from openai import OpenAI
            client = OpenAI(api_key=API_KEYS["DEEPSEEK_API_KEY"], base_url="https://api.deepseek.com")
            completion = client.chat.completions.create(
                messages=[{"role": "user", "content": prompt}],
                model="deepseek-chat",
                temperature=0,
                max_tokens=4096,
                timeout=AI_REQUEST_TIMEOUT_SECONDS,
            )
            res_text = completion.choices[0].message.content.strip()
            parsed = parse_maybe_truncated_json_array(res_text)
            if parsed:
                return parsed
        except Exception as e:
            errors.append(f"DeepSeek: {repr(e)}")
            print("DeepSeek AI parsing failed, falling back...", e)

    # Try Groq second
    if API_KEYS.get("GROQ_API_KEY"):
        try:
            # pyrefly: ignore [missing-import]
            from groq import Groq
            client = Groq(api_key=API_KEYS["GROQ_API_KEY"])
            completion = client.chat.completions.create(
                messages=[{"role": "user", "content": prompt}],
                model="llama-3.3-70b-versatile",
                temperature=0,
                max_tokens=4096,
                timeout=AI_REQUEST_TIMEOUT_SECONDS,
            )
            res_text = completion.choices[0].message.content.strip()
            parsed = parse_maybe_truncated_json_array(res_text)
            if parsed:
                return parsed
        except Exception as e:
            errors.append(f"Groq: {repr(e)}")
            print("Groq AI parsing failed, falling back...", e)

    # Try OpenAI second
    if API_KEYS.get("OPENAI_API_KEY"):
        try:
            # pyrefly: ignore [missing-import]
            from openai import OpenAI
            client = OpenAI(api_key=API_KEYS["OPENAI_API_KEY"])
            completion = client.chat.completions.create(
                messages=[{"role": "user", "content": prompt}],
                model="gpt-4o-mini",
                temperature=0,
                max_tokens=4096,
                timeout=AI_REQUEST_TIMEOUT_SECONDS,
            )
            res_text = completion.choices[0].message.content.strip()
            parsed = parse_maybe_truncated_json_array(res_text)
            if parsed:
                return parsed
        except Exception as e:
            errors.append(f"OpenAI: {repr(e)}")
            print("OpenAI AI parsing failed, falling back...", e)

    # Try Gemini third
    if API_KEYS.get("GEMINI_API_KEY"):
        try:
            # pyrefly: ignore [missing-import]
            from google import genai
            client = genai.Client(
                api_key=API_KEYS["GEMINI_API_KEY"],
                http_options={"timeout": AI_REQUEST_TIMEOUT_SECONDS * 1000},
            )
            result = client.models.generate_content(
                model='gemini-2.5-flash',
                contents=prompt,
            )
            res_text = result.text.strip()
            parsed = parse_maybe_truncated_json_array(res_text)
            if parsed:
                return parsed
        except Exception as e:
            errors.append(f"Gemini: {repr(e)}")
            print("Gemini AI parsing failed...", e)

    err_details = "; ".join(errors) if errors else "No active API keys found or configured."
    # Provider exceptions can contain account/host details; log them, do not
    # return them to the caller.
    print(f"All AI fallback endpoints failed: {err_details}")
    raise HTTPException(status_code=500, detail="All AI fallback endpoints failed to parse PDF.")

@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/categorize", response_model=CategorizeResponse, dependencies=[Depends(verify_parser_key)])
def categorize(request: CategorizeRequest):
    """
    Categorize a list of transactions without parsing a file.
    Accepts { transactions: [{id, description, amount, ...}], category_cache: {...} }
    and returns per-id categorization results using rules first, AI fallback second.
    """
    # Convert input to the dict format expected by categorize_transactions_batch.
    tx_list = []
    for t in request.transactions:
        tx_list.append({
            "id": t.id,
            "description": t.description,
            "amount": t.amount,
            "type": t.type,
            "balance": t.balance,
            "reference": t.reference,
            "bank": t.bank,
            "merchant_name": t.merchant_name or "",
            "vpa": t.vpa or "",
        })

    # Build user cache from the payload.
    user_cache = {}
    if request.category_cache is not None:
        try:
            user_cache = {
                str(description): str(category)
                for description, category in request.category_cache.items()
                if description and (category in CATEGORIES or category == 'Others')
            }
        except Exception:
            print("Ignoring malformed category_cache payload for /categorize")

    _, cache_updates = categorize_transactions_batch(
        tx_list,
        API_KEYS if request.use_ai else {},
        cache=user_cache,
        collect_updates=True,
    )

    results = []
    for t in tx_list:
        results.append(CategorizeTransactionResult(
            id=t["id"],
            category=t.get("category", "Others"),
            confidence=t.get("confidence", 40),
            needsReview=t.get("needsReview", True),
            categorizationSource=t.get("categorizationSource", "unknown"),
        ))

    return CategorizeResponse(results=results, cache_updates=cache_updates)


@app.post("/parse", response_model=ParseResponse, dependencies=[Depends(verify_parser_key)])
def parse_statement(
    file: UploadFile = File(...),
    password: Optional[str] = Form(None),
    category_cache: Optional[str] = Form(None),
    enable_ai: Optional[str] = Form("true"),
):
    """
    Parses a bank statement PDF, CSV, or Excel file.
    Exposes POST /parse.
    """
    allowed_exts = (".pdf", ".csv", ".xls", ".xlsx")
    if not file.filename.lower().endswith(allowed_exts):
        raise HTTPException(status_code=400, detail="Only PDF, CSV, and Excel statements are supported.")

    upload_size = getattr(file, "size", None)
    if upload_size is not None and upload_size > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="The uploaded statement is too large (15 MB limit).")

    # pyrefly: ignore [missing-import]
    import pdfplumber
    
    ext = os.path.splitext(file.filename)[1].lower()
    
    # Write to a temporary file
    temp_fd, temp_path = tempfile.mkstemp(suffix=ext)
    try:
        # This endpoint is deliberately synchronous: FastAPI runs it in a
        # worker thread, so a slow PDF/LLM parse cannot block other requests.
        with os.fdopen(temp_fd, 'wb') as tmp:
            # Stream in 1 MB chunks and stop at the limit: reading the whole
            # upload into memory before checking its size let a large file
            # exhaust RAM/disk first.
            written = 0
            for chunk in iter(lambda: file.file.read(1024 * 1024), b""):
                written += len(chunk)
                if written > MAX_UPLOAD_BYTES:
                    raise HTTPException(status_code=413, detail="The uploaded statement is too large (15 MB limit).")
                tmp.write(chunk)

        if os.path.getsize(temp_path) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="The uploaded statement is too large (15 MB limit).")

        pdf_password = password if password else None

        # Extract raw text to detect bank and for LLM fallback
        raw_text = ""
        
        if ext == ".pdf":
            try:
                with pdfplumber.open(temp_path, password=pdf_password) as pdf:
                    for page in pdf.pages:
                        text = page.extract_text()
                        if text:
                            raw_text += text + "\n"
            except Exception as e:
                err_type = type(e).__name__
                # pdfminer wraps the real cause in __context__, so inspect both:
                # a corrupt (not encrypted) PDF must be a 400, otherwise the UI
                # keeps asking for a password that cannot help.
                context_type = type(getattr(e, "__context__", None)).__name__
                if "password" in err_type.lower() or "password" in context_type.lower():
                    raise HTTPException(status_code=401, detail="PASSWORD_REQUIRED_OR_INCORRECT")
                print(f"PDF open failed ({err_type}/{context_type}): {e}")
                raise HTTPException(status_code=400, detail="Could not read this PDF file.")
        else:
            raw_text = "Tabular Data"

        is_pdf = ext == ".pdf"
        
        if not raw_text.strip():
            raise HTTPException(status_code=400, detail="The uploaded file contains no readable text.")

        # Detect the Bank
        bank = detect_bank(raw_text) if is_pdf else "CSV/Excel Bank"
        print(f"Detected Bank: {bank}")

        transactions = []
        confidence_score = 0.0
        parser_used = "regex_parser"

        if not is_pdf:
            try:
                if ext == ".csv":
                    df = pd.read_csv(temp_path, header=None, names=range(30))
                else:
                    df = pd.read_excel(temp_path, header=None, names=range(30))
                transactions = parse_tabular_file(df, bank)
                # Confidence is only high when rows were actually extracted.
                confidence_score = 90.0 if transactions else 0.0
                parser_used = "tabular_parser"
            except Exception as e:
                print("Tabular parsing failed:", repr(e))
                transactions = []
                confidence_score = 0.0

        # Choose the specific parser

        parser = None
        if bank == "ICICI":
            parser = ICICIBankParser()
        elif bank == "Indian Bank":
            parser = IndianBankParser()
        elif bank == "HDFC":
            parser = HDFCBankParser()
        elif bank == "SBI":
            parser = SBIBankParser()
        elif bank == "Axis":
            parser = AxisBankParser()
        elif bank == "Kotak":
            parser = KotakBankParser()

        # If bank is supported and it is a PDF, try regex parser
        if parser is not None and is_pdf and not transactions:
            try:
                # 1. First Attempt: Run standard parser (table extraction)
                result = parser.parse_pdf(temp_path, password=pdf_password)
                transactions = result.get("transactions", [])
                confidence_score = result.get("confidence_score", 0.0)
                parser_used = result.get("parser_used", "regex_parser")
                
                # 2. Retry Attempt: If confidence score is below 80, try fallback parser modes (like text regex fallback)
                if confidence_score < 80:
                    print(f"Validation confidence low ({confidence_score}%). Retrying with text fallback...")
                    fallback_txs = parser.parse_text_fallback(temp_path, password=pdf_password)
                    if fallback_txs:
                        # Re-calculate confidence for text fallback
                        total_rows = len(fallback_txs)
                        date_success = len(fallback_txs)
                        amount_success = len(fallback_txs)
                        balance_success = len([t for t in fallback_txs if t.get("balance") is not None])
                        
                        fallback_conf, fallback_val = parser.validate_and_score(
                            fallback_txs,
                            col_detection=True,
                            total_rows=total_rows,
                            date_success=date_success,
                            amount_success=amount_success,
                            balance_success=balance_success
                        )
                        
                        # If fallback parser gave better confidence, use it
                        if fallback_conf > confidence_score:
                            transactions = fallback_txs
                            confidence_score = fallback_conf
                            parser_used = "regex_parser_text_fallback"
                            print(f"Fallback parser improved confidence to {confidence_score}%")

            except Exception as ex:
                print(f"Parser exception encountered: {ex}. Retrying via text fallback if possible...")
                # Try direct text fallback in case of exceptions
                try:
                    fallback_txs = parser.parse_text_fallback(temp_path, password=pdf_password)
                    if fallback_txs:
                        transactions = fallback_txs
                        confidence_score = 75.0  # assign default fallback confidence
                        parser_used = "regex_parser_text_fallback"
                except Exception:
                    pass

        ai_allowed = str(enable_ai or "true").strip().lower() not in ("0", "false", "no", "off")
        active_api_keys = API_KEYS if ai_allowed else {}

        # 3. AI Fallback: Use AI if bank is unsupported, or if confidence score is still below 80
        if ai_allowed and (bank == "UNSUPPORTED" or confidence_score < 80) and is_pdf:
            print(f"Proceeding with AI Fallback. Reason: Bank={bank}, Confidence={confidence_score}%")
            try:
                ai_txs = parse_pdf_via_ai(raw_text, bank)

                # Format and normalize AI transactions
                transactions = []
                for tx in ai_txs:
                    if not isinstance(tx, dict):
                        continue
                    date_val = tx.get("date")
                    if not isinstance(date_val, str) or not date_val.strip():
                        continue
                    try:
                        amt = float(tx.get("amount"))
                        bal = float(tx.get("balance") or 0.0)
                    except (TypeError, ValueError):
                        continue

                    tx_type = tx.get("type")
                    if tx_type not in ("debit", "credit"):
                        tx_type = "debit" if amt < 0 else "credit"

                    transactions.append({
                        "date": date_val.strip(),
                        "description": str(tx.get("description") or "Unknown"),
                        "amount": round(amt, 2),
                        "type": tx_type,
                        "balance": round(bal, 2),
                        "reference": str(tx.get("reference") or ""),
                        "bank": bank
                    })

                confidence_score = 90.0  # High confidence assigned to parsed LLM structure
                parser_used = "ai_fallback"
            except Exception as ai_err:
                print(f"AI fallback unavailable ({ai_err}). Falling back to local parser and rule-based categorizer.")
                if not transactions:
                    transactions = parse_pdf_generic_fallback(raw_text, bank)
                    if transactions:
                        confidence_score = 60.0
                        parser_used = "local_fallback"
                if not transactions:
                    if isinstance(ai_err, HTTPException):
                        raise ai_err
                    raise HTTPException(status_code=500, detail=f"Failed to parse PDF: {ai_err}")

        # Apply rule-based & AI-based categorization in batch
        final_transactions = []
        for tx in transactions:
            # .get() defaults: a parser that omits an optional key must not
            # turn the whole upload into a 500.
            tx_obj = Transaction(
                date=str(tx.get("date") or ""),
                description=str(tx.get("description") or "Unknown"),
                amount=round(float(tx.get("amount") or 0.0), 2),
                type=tx.get("type") if tx.get("type") in ("debit", "credit") else "debit",
                balance=round(float(tx.get("balance") or 0.0), 2),
                reference=str(tx.get("reference") or ""),
                bank=str(tx.get("bank") or bank),
                merchant_name=str(tx.get("merchant_name") or ""),
                vpa=str(tx.get("vpa") or ""),
                category="Others"
            )
            final_transactions.append(tx_obj)

        # The backend sends the current user's corrections as JSON. The
        # parser must not fall back to the shared on-disk cache for a request
        # that already carries a user cache (including an intentionally empty
        # one), otherwise corrections could leak between accounts.
        user_cache = {}
        if category_cache is not None:
            try:
                parsed_cache = json.loads(category_cache)
                if isinstance(parsed_cache, dict):
                    user_cache = {
                        str(description): str(category)
                        for description, category in parsed_cache.items()
                        if description and (category in CATEGORIES or category == 'Others')
                    }
            except Exception:
                print("Ignoring malformed category_cache payload from backend")

        final_transactions, cache_updates = categorize_transactions_batch(
            final_transactions,
            active_api_keys,
            # Always user-scoped: falling back to the shared on-disk cache here
            # would leak one account's corrections into another's statement.
            cache=user_cache,
            collect_updates=True,
        )

        # Generate summary and conversational insights
        insights_res = generate_insights_summary(
            [t.model_dump() for t in final_transactions],
            active_api_keys,
        )
        
        response = ParseResponse(
            bank=bank,
            transactions=final_transactions,
            summary=insights_res["summary"],
            insights=insights_res["insights"],
            confidence_score=confidence_score,
            parser_used=parser_used,
            category_cache_updates=cache_updates,
        )
        return response

    finally:
        # Always clean up the temporary file
        if os.path.exists(temp_path):
            try:
                os.unlink(temp_path)
            except Exception:
                pass

if __name__ == "__main__":
    # pyrefly: ignore [missing-import]
    import uvicorn

    reload_enabled = os.getenv("PARSER_RELOAD", "true").strip().lower() not in (
        "0", "false", "no", "off"
    )
    uvicorn.run(
        "app:app",
        host=os.getenv("PARSER_HOST", "127.0.0.1"),
        port=int(os.getenv("PARSER_PORT", "8001")),
        reload=reload_enabled,
    )
