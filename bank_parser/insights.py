# pyrefly: ignore [missing-import]
import pandas as pd
import os
import re
import time
from typing import List, Dict, Any, Optional
# pyrefly: ignore [missing-import]
from openai import OpenAI
# pyrefly: ignore [missing-import]
from groq import Groq
# pyrefly: ignore [missing-import]
from google import genai
# pyrefly: ignore [missing-import]
from google.genai import types as genai_types

AI_INSIGHTS_TIMEOUT_SECONDS = int(os.getenv("AI_INSIGHTS_TIMEOUT_SECONDS", "8"))
AI_INSIGHTS_MAX_TOTAL_SECONDS = int(os.getenv("AI_INSIGHTS_MAX_TOTAL_SECONDS", "15"))
AI_INSIGHTS_ENABLED = os.getenv("ENABLE_AI_INSIGHTS", "true").strip().lower() not in (
    "0", "false", "no", "off"
)

# Providers that cannot work (bad key, no credits, missing model) are skipped
# after the first failure instead of adding their timeout to every upload.
_DISABLED_INSIGHT_PROVIDERS = set()


def _error_status_code(error: Exception) -> Optional[int]:
    for attribute in ("status_code", "status", "code"):
        value = getattr(error, attribute, None)
        if isinstance(value, int):
            return value
    response = getattr(error, "response", None)
    status = getattr(response, "status_code", None)
    return status if isinstance(status, int) else None

def extract_merchant(desc: str) -> str:
    """
    Cleans up description to find a simplified merchant/payee name.
    E.g. HDFC0MERUPI/Blinkit/XXXXX95663/blinkit. -> Blinkit
         YESB0MCHUPI/Tea Boy/XXXXX/paytm... -> Tea Boy
    """
    desc_clean = desc.strip()
    
    # Try splitting by '/' which is common in Indian UPI transaction descriptions
    parts = desc_clean.split('/')
    if len(parts) > 1:
        # Check if the first part looks like a bank code or transaction code (e.g. YESB0PTMUPI, SBIN0016209)
        first = parts[0]
        # Match alphanumeric code (e.g. 4-15 chars containing digits) or UPI prefix
        if (len(first) >= 4 and any(c.isdigit() for c in first)) or first.upper() == 'UPI':
            merchant = parts[1].strip()
            # If the merchant name has placeholder text like 'XXXXX', it might be in parts[2] or let's clean it
            merchant = re.sub(r'X{3,}', '', merchant).strip()
            if merchant:
                return merchant
                
    # If no slashes but has 'UPI TO' or similar
    upi_to_match = re.search(r'UPI TO\s+([^/]+)', desc_clean, re.IGNORECASE)
    if upi_to_match:
        return upi_to_match.group(1).strip()
        
    # Default to first 30 characters
    return desc_clean[:30]

