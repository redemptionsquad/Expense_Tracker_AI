# AGENTS.md — ExpenseTracker AI Agent Guidelines & Architecture

Welcome, AI Agent! This document provides complete architectural context, operational principles, subagent personas, directory maps, and coding conventions for working on the **ExpenseTracker AI** codebase.

---

## 1. Product Overview & Vision

**ExpenseTracker AI** is an intelligent, privacy-first personal finance and bank statement intelligence platform. 

### Key Capabilities
- **Multi-Format Statement Ingestion**: Seamlessly parses bank statements in PDF (including password-protected files), CSV, XLS, and XLSX across major banks (HDFC, ICICI, SBI, Indian Bank, Axis, etc.).
- **Hybrid AI Categorization**: Combines fast regex/rule matching with fallback LLM categorizers (Gemini, Groq, OpenAI) to categorize debit/credit transactions with high confidence.
- **Permanent Multi-Month Ledger**: Retains historical statements permanently across uploads with intelligent deduplication (by date, description, and amount).
- **Month-over-Month (MoM) Analytics**: Interactive financial comparisons between consecutive months—tracking changes in spending, income, savings rates, and category-level spending shifts.
- **Glassmorphism Dark-Mode UI**: Built with React 19, TypeScript, Tailwind CSS, Recharts, and Lucide icons.

---

## 2. System Architecture & Tech Stack

```mermaid
flowchart TD
    User["User Browser / Client"] -->|Vite Dev Server (Port 3000)| Frontend["Frontend (React 19 + TypeScript + Tailwind)"]
    Frontend -->|Proxy: /api/*| Backend["Backend (Node.js + Express 5, Port 5000)"]
    Backend -->|Multipart Form: /parse| Parser["Parser Microservice (FastAPI + Python, Port 8001)"]
    Parser -->|Rule Engine + LLM API| AIModels["LLMs (Gemini / Groq / OpenAI)"]
    Parser -->|Parsed JSON & Insights| Backend
    Backend -->|Native MongoDB Driver| Database[("MongoDB (Atlas / Local)")]
```

### Stack Breakdown
- **Frontend** (`/frontend`):
  - Framework: React 19 + Vite 8 + TypeScript (strict mode)
  - State & Data Fetching: TanStack React Query v5
  - Routing: React Router v7
  - Data Visualizations: Recharts 3.x
  - Styling: Tailwind CSS 3.4 (Dark obsidian & glassmorphism theme)
  - Icons: Lucide React
- **Backend** (`/backend`):
  - Runtime: Node.js (ES Modules, `"type": "module"`)
  - Framework: Express 5
  - Database Driver: MongoDB Native Driver (`mongodb` v7)
  - Authentication: JWT (`jsonwebtoken`) + HTTP-only cookies (`cookie-parser`) + bcryptjs
  - Request Validation: Zod v4 (`zod`)
  - File Uploads: Multer (`multer`)
- **Bank Parser Microservice** (`/bank_parser`):
  - Framework: FastAPI + Uvicorn (Port 8001)
  - PDF & Tabular Extraction: `pdfplumber`, `pypdf`, `pandas`, `openpyxl`
  - Categorization: Local heuristic rule engines + Gemini/OpenAI/Groq LLM fallbacks

---

## 3. Directory Map

