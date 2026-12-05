# Frontend Design System & UI Improvements — ExpenseTracker AI

This document documents the design system, typographic scale, color tokens, and component improvements implemented under the **"The Ledger"** design language for ExpenseTracker AI.

---

## 1. Design Direction: "The Ledger"

### Philosophy & Visual Identity
Instead of another generic dark-mode SaaS dashboard with neon glowing borders, **ExpenseTracker AI** employs a **print-inspired, physical ledger aesthetic**:
- **Tone**: Grounded, authoritative, tactile, and mathematically precise.
- **Palette**: Cool, high-grade linen paper canvas (`#DFE1D7`), dark cheque ink (`#18251F`), deep bank-stamp blue (`#203FB8`), natural credit green (`#1C6B4A`), and debit oxblood (`#B23A2C`).
- **Typography**:
  - **Headings & Display**: *Bricolage Grotesque* (punchy, editorial letterforms with optical sizing).
  - **Body Content**: *Inter* (clear, legible, neutral sans-serif).
  - **Financial Metrics & Ledger Lines**: *IBM Plex Mono* (monospace with tabular numeric alignment so figures always align vertically).

---

## 2. Design Token System

### Core Palette

| Token | Variable | Value | Purpose |
|-------|----------|-------|---------|
| **Paper Canvas** | `--paper` | `#DFE1D7` | Background canvas with subtle 32px ledger ruling |
| **Paper Raised** | `--paper-raised` | `#FBFBF6` | Elevated cards, sidebars, modal sheets |
| **Paper Sunken** | `--paper-sunken` | `#ECEEE4` | Inputs, secondary button backgrounds, table headers |
| **Cheque Ink** | `--ink` | `#18251F` | Primary text and dark passbook accents |
| **Soft Ink** | `--ink-soft` | `#4B5A53` | Secondary descriptions and metadata |
| **Faint Ink** | `--ink-faint` | `#77857D` | Structural icons, placeholder text, hints |
| **Rule Line** | `--rule` | `#D0D3C4` | Clean hairline dividers and borders |
| **Strong Rule** | `--rule-strong` | `#AEB2A1` | Card boundaries and focused dividers |
| **Stamp Blue** | `--stamp` | `#203FB8` | Bank stamp branding, active links, period tabs |
| **Credit Green** | `--credit` | `#1C6B4A` | Deposits, salary, savings, surplus indicators |
| **Debit Red** | `--debit` | `#B23A2C` | Outflows, charges, expenses, deficit indicators |
| **Warning Gold**| `--warn` | `#8F600E` | Alerts, reviews, category changes |

---

## 3. Component Enhancements

### 1. Statement Overview (`Dashboard.tsx`)
- **Period Strip**: Quick-toggle buttons between *All Time* and individual monthly statements (`Oct 2023`, `Nov 2023`) with tabular count badge.
- **KPI Metrics**: Total Net Surplus, Inflow, and Outflow displayed in large tabular monospace numerals with percentage deltas.
- **Month-over-Month Comparison Card**:
  - Highlights Spending shift, Income delta, and Net Surplus change side-by-side.
  - Category spending shifts breakdown comparing predecessor vs current month amounts.
- **Recharts Integration**:
  - Inflow vs Outflow side-by-side Bar Chart styled with flat bank inks.
  - Category Pie Chart with custom tooltip displaying formatted Rupee amounts.

### 2. Transaction Ledger (`Transactions.tsx`)
- **Narrow the Ledger Controls**:
  - Unified search for description, merchant, or amount.
  - Month dropdown filter.
  - Canonical category filter.
  - Engine filter (AI Engine vs Rule Engine).
  - Needs Review toggle badge.
- **Table Design**:
  - Clear column separation: Date, Description, Inflow/Outflow, Category dropdown selector, Engine badge, Confidence pill.
  - Inline category changes immediately update with `user_correction` status and 100% confidence.
  - **Reset Data Modal**: Secure dialog with confirm/cancel to purge ledger when starting fresh.

### 3. Passbook Authentication Surfaces (`Login.tsx`, `Register.tsx`)
- **Two-Column Split**:
  - Left panel styled as a dark navy/ink bank passbook specimen displaying simulated statement line items.
  - Right panel holds the high-contrast form with clear focus rings and error states.

### 4. Statement Ingestion Sheet (`UploadModal.tsx`)
- Supports drag-and-drop for CSV, XLS, XLSX, and PDF.
- Conditional password unlock field for password-protected bank PDFs (handling 401 challenge seamlessly).

---

## 4. Verification & Quality Gate
- **Type Checking**: Clean run of `tsc -b`.
- **Vite Build**: Clean compilation generating optimized assets (`dist/`).
- **Performance**: Zero runtime CSS-in-JS overhead; all utilities precompiled via Tailwind CSS.

