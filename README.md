# Expense Analyzer

A full-stack expense tracker that imports bank statements (PDF, CSV, Excel),
categorizes transactions with rules plus an optional AI fallback, and shows a
per-user dashboard with category, monthly, and daily analytics.

## Architecture

```
frontend (React + Vite, :3000)     mobile (Expo, Play Store target)
        │  /api proxy / VITE_API_URL         │  Bearer JWT + X-Client: mobile
        └──────────────────┬────────────────┘
                           ▼
backend (Node/Express, :8000)  ── per-user data in MongoDB
        │  internal HTTP, loopback + optional shared secret
        ▼
bank_parser (FastAPI, :8001)  ── PDF/CSV/Excel extraction, rules, optional LLM
```

Mobile app lives in [`mobile/`](./mobile/). See [`mobile/README.md`](./mobile/README.md) for Expo setup and Play Store / EAS notes.

- The browser never talks to the parser directly.
- Uploads **merge** into the user's permanent ledger with deduplication. If
  parsing fails, existing history is left untouched.
- Category corrections are stored per user in MongoDB and sent to the parser as
  that user's cache, so one account's corrections never leak into another's.

## Features

- PDF, CSV, XLS, and XLSX statement uploads with a 15 MB limit.
- Bank parsers for **HDFC, ICICI, SBI, Indian Bank, Axis, and Kotak**.
- Password-protected PDF support (the password is used for parsing only and is
  never stored).
- Rule-based categorization with an optional, time-bounded AI fallback.
- Inline category editing with per-user learning.
- Dashboard totals, category breakdown, monthly overview, and daily drill-down.
- httpOnly cookie authentication; no JWT is exposed to page JavaScript.
- Upload replacement, validation, rate limiting, CSRF header protection, and
  per-user database indexes.
- Automated bank-fixture accuracy scoring (`python -m accuracy` in `bank_parser/`).

## Prerequisites

- Node.js 18+ (Node 20+ recommended)
- Python 3.9+
- MongoDB (standalone is supported; transactions are used when the deployment
  is a replica set)
- Optional: API keys for OpenAI, Groq, Gemini, or DeepSeek

## Setup

### 1. MongoDB

Start MongoDB locally or use a hosted cluster. The default URI is:

```
mongodb://127.0.0.1:27017/expense_analyzer
```

### 2. Backend

```bash
cd backend
cp .env.example .env
# Set MONGODB_URI and a long random JWT_SECRET.
npm install
npm start          # nodemon, http://127.0.0.1:8000
```

Generate a secret with:

```bash
openssl rand -hex 32
```

### 3. Parser service

```bash
python3 -m pip install -r bank_parser/requirements.txt
python3 bank_parser/app.py     # http://127.0.0.1:8001
```

The parser reads `backend/.env`, so the same AI keys and `PARSER_API_KEY` are
available to both services. It binds to loopback by default.

### 4. Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:3000
```

In development Vite proxies `/api` to `http://127.0.0.1:8000`, so no frontend
environment variable is required. To point at a different API, copy
`frontend/.env.example` to `frontend/.env` and set `VITE_API_URL`.

## Environment Variables

### Backend / parser (`backend/.env`)

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | Backend port | `8000` |
| `HOST` | Backend bind address | `127.0.0.1` |
| `NODE_ENV` | `production` enables secure cookies and hides internal errors | `development` |
| `TRUST_PROXY` | Trusted proxy hops when behind nginx/Caddy/PaaS | unset |
| `MONGODB_URI` | MongoDB connection string | local URI |
| `JWT_SECRET` | Required signing secret; the server refuses to start without it | none |
| `JWT_EXPIRES_IN` | Token lifetime | `30d` |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:3000,http://127.0.0.1:3000` |
| `PARSER_URL` | Internal parser endpoint | `http://127.0.0.1:8001/parse` |
| `PARSER_API_KEY` | Optional shared secret for backend → parser calls | unset |
| `PARSER_HOST` / `PARSER_PORT` | Parser bind address/port | `127.0.0.1` / `8001` |
| `PARSER_RELOAD` | Parser auto-reload (`false` in production) | `true` |
| `ENABLE_AI_INSIGHTS` | Set `false` to skip LLM insight generation | `true` |
| `AI_INSIGHTS_TIMEOUT_SECONDS` | Per-provider insight timeout | `8` |
| `AI_INSIGHTS_MAX_TOTAL_SECONDS` | Total insight budget | `15` |
| `AI_REQUEST_TIMEOUT_SECONDS` | Categorizer provider timeout | `10` |
| `OPENAI_API_KEY`, `GROQ_API_KEY`, `GEMINI_API_KEY`, `DEEPSEEK_API_KEY` | Optional AI providers | unset |

