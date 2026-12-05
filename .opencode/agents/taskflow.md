# Cross-Agent Task Flow & Orchestration Guide

This document defines how the specialized agents in `.opencode/agents/` collaborate to implement features, fix defects, and verify changes across **ExpenseTracker AI**.

---

## 1. Multi-Agent Roster

| Agent File | Role | Primary Domain | Core Command |
|------------|------|----------------|--------------|
| [`frontend.md`](file:///C:/Expense_Tracker_AI/.opencode/agents/frontend.md) | Frontend Engineer | `frontend/src/` (React 19, Recharts, Tailwind, TS) | `npm --prefix frontend run build` |
| [`backend.md`](file:///C:/Expense_Tracker_AI/.opencode/agents/backend.md) | Backend API Engineer | `backend/` (Express 5, Routes, Controllers, Zod) | `node --check backend/server.js` |
| [`database.md`](file:///C:/Expense_Tracker_AI/.opencode/agents/database.md) | Database Engineer | `backend/models/`, MongoDB collections | Schema validation & Index checks |
| [`tester.md`](file:///C:/Expense_Tracker_AI/.opencode/agents/tester.md) | QA / Verification | Full-Stack E2E testing & Regression suite | Smoke tests + 8 E2E test cases |

---

## 2. Standard Feature & Task Flow Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Coordinator
    participant FE as Frontend Agent
    participant BE as Backend Agent
    participant DB as Database Agent
    participant QA as Tester Agent

    User->>FE: Request UI Feature (e.g. Month-over-Month Comparison)
    FE->>BE: Request Endpoint Contract (e.g. GET /api/dashboard with comparison)
    BE->>DB: Verify Persistence & Aggregation (Deduplication + Chronological sorting)
    DB-->>BE: Confirm Schema & Indexes
    BE-->>FE: Provide Response Contract & JSON Structure
    FE->>FE: Implement UI & Run Build Check (`npm run build`)
    FE->>QA: Hand off to QA for Verification
    QA->>QA: Execute Smoke Checks & E2E Test Suite
    alt All Tests Pass
        QA-->>User: Issue QA Sign-Off & Verification Report
    else Defect Found
        QA-->>FE: Return Defect Report with logs and repro steps
    end
```

---

## 3. Universal Guardrails for All Agents

1. **Permanent Historical Storage**: Bank statements represent permanent financial records. Never call `deleteMany({ user })` on upload. Always deduplicate incoming records.
2. **Strict TypeScript Compliance**: Always execute `npm --prefix frontend run build` before completing UI changes.
3. **Data Scoping**: Every backend database query must be strictly scoped to `req.user._id`.
4. **Port Consistency**: Frontend runs on `3000`, Backend on `5000`, Parser on `8001`.