```text
Expense_Tracker_AI/
├── AGENTS.md                         # This file (AI agent guidelines & system architecture)
├── README.md                         # Human-facing setup & quickstart guide
├── sample_statement.csv              # Test statement data
│
├── frontend/                         # Client React Application (Port 3000)
│   ├── src/
│   │   ├── components/               # UI components
│   │   │   ├── AIInsightsCard.tsx    # Automated insights & anomalies card
│   │   │   ├── CategoryBudgets.tsx   # Budget progress & category target trackers
│   │   │   ├── Header.tsx            # App navigation bar & user profile
│   │   │   ├── ProtectedRoute.tsx    # Client-side route protection
│   │   │   ├── RecurringSubscriptions.tsx # Fixed burn-rate detection widget
│   │   │   ├── Sidebar.tsx           # Navigation drawer (desktop & mobile)
│   │   │   └── UploadModal.tsx       # Drag-and-drop statement upload modal
│   │   ├── context/
│   │   │   └── AuthContext.tsx       # Auth provider & session listener
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx         # MoM comparisons, KPI widgets, & Recharts
│   │   │   ├── Login.tsx             # Authentication page
│   │   │   ├── Register.tsx          # Account registration page
│   │   │   └── Transactions.tsx      # Filterable transaction ledger & category editor
│   │   ├── types/
│   │   │   └── index.ts              # TypeScript interfaces & API contracts
│   │   ├── api.ts                    # Typed API client functions (Fetch API wrapper)
│   │   ├── App.tsx                   # Main route tree & QueryClientProvider
│   │   ├── index.css                 # Obsidian dark theme CSS & design tokens
│   │   └── main.tsx                  # React DOM root entry
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts                # Port 3000 & /api proxy to Port 5000
│
├── backend/                          # Express REST API (Port 5000)
│   ├── config/
│   │   └── db.js                     # MongoDB native client initialization
│   ├── controllers/
│   │   ├── authController.js         # Register, login, logout, getMe
│   │   ├── getController.js          # getTransactions, getDashboardData, clearTransactions
│   │   ├── updateController.js       # updateCategory (inline correction + feedback learning)
│   │   └── uploadController.js       # uploadStatement, deduplication, microservice dispatch
│   ├── middleware/
│   │   ├── authMiddleware.js         # JWT cookie validation & user context injection
│   │   └── validate.js               # Zod validation middleware wrapper
│   ├── models/
│   │   ├── Transaction.js            # MongoDB transactions collection helper
│   │   └── User.js                   # MongoDB users collection helper
│   ├── routes/
│   │   └── api.js                    # Express router endpoint definitions
│   ├── utils/
│   │   └── categorizer.js            # Node-level categorizer & user correction feedback cache
│   ├── validators/
│   │   └── schemas.js                # Zod schemas for auth & transaction updates
│   ├── .env                          # Backend environment variables
│   ├── package.json
│   └── server.js                     # Express app initialization & event listeners
│
├── mobile/                           # Expo React Native app (Play Store target)
│   ├── App.js                        # Auth + tab navigation + production config gate
│   ├── app.config.js                 # Env-aware Expo config (HTTPS production guards)
│   ├── eas.json                      # EAS Android build profiles
│   └── src/                          # Screens, API client, Ledger theme, Secure Store auth
│
└── bank_parser/                      # Python FastAPI Microservice (Port 8001)
    ├── parsers/                      # Bank-specific PDF & tabular parsers
    │   ├── hdfc.py
    │   ├── icici.py
    │   ├── indian_bank.py
    │   └── sbi.py
    ├── app.py                        # FastAPI /parse endpoint
    ├── categorizer.py                # Regex rules + LLM batch categorization
    ├── detector.py                   # Bank auto-detection from text patterns
    ├── insights.py                   # Spending velocity & burn-rate calculations
    ├── models.py                     # Pydantic schemas
    └── requirements.txt
```

---

## 4. Key Agent Personas & Responsibilities

When operating on this codebase, adopt or delegate according to these roles:

### 1. Fullstack Coordinator (`self` / `coordinator`)
- **Focus**: End-to-end integration across Frontend, Backend, and Microservice.
- **Checks**: Ensures contract consistency between TypeScript types (`frontend/src/types/index.ts`), Express controllers, and FastAPI Pydantic models.

### 2. Frontend Engineer
- **Focus**: `frontend/src/`
- **Guidelines**:
  - Always run `npm --prefix frontend run build` before completing UI tasks to ensure zero TypeScript or Vite build errors.
  - Maintain the Obsidian glassmorphism palette (`--bg-canvas: #0b0f19`, Emerald `#10B981`, Teal `#06B6D4`, Rose `#F43F5E`).
  - Handle Recharts custom tooltips cleanly without strict `TooltipProps` type mismatches.
  - Keep components responsive across mobile and desktop.

### 3. Backend & Database Engineer
- **Focus**: `backend/`
- **Guidelines**:
  - **Never wipe user data on upload**: Do not call `deleteMany({ user })` inside `uploadController.js`. All uploads must merge into the user's permanent ledger using deduplication.
  - Query with native MongoDB driver (`collection.find()`, `collection.insertOne()`, `collection.insertMany()`).
  - Always validate incoming requests using Zod schemas (`validators/schemas.js`).
  - Authenticate requests with `protect` middleware and scope queries to `req.user._id`.

### 4. Data & Parser Specialist
- **Focus**: `bank_parser/`
- **Guidelines**:
  - Maintain resilient date and currency sanitizers in Python (`clean_amount`).
  - Ensure password-protected PDFs return clean `401 Unauthorized` responses so the frontend prompts the user for the statement password.
  - Preserve the fallback chain: Rule Matching → Cache Lookup → Fast LLM → Default category (`Others`).

---

## 5. Critical Engineering Rules for Agents

> [!IMPORTANT]
> **Data Persistence Rule**: Bank statements represent historical financial records. Uploading statements for new months (or re-uploading) must **never delete** existing data. Use the deduplication key:
> `${date}|${description.trim().toLowerCase()}|${amount.toFixed(2)}`

> [!NOTE]
> **Port Configuration**:
> - Frontend: `http://localhost:3000` (configured in `vite.config.ts`)
> - Backend: `http://localhost:5000` (configured in `backend/.env`)
> - Python Parser: `http://localhost:8001/parse` (configured via `PARSER_URL`)