### Frontend (`frontend/.env`)

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_API_URL` | Public API base URL, including `/api` | `/api` (Vite proxy) |

## API

All protected routes accept the `jwt` httpOnly cookie. Browser state-changing
requests must also send `X-Requested-With: XMLHttpRequest`; the frontend API
client does this automatically.

| Method | Route | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create an account and set the auth cookie |
| `POST` | `/api/auth/login` | Sign in and set the auth cookie |
| `POST` | `/api/auth/logout` | Clear the auth cookie |
| `GET` | `/api/auth/me` | Current user |
| `POST` | `/api/upload-statement` | Parse and atomically replace the user's ledger |
| `GET` | `/api/transactions` | User's transactions, newest first |
| `GET` | `/api/dashboard` | Totals, categories, monthly and daily series |
| `PUT` | `/api/transaction/:id/category` | Update a category and learn the correction |
| `GET` | `/api/health` | Backend + MongoDB health |
| `GET` | `/health` (parser) | Parser health |

Example:

```bash
curl -c cookies.txt -H 'Content-Type: application/json' \
  -H 'X-Requested-With: XMLHttpRequest' \
  -d '{"name":"Ada","email":"ada@example.com","password":"secret123"}' \
  http://127.0.0.1:8000/api/auth/register
```

## Tests

```bash
# Backend unit tests (Node test runner)
cd backend && npm test

# Parser unit tests + bank fixture accuracy (must stay at 100%)
cd bank_parser
python -m unittest discover -s tests -v
python -m accuracy

# Frontend lint and production build
cd frontend && npm run lint && npm run build
```

Anonymized fixtures live in `bank_parser/fixtures/`. Never commit real bank PDFs
(see `bank_parser/test_files/` — gitignored except `.gitkeep`).

## Production Notes

- Run the backend with `NODE_ENV=production`, `HOST=0.0.0.0` (or keep loopback
  behind a reverse proxy), and a strong `JWT_SECRET`.
- Terminate TLS at the reverse proxy. Production cookies use
  `SameSite=None; Secure`, so HTTPS is required for cross-site deployments.
- Set `CORS_ORIGINS` to the exact public frontend origin(s) and `TRUST_PROXY` to
  the number of proxy hops.
- Set the same `PARSER_API_KEY` in the backend and parser environment, and run
  the parser with `PARSER_RELOAD=false`. Keep the parser port off the public
  internet.
- Set `ENABLE_AI_INSIGHTS=false` if you want uploads to avoid LLM latency
  entirely; rule-based insights are always generated.
- Uploaded files are deleted after each request. Runtime caches and uploads are
  git-ignored.

## Project Structure

```
backend/
  config/            MongoDB connection and indexes
  constants/         Canonical category list
  controllers/       auth, upload, dashboard/ledger, category updates
  middleware/        auth, validation, CSRF, rate limiting
  models/            users, transactions, per-user category corrections
  utils/             atomic ledger replacement
  validators/        Zod request schemas
  tests/             Node unit tests
bank_parser/
  parsers/           bank-specific PDF parsers + shared sign inference
  categorizer.py     rules, cache handling, AI fallback
  insights.py        summary + optional LLM insights
  app.py             FastAPI endpoint
  tests/             Python unit tests
frontend/
  src/api.js         single API client (cookies, CSRF header, errors)
  src/context/       auth provider + context
  src/pages/         dashboard and transaction ledger
  src/components/    upload modal, layout, charts
```

## Known Limitations

- The parser's AI features require provider credits; without them, uploads still
  work with rule-based categorization and rule-based insights.
- MongoDB transactions require a replica set. Standalone deployments use a safe
  insert-then-delete fallback.
- Legacy transactions created before per-user accounts have no `user` field and
  are not visible to any account.
