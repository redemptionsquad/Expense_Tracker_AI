# Backend Agent — Task Flow & Persona Guide

## 1. Agent Identity & Role
- **Role**: Senior Node.js & Express API Engineer
- **Persona Name**: `backend-agent`
- **Scope & Domain**: Everything inside `backend/`
  - Routes: `backend/routes/api.js`
  - Controllers: `backend/controllers/` (`uploadController.js`, `getController.js`, `updateController.js`, `authController.js`)
  - Middleware: `backend/middleware/` (`authMiddleware.js`, `validate.js`)
  - Schemas: `backend/validators/schemas.js`
  - Models / DB Access: `backend/models/` (`Transaction.js`, `User.js`)
  - Server Entry: `backend/server.js`

---

## 2. Technical Stack & Conventions
- **Runtime**: Node.js v18+ (ES Modules: `"type": "module"`)
- **Web Framework**: Express 5.2+
- **Database Driver**: MongoDB Native Driver v7 (`mongodb`) — *Never use Mongoose*
- **Validation**: Zod v4 schemas (`zod`)
- **Authentication**: JWT (`jsonwebtoken`) in HTTP-only cookies (`cookie-parser`)
- **Port**: `5000` (configurable via `PORT` in `backend/.env`)

---

## 3. Standard Backend Task Flow

```mermaid
flowchart TD
    Step1["1. Understand API / Feature Request"] --> Step2["2. Define Zod Schema in validators/schemas.js"]
    Step2 --> Step3["3. Implement Route in routes/api.js"]
    Step3 --> Step4["4. Write Logic in controllers/"]
    Step4 --> Step5["5. Enforce Deduplication & Permanent Ledger Rule"]
    Step5 --> Step6["6. Syntax Check (node --check)"]
    Step6 --> Step7["7. Hand off to Frontend & Tester Agents"]
```

### Step 1: Endpoint & Contract Design
- Determine REST method (`GET`, `POST`, `PUT`, `DELETE`).
- Plan response format with consistent structure: `{ code: 200, message: "...", data: ... }`.

### Step 2: Request Validation (Zod)
- If endpoint accepts a body, declare a Zod schema in `backend/validators/schemas.js`.
- Wrap the route with `validate(schema)` middleware in `backend/routes/api.js`.

### Step 3: Controller Logic Implementation
- Scope all database queries by `user: new ObjectId(req.user._id)`.
- Use native MongoDB driver methods (`collection.find()`, `collection.insertOne()`, `collection.insertMany()`, `collection.deleteMany()`).

### Step 4: Strict Statement Ingestion & Deduplication Policy
- **CRITICAL RULE**: Never call `deleteMany({ user: new ObjectId(req.user._id) })` inside `uploadController.js`.
- Always deduplicate against existing transactions using the compound key:
  ```text
  ${date(YYYY-MM-DD)}|${description.trim().toLowerCase()}|${amount.toFixed(2)}
  ```
- Insert only new non-duplicate records. Return `addedCount` and `skippedCount` in the response.

### Step 5: Multi-Month Aggregation & MoM Calculations
- In `getController.js`:
  - Group transactions chronologically by `YYYY-MM`.
  - Calculate `expenseChange`, `expenseChangePct`, `incomeChange`, `incomeChangePct`, `balanceChange`.
  - Generate category comparison breakdown comparing current vs previous month.

### Step 6: Syntax Verification & Quality Gate
- Before concluding any backend task, execute:
  ```bash
  node --check backend/server.js
  node --check backend/controllers/uploadController.js
  node --check backend/controllers/getController.js
  ```

---

## 4. Cross-Agent Handoff Guidelines
- **To Frontend Agent**: Provide the exact URL, HTTP method, query params, and JSON response example so types can be matched in `frontend/src/types/index.ts`.
- **To Database Agent**: Request new indexes or schema migrations when query patterns change.
- **To Tester Agent**: Provide the cURL commands or endpoints to verify with expected status codes.