> [!TIP]
> **Month-over-Month (MoM) Analytics**:
> - Months are bucketed into `YYYY-MM` keys and sorted chronologically.
> - The dashboard calculates expense variance, income variance, and category-level shifts between the selected month (or latest month) and its immediate chronological predecessor.

---

## 6. Common Development Commands

### Frontend
```bash
# Type check and build
npm --prefix frontend run build

# Start dev server
npm --prefix frontend run dev
```

### Backend
```bash
# Check syntax
node --check backend/server.js

# Start backend dev server
npm --prefix backend start
```

### Parser Microservice
```bash
# Activate virtualenv and run FastAPI microservice
uvicorn app:app --host 0.0.0.0 --port 8001 --reload
```

---

## 7. Standard API Contracts

### `POST /api/upload-statement`
- **Body**: `FormData` containing `file` (PDF/CSV/Excel) and optional `password` (string).
- **Behavior**: Parses transactions, deduplicates against existing records, inserts new entries, and returns confirmation.

### `GET /api/dashboard`
- **Response**:
```json
{
  "code": 200,
  "totalIncome": 85000.00,
  "totalExpense": 42350.50,
  "categoryData": [{ "name": "Food & Dining", "value": 12500.00 }],
  "monthlyData": [
    {
      "monthKey": "2023-10",
      "name": "Oct 2023",
      "income": 40000.00,
      "expense": 22000.00,
      "balance": 18000.00,
      "categoryData": [...]
    }
  ],
  "comparison": {
    "hasComparison": true,
    "currentMonth": "Nov 2023",
    "previousMonth": "Oct 2023",
    "expenseChange": -1650.00,
    "expenseChangePct": -7.5,
    "incomeChange": 5000.00,
    "incomeChangePct": 12.5,
    "categoryComparison": [
      {
        "category": "Food & Dining",
        "current": 12500.00,
        "previous": 10000.00,
        "change": 2500.00,
        "changePct": 25.0,
        "increased": true
      }
    ]
  }
}
```

### `GET /api/transactions?month=YYYY-MM`
- **Query params**: Optional `month` filter (e.g. `?month=2023-10`).
- **Response**: Array of transaction objects sorted by date descending.

### `DELETE /api/transactions`
- **Behavior**: Clears all stored transactions for the authenticated user (explicit user reset).

---

## 8. Model Context Protocol (MCP) Integration

The workspace includes Model Context Protocol (MCP) server configurations in [`mcp.json`](file:///C:/Expense_Tracker_AI/mcp.json) to empower AI agents with live runtime interaction capabilities.

### Configured MCP Servers (`mcp.json`)
```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": [
        "@playwright/mcp@latest"
      ]
    }
  }
}
```

### Agent MCP Usage Guidelines

#### 1. Playwright MCP Server (`@playwright/mcp@latest`)
- **Primary Consumers**: `Tester Agent` and `Frontend Agent`.
- **Core Capabilities**:
  - **Automated Browser Driving**: Navigate to `http://localhost:3000`, click buttons, fill login/registration forms, and test modals.
  - **Statement Upload Automation**: Test drag-and-drop file ingestion and verify password prompt modals for locked PDFs.
  - **Visual Verification**: Take UI snapshots and inspect DOM elements to ensure the Obsidian glassmorphism theme and Recharts graphs render without layout shifts.
  - **Console & Network Telemetry**: Capture runtime JavaScript errors, failed API calls, and HTTP 401/500 responses directly from the browser instance.
  - **Period Switching Verification**: Programmatically switch between *"All Time"* and individual month tabs to verify dynamic MoM metric updates.

---

## 9. Reusable Skills

On-demand instruction packs live under [`.opencode/skills/`](file:///C:/Expense_Tracker_AI/.opencode/skills/) and are auto-discovered by OpenCode. Load one by ID (e.g. `@frontend-design`) or let the agent select it. See [`skills.md`](file:///C:/Expense_Tracker_AI/.opencode/skills.md) for the full index.

| Skill ID | Scope | Load when |
|----------|-------|-----------|
| `frontend-design` | `frontend/` | Building or reshaping UI; avoiding templated/AI-generated design defaults |
| `backend-api` | `backend/` | Adding/changing endpoints, controllers, validation, ingestion, MoM aggregation |
| `database` | `backend/config/`, `backend/models/` | Schemas, aggregation, indexes, multi-tenant isolation, BSON conventions |
| `testing` | Full stack | Smoke checks, E2E scenarios, Playwright MCP verification, defect reports |

Skills are complementary to the agent personas in `.opencode/agents/`: personas define *who* does the work, skills define *how* to do a specific class of task.

