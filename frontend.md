# Frontend Test & Task Flow — ExpenseTracker AI

This document outlines the architecture, component hierarchy, state workflows, testing procedures, and verification checklists for the **ExpenseTracker AI** Frontend application.

---

## 1. Frontend Stack & Architecture Overview

- **Framework**: React 19 (`react`, `react-dom`)
- **Build Tool**: Vite 8 (`vite`, `@vitejs/plugin-react`)
- **Language**: TypeScript 5.8+ (Strict mode: `noImplicitAny: true`, strict null checks)
- **State Management & Data Fetching**: TanStack React Query v5 (`@tanstack/react-query`)
- **Routing**: React Router v7 (`react-router-dom`)
- **Data Visualization**: Recharts 3.x (`recharts`)
- **Design Tokens & Styling**: Tailwind CSS 3.4 (Dark obsidian `#0b0f19`, Emerald `#10b981`, Teal `#06b6d4`, Rose `#f43f5e`)
- **Icons**: Lucide React (`lucide-react`)

### Dev Server & Proxy
- Port: `http://localhost:3000`
- API Proxy: In `vite.config.ts`, `/api` proxies to `http://localhost:5000` with `changeOrigin: true`.

---

## 2. Component Hierarchy & Page Map

```text
src/
├── App.tsx                     # Route definitions, QueryClientProvider, AuthProvider, Layout shell
├── main.tsx                    # Entry point mounting to #root
├── index.css                   # Obsidian dark theme CSS variables & button/card utilities
├── api.ts                      # Typed Fetch client for all backend REST endpoints
├── types/index.ts              # TypeScript interfaces (Transaction, DashboardData, MonthlyDatum, etc.)
│
├── context/
│   └── AuthContext.tsx         # User session state, login/register/logout handlers
│
├── components/
│   ├── Header.tsx              # App bar, user profile, mobile drawer trigger, statement upload trigger
│   ├── Sidebar.tsx             # Main navigation (Dashboard, Transactions), active state indicators
│   ├── ProtectedRoute.tsx      # Route guard redirecting unauthenticated users to /login
│   ├── UploadModal.tsx         # Modal for drag-and-drop CSV/PDF bank statement upload
│   ├── AIInsightsCard.tsx      # Smart spend analysis & real-time financial tips widget
│   ├── CategoryBudgets.tsx     # Category budget limit progress bars with inline editing
│   └── RecurringSubscriptions.tsx # Detected auto-debit subscriptions & fixed burn rate
│
└── pages/
    ├── Dashboard.tsx           # Multi-month KPIs, MoM comparison panel, Inflow/Outflow trends, Pie chart
    ├── Transactions.tsx        # Filterable transaction ledger (Month, Category, Engine, Search, Review)
    ├── Login.tsx               # User authentication form
    └── Register.tsx            # New user registration form
```

---

## 3. Core Frontend Task Flows

### Flow 1: Statement Upload Flow
1. User clicks **"Upload Statement"** in the Header, Dashboard, or Transactions ledger.
2. `UploadModal.tsx` opens.
3. User selects or drags a `.pdf` or `.csv` file:
   - If PDF is password-protected, the modal displays a password input field.
4. Mutation `uploadStatement(file, password)` is called.
5. On HTTP 200 response:
   - `queryClient.invalidateQueries({ queryKey: ['dashboard'] })`
   - `queryClient.invalidateQueries({ queryKey: ['transactions'] })`
   - Modal closes and displays updated records without page reload.
6. On HTTP 401 response:
   - Modal prompts user: *"This statement is password-protected. Please enter the PDF password."*

### Flow 2: Multi-Month & Month-over-Month (MoM) Navigation Flow
1. `Dashboard.tsx` fetches `getDashboardData()` via TanStack Query.
2. The **Period Selector Bar** dynamically extracts all available months from `data.months`.
3. Default selection is **"All Time"**:
   - KPI cards display total cumulative Balance, Income, Expense, and Savings Rate.
   - The **MoM Comparison Card** automatically compares the **latest recorded month** against the **preceding month**.
4. When user clicks a specific month (e.g. **"Nov 2023"**):
   - Active metrics recompute for November 2023.
   - MoM comparison compares November 2023 against October 2023.
   - Category Pie Chart filters to show November 2023 debits.
   - Monthly Inflow/Outflow BarChart highlights November.

### Flow 3: Transaction Ledger Filtering & Category Editing Flow
1. `Transactions.tsx` loads all user transactions via `getTransactions()`.
2. Available months are extracted from transaction dates and populated into the **Month Filter Dropdown**.
3. User can filter simultaneously by:
   - Search term (description or amount)
   - Month (`ALL` or `YYYY-MM`)
   - Category (`ALL` or specific category)
   - Engine (`ALL`, `AI Engine`, `Rule Engine`)
   - Review status (`Needs Review` only)
4. Inline category change triggers `updateTransactionCategory(id, newCategory)`:
   - Invalidates `['transactions']` and `['dashboard']` caches.
   - Status badge updates to **Verified** and source to **user_correction**.

---

## 4. Test Verification Checklist for Frontend

| Test ID | Test Scenario | Expected Result | Pass Criteria |
|---------|---------------|-----------------|---------------|
| **TC-FE-01** | Production Build | Vite + TypeScript compile with zero errors | `npm --prefix frontend run build` exits 0 |
| **TC-FE-02** | Recharts Tooltips | Hovering over PieChart and BarChart renders custom tooltips | No `TooltipProps` type warnings, correct formatted currency |
| **TC-FE-03** | Statement Period Switching | Clicking a month tab updates KPIs and category breakdown | Values match selected month, no UI lag |
| **TC-FE-04** | MoM Variance Calculation | When 2+ months exist, shows spend increase/decrease | Emerald badge for savings, Rose badge for increase |
| **TC-FE-05** | Single Month Fallback | When only 1 month exists, comparison panel shows helpful prompt | Informative prompt to upload another month, no crash |
| **TC-FE-06** | Reset Data Modal | Clicking "Reset Data" in Transactions displays confirmation modal | Warning modal appears, cancel closes, confirm clears data |
| **TC-FE-07** | Responsive Layout | Mobile menu opens on small screens | Sidebar slides in; drawer dismisses on backdrop click |
