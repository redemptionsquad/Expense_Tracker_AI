# Tester & QA End-to-End Task Flow — ExpenseTracker AI

This document provides a comprehensive Quality Assurance (QA) plan, end-to-end test scenarios, edge-case matrices, and automated verification scripts for **ExpenseTracker AI**.

---

## 1. Test Environment Setup & Port Matrix

Ensure all three microservices are active before running the end-to-end test suites:

| Service | Port | Directory | Start Command | Health Check |
|---------|------|-----------|---------------|--------------|
| **Frontend** | `3000` | `/frontend` | `npm run dev` | `curl -I http://localhost:3000` |
| **Backend API** | `5000` | `/backend` | `npm start` | `curl -I http://localhost:5000/api/dashboard` (Returns 401) |
| **FastAPI Parser** | `8001` | `/bank_parser` | `uvicorn app:app --port 8001` | `curl http://localhost:8001/docs` (Swagger UI) |

### Model Context Protocol (MCP) Tools
The testing suite integrates with **Playwright MCP** (`mcp.json`):
- Server: `@playwright/mcp@latest`
- Execution: Enables automated browser interaction, UI form filling, screenshot captures, and client console log monitoring directly from agent tools.

---

## 2. End-to-End (E2E) Test Scenarios

### Test Flow 1: User Registration, Authentication & Route Guard
- **Goal**: Verify user account lifecycle and session protection.
- **Steps**:
  1. Navigate to `http://localhost:3000/register`.
  2. Register with a fresh email (e.g. `tester@example.com`, Password: `Password@123`).
  3. Verify automatic redirection to `http://localhost:3000/` upon successful account creation.
  4. Inspect browser cookies: verify `token` exists with `HttpOnly` enabled.
  5. Navigate to `/login` while authenticated: should redirect back to `/`.
  6. Click user avatar and select **Sign Out**: verify session terminates and redirects to `/login`.
  7. Attempt to open `/transactions` directly: verify `ProtectedRoute` blocks access and redirects to `/login`.

---

### Test Flow 2: Baseline Statement Upload (Single Month)
- **Goal**: Ingest an initial bank statement and verify dashboard KPI baseline.
- **Steps**:
  1. Log in as an authenticated user.
  2. Click **"Upload Statement"** in the navigation header.
  3. Select `sample_statement.csv` (October 2023 statement).
  4. Click **"Process Statement"**.
  5. Verify success toast: *"Processed 10 transactions... Added 10 new records"*.
  6. **Dashboard Verification**:
     - Period Selector shows: `"All Time"` and `"Oct 2023"`.
     - Total Inflow shows: `₹5,000.00` (Salary).
     - Total Outflow shows: `₹11,150.50` (Debits).
     - Savings Rate reflects deficit/surplus appropriately.
     - Recharts Pie Chart renders categories (`Food & Dining`, `Shopping`, `Fuel`, `Utilities`, etc.).
     - **MoM Comparison Section**: displays helpful single-month banner: *"Upload statements for at least 2 distinct months to unlock Month-over-Month comparison"*.

---

### Test Flow 3: Multi-Month Ingestion & Month-over-Month (MoM) Verification
- **Goal**: Verify permanent multi-month ledger retention and automated MoM variance calculations.
- **Steps**:
  1. Prepare a second month statement (e.g. `sample_nov_2023.csv`) with November 2023 transactions:
     ```csv
     Date,Description,Amount
     2023-11-01,Monthly Salary,6000.00
     2023-11-03,SWIGGY BANGALORE,-600.00
     2023-11-10,PETROL BUNK,-2200.00
     2023-11-15,BESCOM ELECTRICITY,-1400.00
     2023-11-20,AMAZON ONLINE,-3000.00
     ```
  2. Upload `sample_nov_2023.csv`.
  3. **Multi-Month Retention Verification**:
     - Open `/transactions`: verify both October and November transactions exist (15 total records).
     - Check that October transactions were **not deleted**.
  4. **MoM Comparison Card Verification**:
     - Header shows: `Oct 2023 → Nov 2023`.
     - Spending card compares October (`₹11,150.50`) vs November (`₹7,200.00`).
     - Shows Emerald savings badge: `-35.4% Spending Decreased (Saved ₹3,950)`.
     - Income card compares October (`₹5,000`) vs November (`₹6,000`): shows `+20.0% Income Increased`.
     - Category shift breakdown lists differences per category.
  5. **Period Selector Verification**:
     - Click **"Oct 2023"**: Dashboard metrics show October numbers only.
     - Click **"Nov 2023"**: Dashboard metrics show November numbers only.
     - Click **"All Time"**: Dashboard metrics show cumulative summary across both months.

---

### Test Flow 4: Duplicate Re-Upload Resilience (Deduplication Check)
- **Goal**: Ensure uploading the same statement or overlapping entries does not duplicate numbers.
- **Steps**:
  1. Re-upload `sample_statement.csv` (October 2023).
  2. Check response message: *"Added 0 new records (10 existing skipped)"*.
  3. Verify dashboard totals and transaction count remain completely unchanged.

---

### Test Flow 5: Password-Protected PDF Statement Flow
- **Goal**: Validate 401 prompt handling for protected statements.
- **Steps**:
  1. Upload a password-protected bank PDF (e.g. HDFC or ICICI e-statement).
  2. System receives `401 Unauthorized` from the Python parser.
  3. Modal displays password field: *"This statement is password-protected. Please enter the PDF password."*
  4. Input correct password and submit.
  5. Document is unlocked, parsed, and merged into the ledger.

---

### Test Flow 6: Inline Category Editing & Learning Loop
- **Goal**: Validate inline category correction and learning feedback cache.
- **Steps**:
  1. Navigate to `/transactions`.
  2. Locate an entry categorized under `Others` or `Miscellaneous`.
  3. Select a new category from the dropdown (e.g. `Groceries`).
  4. Verify the row updates immediately:
     - Confidence changes to `100%`.
     - Engine badge updates to `user_correction`.
  5. Return to `/`: verify Dashboard Pie Chart re-aggregates the updated category values.

---

### Test Flow 7: Ledger Reset Flow
- **Goal**: Verify user control over clearing stored data.
- **Steps**:
  1. Navigate to `/transactions`.
  2. Click the **"Reset Data"** button in the top action bar.
  3. Confirmation modal appears: *"Reset All Statement Data?"*.
  4. Click **"Yes, Delete All Data"**.
  5. Ledger empties cleanly.
  6. Return to `/`: Dashboard displays zeroed metrics and prompts to upload new statements.

---

## 3. QA Automated Smoke Test Checklist

Execute these CLI commands before submitting changes:

```powershell
# 1. Type check and build frontend
npm --prefix frontend run build

# 2. Syntax check backend controllers and server
node --check backend/server.js
node --check backend/controllers/uploadController.js
node --check backend/controllers/getController.js
node --check backend/controllers/authController.js

# 3. Check git modifications
git status -s
```