def generate_insights_summary(transactions: List[Dict[str, Any]], api_keys: dict) -> Dict[str, Any]:
    """
    Generates structured statistics and natural language insights.
    """
    if not transactions:
        return {
            "summary": {
                "total_expenses": 0.0,
                "total_income": 0.0,
                "top_category": "None",
                "top_merchants": [],
                "monthly_trend": {},
                "food_spending": 0.0,
                "transport_spending": 0.0,
                "shopping_spending": 0.0,
                "transaction_count": 0
            },
            "insights": ["No transaction data available to generate insights."]
        }
        
    df = pd.DataFrame(transactions)
    # AI-fallback dates are not normalised, and a single bad row used to raise
    # and fail the whole upload. Coerce instead; unknown dates group together.
    df['date'] = pd.to_datetime(df['date'], errors='coerce', format='mixed', dayfirst=True)
    df['month'] = df['date'].dt.strftime('%Y-%m').fillna('Unknown')
    
    # Separate expenses (debit) and income (credit)
    expenses_df = df[df['amount'] < 0]
    income_df = df[df['amount'] > 0]
    
    total_expenses = float(abs(expenses_df['amount'].sum()))
    total_income = float(income_df['amount'].sum())
    
    # Top Expense Category
    top_cat = "None"
    if not expenses_df.empty:
        cat_sums = expenses_df.groupby('category')['amount'].sum().abs()
        if not cat_sums.empty:
            top_cat = cat_sums.idxmax()
            
    # Top Merchants (clean merchant names first)
    df['merchant'] = df['description'].apply(extract_merchant)
    expenses_df = df[df['amount'] < 0] # Refresh with merchant column
    
    top_merchants = []
    if not expenses_df.empty:
        merchant_sums = expenses_df.groupby('merchant')['amount'].sum().abs().reset_index()
        merchant_sums = merchant_sums.sort_values(by='amount', ascending=False).head(5)
        for _, row in merchant_sums.iterrows():
            top_merchants.append({
                "merchant": row['merchant'],
                "amount": float(row['amount'])
            })
            
    # Monthly spending trend (both expenses and income)
    monthly_trend = {}
    if not df.empty:
        for m in df['month'].unique():
            m_df = df[df['month'] == m]
            exp_sum = abs(m_df[m_df['amount'] < 0]['amount'].sum())
            inc_sum = m_df[m_df['amount'] > 0]['amount'].sum()
            monthly_trend[m] = {
                "expense": round(float(exp_sum), 2),
                "income": round(float(inc_sum), 2)
            }
            
    # Category specific spending
    food_spending = float(abs(df[(df['category'] == 'Food & Dining') & (df['amount'] < 0)]['amount'].sum()))
    transport_spending = float(abs(df[(df['category'] == 'Transport') & (df['amount'] < 0)]['amount'].sum()))
    shopping_spending = float(abs(df[(df['category'] == 'Shopping') & (df['amount'] < 0)]['amount'].sum()))
    
    summary = {
        "total_expenses": round(total_expenses, 2),
        "total_income": round(total_income, 2),
        "top_category": top_cat,
        "top_merchants": top_merchants,
        "monthly_trend": monthly_trend,
        "food_spending": round(food_spending, 2),
        "transport_spending": round(transport_spending, 2),
        "shopping_spending": round(shopping_spending, 2),
        "transaction_count": len(transactions)
    }
    
    # Generate conversational insights using LLM
    insights = []
    
    prompt = f"""You are a personal finance assistant. Analyze these expense statistics and generate 3-5 short, conversational, action-oriented insights in a bulleted list. 
Refer to amounts in Indian Rupees (e.g. ₹X,XXX).
Keep them brief and natural, like a personal banker talking to a client.

Data:
- Total Expenses: ₹{summary['total_expenses']}
- Total Income: ₹{summary['total_income']}
- Top Category: {summary['top_category']}
- Food Spending: ₹{summary['food_spending']}
- Transport Spending: ₹{summary['transport_spending']}
- Shopping Spending: ₹{summary['shopping_spending']}
- Top 3 Merchants: {', '.join([f"{m['merchant']} (₹{m['amount']})" for m in summary['top_merchants'][:3]])}
- Monthly Trend: {summary['monthly_trend']}

Return ONLY the bulleted list. Do not include introductory text, salutations, or markdown formatting blocks like ```json.
"""

    # LLM Fallback Chain. Rule-based insights below are always available, so
    # AI is best-effort and time-bounded instead of delaying every upload.
    used_ai = False
    deadline = time.monotonic() + AI_INSIGHTS_MAX_TOTAL_SECONDS

    if AI_INSIGHTS_ENABLED:
        # 1. Groq
        if (
            not used_ai
            and "GROQ_API_KEY" not in _DISABLED_INSIGHT_PROVIDERS
            and api_keys.get("GROQ_API_KEY")
            and time.monotonic() < deadline
        ):
            try:
                client = Groq(
                    api_key=api_keys["GROQ_API_KEY"],
                    timeout=AI_INSIGHTS_TIMEOUT_SECONDS,
                )
                completion = client.chat.completions.create(
                    messages=[{"role": "user", "content": prompt}],
                    model="llama-3.3-70b-versatile",
                    temperature=0.7,
                )
                response = (completion.choices[0].message.content or "").strip()
                lines = [line.strip().lstrip('-* ').strip() for line in response.split('\n') if line.strip()]
                insights = [l for l in lines if l]
                used_ai = bool(insights)
            except Exception as e:
                status = _error_status_code(e)
                if status in (401, 402, 403, 404):
                    _DISABLED_INSIGHT_PROVIDERS.add("GROQ_API_KEY")
                print("Groq insights generation failed:", e)

        # 2. OpenAI
        if (
            not used_ai
            and "OPENAI_API_KEY" not in _DISABLED_INSIGHT_PROVIDERS
            and api_keys.get("OPENAI_API_KEY")
            and time.monotonic() < deadline
        ):
            try:
                client = OpenAI(
                    api_key=api_keys["OPENAI_API_KEY"],
                    timeout=AI_INSIGHTS_TIMEOUT_SECONDS,
                )
                completion = client.chat.completions.create(
                    messages=[{"role": "user", "content": prompt}],
                    model="gpt-4o-mini",
                    temperature=0.7,
                )
                response = (completion.choices[0].message.content or "").strip()
                lines = [line.strip().lstrip('-* ').strip() for line in response.split('\n') if line.strip()]
                insights = [l for l in lines if l]
                used_ai = bool(insights)
            except Exception as e:
                status = _error_status_code(e)
                if status in (401, 402, 403, 404):
                    _DISABLED_INSIGHT_PROVIDERS.add("OPENAI_API_KEY")
                print("OpenAI insights generation failed:", e)

        # 3. Gemini
        if (
            not used_ai
            and "GEMINI_API_KEY" not in _DISABLED_INSIGHT_PROVIDERS
            and api_keys.get("GEMINI_API_KEY")
            and time.monotonic() < deadline
        ):
            try:
                client = genai.Client(
                    api_key=api_keys["GEMINI_API_KEY"],
                    http_options=genai_types.HttpOptions(
                        timeout=AI_INSIGHTS_TIMEOUT_SECONDS * 1000
                    ),
                )
                result = client.models.generate_content(
                    model='gemini-2.5-flash',
                    contents=prompt,
                )
                response = (result.text or "").strip()
                lines = [line.strip().lstrip('-* ').strip() for line in response.split('\n') if line.strip()]
                insights = [l for l in lines if l]
                used_ai = bool(insights)
            except Exception as e:
                status = _error_status_code(e)
                if status in (401, 402, 403, 404):
                    _DISABLED_INSIGHT_PROVIDERS.add("GEMINI_API_KEY")
                print("Gemini insights generation failed:", e)

    # Fallback to rule-based insights if all AI calls failed or no keys
    if not insights:
        insights.append(f"Your total expenses for this period are ₹{summary['total_expenses']:.2f}, while your total income is ₹{summary['total_income']:.2f}.")
        if summary['top_category'] != "None":
            insights.append(f"{summary['top_category']} is your top spending category.")
        if summary['food_spending'] > 0:
            insights.append(f"You spent ₹{summary['food_spending']:.2f} on food & dining.")
        if summary['top_merchants']:
            insights.append(f"Your highest merchant expense was with {summary['top_merchants'][0]['merchant']} totaling ₹{summary['top_merchants'][0]['amount']:.2f}.")
            
    return {
        "summary": summary,
        "insights": insights
    }
