from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

class Transaction(BaseModel):
    date: str = Field(description="Transaction date in YYYY-MM-DD format")
    description: str = Field(description="Normalized description or narration")
    amount: float = Field(description="Amount (positive for credits, negative for debits)")
    type: str = Field(description="Transaction type: 'debit' or 'credit'")
    balance: float = Field(description="Running balance after transaction")
    reference: str = Field(default="", description="Cheque/Reference/UTR number if available")
    bank: str = Field(description="Name of the bank")
    category: str = Field(default="Others", description="Categorized transaction segment")
    confidence: int = Field(default=40, description="Category confidence score from 0 to 100")
    needsReview: bool = Field(default=True, description="Whether the category should be reviewed by the user")
    categorizationSource: str = Field(default="unknown", description="Source used to categorize the transaction")
    # enrich_transaction() attaches these for the categorizer; exclude=True keeps
    # them out of the /parse JSON so the response shape is unchanged.
    merchant_name: str = Field(default="", exclude=True, description="UPI merchant name (internal only)")
    vpa: str = Field(default="", exclude=True, description="UPI VPA (internal only)")

class Summary(BaseModel):
    total_expenses: float
    total_income: float
    top_category: str
    transaction_count: int

class ParseResponse(BaseModel):
    bank: str
    transactions: List[Transaction]
    summary: Dict[str, Any]
    insights: List[str]
    confidence_score: float
    parser_used: str
    # Per-user description -> category mappings learned during this parse.
    # The backend persists these in MongoDB; the parser does not write them
    # to a shared file.
    category_cache_updates: Dict[str, str] = Field(default_factory=dict)


class CategorizeTransactionInput(BaseModel):
    id: str
    description: str
    amount: float
    type: str = "debit"
    merchant_name: Optional[str] = None
    vpa: Optional[str] = None
    balance: float = 0.0
    reference: str = ""
    bank: str = ""


class CategorizeTransactionResult(BaseModel):
    id: str
    category: str
    confidence: int
    needsReview: bool
    categorizationSource: str


class CategorizeRequest(BaseModel):
    transactions: List[CategorizeTransactionInput]
    category_cache: Optional[Dict[str, str]] = None
    # Recategorization is a deterministic re-run of the rules/cache. AI is only
    # used when parsing new statements, so callers can skip the slow fallback.
    use_ai: bool = True


class CategorizeResponse(BaseModel):
    results: List[CategorizeTransactionResult]
    cache_updates: Dict[str, str] = Field(default_factory=dict)
