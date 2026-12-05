# Backend Test & Task Flow — ExpenseTracker AI

This document specifies the backend service architecture, request lifecycles, microservice dispatch pipelines, deduplication algorithms, and testing procedures for the **ExpenseTracker AI** Express REST API.

---

## 1. Backend Stack & Runtime Overview

- **Runtime**: Node.js v18+ (ES Modules: `"type": "module"` in `package.json`)
- **Web Framework**: Express 5.2+ (`express`)
- **Database Driver**: MongoDB Native Driver v7 (`mongodb`) — *No Mongoose ORM*
- **Authentication**: JWT (`jsonwebtoken`) stored in HTTP-only cookies (`cookie-parser`)
- **File Uploads**: Multer (`multer`) with temporary buffer staging
- **Request Validation**: Zod v4 schemas (`zod`) with automated middleware formatting
- **Password Security**: Bcrypt (`bcryptjs`) for user credentials
- **External Integration**: HTTP Multipart dispatch to Python FastAPI parser (`bank_parser` on port 8001)

### Port & Configuration
- Port: `http://localhost:5000` (configurable via `PORT` in `backend/.env`)
- MongoDB URI: configured via `MONGODB_URI` in `backend/.env`
- Python Parser URL: `http://localhost:8001/parse` (configurable via `PARSER_URL`)

---

## 2. API Endpoint Directory

| Method | Endpoint | Protection | Description | Controller Action |
|--------|----------|------------|-------------|-------------------|
| `POST` | `/api/auth/register` | Public | Register new user account | `registerUser` |
| `POST` | `/api/auth/login` | Public | Authenticate user & issue JWT cookie | `loginUser` |
| `POST` | `/api/auth/logout` | Public | Clear auth cookie | `logoutUser` |
| `GET` | `/api/auth/me` | Protected | Fetch authenticated user profile | `getMe` |
| `POST` | `/api/upload-statement`| Protected | Ingest bank statement PDF/CSV/Excel | `uploadStatement` |
| `GET` | `/api/dashboard` | Protected | Multi-month totals, category map & MoM metrics | `getDashboardData` |
| `GET` | `/api/transactions` | Protected | List transactions (supports `?month=YYYY-MM`) | `getTransactions` |
| `PUT` | `/api/transaction/:id/category` | Protected | Inline category correction + feedback cache | `updateCategory` |
| `DELETE`| `/api/transactions` | Protected | Clear all transactions for authenticated user | `clearTransactions` |

---

## 3. Core Backend Task Flows

### Flow 1: Statement Ingestion & Deduplication Pipeline
```mermaid
sequenceDiagram
    participant Client as Frontend
    participant Express as Express (uploadController)
    participant Parser as FastAPI (app.py :8001)
    participant DB as MongoDB (transactions)

    Client->>Express: POST /api/upload-statement (file + password)
    Express->>Express: Multer writes to uploads/
    Express->>Parser: POST /parse (Multipart Form)
    alt PDF Password Required or Invalid
        Parser-->>Express: 401 Unauthorized
        Express-->>Client: 401 { error: "Password required" }
    else Successfully Parsed
        Parser-->>Express: 200 { bank, transactions, summary, insights }
        Express->>Express: Delete local temp file (fs.unlinkSync)
        Express->>DB: Query existing keys: date|description|amount
        Express->>Express: Deduplicate: filter out existing records
        Express->>DB: insertMany(newTransactions)
        Express-->>Client: 200 { message, addedCount, skippedCount }
    end
```

#### Deduplication Algorithm
```javascript
const makeKey = (dateVal, desc, amt) => {
  const d = new Date(dateVal);
  const dStr = isNaN(d.getTime()) ? String(dateVal) : d.toISOString().slice(0, 10);
  const cleanDesc = (desc || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const amtVal = Number(amt).toFixed(2);
  return `${dStr}|${cleanDesc}|${amtVal}`;
};
```
- Deduplication prevents duplicate records when users re-upload or upload overlapping statement ranges.
- **Rule**: Never call `deleteMany({ user })` on upload. Statements must persist permanently.

### Flow 2: Multi-Month Aggregation & MoM Calculation (`getDashboardData`)
1. Fetches all transactions for `req.user._id` sorted by `date ASC`.
2. Groups transactions chronologically by month key `YYYY-MM`:
   - Income: `amount > 0`
   - Expense: `Math.abs(amount)` for `amount < 0`
   - Category totals per month
3. If `months.length >= 2`:
   - Compares latest month against immediately preceding month:
     - `expenseChange = latest.expense - prev.expense`
     - `expenseChangePct = ((expenseChange / prev.expense) * 100).toFixed(1)`
     - `incomeChange = latest.income - prev.income`
     - `balanceChange = latest.balance - prev.balance`
     - Category comparison array comparing spend changes for each active category.
4. Returns `{ totalIncome, totalExpense, categoryData, monthlyData, months, comparison }`.

---

## 4. Test Verification Checklist for Backend

| Test ID | Test Scenario | Expected Result | Pass Criteria |
|---------|---------------|-----------------|---------------|
| **TC-BE-01** | Syntax & Imports Check | Node checks ES module syntax without errors | `node --check backend/server.js` exits 0 |
| **TC-BE-02** | Registration & Login | Issues JWT cookie (`token`) with `httpOnly: true` | Valid cookie received; `/api/auth/me` returns user |
| **TC-BE-03** | Statement Deduplication | Re-uploading `sample_statement.csv` adds 0 new records | `addedCount: 0, skippedCount: 10` |
| **TC-BE-04** | MoM Math Integrity | Month 2 vs Month 1 calculates exact variance | `expenseChange` and `%` match manual calculation |
| **TC-BE-05** | Category Correction | `PUT /api/transaction/:id/category` updates category | `categorizationSource: 'user_correction', confidence: 100` |
| **TC-BE-06** | Reset Transactions | `DELETE /api/transactions` wipes only current user data | Returns 200; subsequent `GET /api/transactions` returns `[]` |
| **TC-BE-07** | Protected Route Guard | Requests without JWT cookie are rejected | Returns 401 Unauthorized `{ error: "Not authorized" }` |
