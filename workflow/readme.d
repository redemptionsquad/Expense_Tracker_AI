# Project Workflow and Core Logic Overview

## High‑Level Workflow
1. **User Interaction (Frontend)**
   - The React/Vite UI presents a dashboard and an upload form.
   - User selects a bank statement CSV (or PDF) and clicks **Upload**.
2. **File Upload (Backend API)**
   - `frontend` makes a `POST /api/upload-statement` request to the Node.js backend (`backend/routes/api.js`).
   - The route uses **Multer** (`upload.single('file')`) to store the file under `backend/uploads/`.
   - Controller `uploadController.uploadStatement` forwards the file to the Python micro‑service.
3. **Parsing & Categorisation (Python Micro‑service)**
   - The backend calls the FastAPI service (`bank_parser/app.py`) via HTTP (`fetch`/`axios`).
   - Core parsing logic lives in:
     - `bank_parser/parsers/` – format‑specific parsers.
     - `bank_parser/categorizer.py` – categorises transactions.
     - `bank_parser/detector.py` – detects anomalies.
   - Processed data is returned as JSON.
4. **Data Persistence (Backend)**
   - The backend stores the parsed transactions in MongoDB using Mongoose models (`backend/models/`).
   - Relevant models include `Transaction`, `User`, `Category` (check `backend/models` directory).
5. **Dashboard & Insights (Backend → Frontend)**
   - Frontend requests:
     - `GET /api/transactions` → `getController.getTransactions`.
     - `GET /api/dashboard` → `getController.getDashboardData`.
   - Controllers aggregate data, optionally calling helper functions in `bank_parser/insights.py` for spending insights.
6. **User Management**
   - Auth routes (`/auth/*`) use `authController` and JWT middleware (`middleware/authMiddleware.js`).
   - Validation is performed by `middleware/validate.js` with schemas from `validators/schemas.js`.

## Core Logic Locations
| Concern | File / Directory | Description |
|---------|------------------|-------------|
| **Server entry point** | `backend/server.js` | Sets up Express, CORS, connects to MongoDB, mounts `/api` router. |
| **API routing** | `backend/routes/api.js` | Defines all REST endpoints (auth, upload, transactions, dashboard, category update). |
| **Upload handling** | `backend/controllers/uploadController.js` (create if missing) – referenced in route; forwards file to Python service. |
| **Transaction retrieval** | `backend/controllers/getController.js` | Implements `getTransactions` and `getDashboardData`. |
| **Category update** | `backend/controllers/updateController.js` | Handles PUT `/transaction/:id/category`. |
| **Auth logic** | `backend/controllers/authController.js` | Register, login, logout, get current user. |
| **Auth middleware** | `backend/middleware/authMiddleware.js` | Verifies JWT, attaches user to request. |
| **Validation middleware** | `backend/middleware/validate.js` | Uses `ajv` schemas to validate request bodies. |
| **Mongoose models** | `backend/models/` | Schemas for `User`, `Transaction`, `Category`. |
| **Python FastAPI entry** | `bank_parser/app.py` | Exposes `/parse` endpoint used by backend. |
| **Parsing utilities** | `bank_parser/parsers/` | Individual parser implementations for CSV, PDF, etc. |
| **Categorisation** | `bank_parser/categorizer.py` | Logic to assign categories to transactions. |
| **Insights generation** | `bank_parser/insights.py` | Calculates spending trends, alerts. |
| **Frontend entry** | `frontend/src/main.js` (or `index.html`) | Boots Vite app, sets up routing. |
| **Frontend UI components** | `frontend/src/components/` | Upload form, dashboard charts, transaction list. |

## Typical Request Flow Example
```
User → Frontend (upload form) → POST /api/upload-statement
    → Backend route (api.js) → multer stores file
    → uploadController.uploadStatement
        → fetch('http://localhost:8000/parse', file)
            → FastAPI (app.py) → categorizer & parsers
            ← returns JSON of transactions
        → Store in MongoDB (Transaction model)
    ← Response 200 OK
Frontend → GET /api/dashboard → getDashboardData → aggregates & returns insights
```

---
*Documentation generated for developers to understand system architecture and core logic locations.*
