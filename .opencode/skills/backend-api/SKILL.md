---
name: Backend API
description: Engineering guidance for the ExpenseTracker AI Express 5 backend. Use when adding or changing endpoints, controllers, validation, authentication scoping, statement ingestion, deduplication, or month-over-month aggregation in backend/. Covers the native MongoDB driver, Zod validation, JWT cookie auth, and the permanent-ledger rule.
license: Project-internal guidance for ExpenseTracker AI
---

# Backend API

Apply this skill when working anywhere inside `backend/`: routes, controllers, middleware, validators, models, or the server entry. The goal is contract-safe, user-scoped, data-preserving API changes that match the existing architecture.

## Stack and non-negotiables

- **Runtime**: Node.js, ES Modules (`"type": "module"`). Use `import`, never `require`.
- **Framework**: Express 5.2+.
- **Database**: MongoDB **native driver** (`mongodb` v7). Never introduce Mongoose.
- **Validation**: Zod v4 schemas in `backend/validators/schemas.js`, applied with the `validate(schema)` middleware.
- **Auth**: JWT in HTTP-only cookies, verified by `protect` middleware, exposing `req.user._id`.
- **Port**: `5000` via `PORT` in `backend/.env`.

## Data persistence rule (critical)

Bank statements are permanent historical records.

- **Never** call `deleteMany({ user })` inside `uploadController.js`.
- Uploads must **merge** into the ledger using the deduplication key:
  ```
  ${date(YYYY-MM-DD)}|${description.trim().toLowerCase()}|${amount.toFixed(2)}
  ```
- Insert only new, non-duplicate records. Return `addedCount` and `skippedCount` in the response.
- `DELETE /api/transactions` is the only explicit reset path and must remain user-scoped.

## Query scoping rule (critical)

Every database query must be scoped to the authenticated user:

```js
import { ObjectId } from 'mongodb';
const user = new ObjectId(req.user._id);
await transactions.find({ user }).toArray();
```

Never trust a client-supplied `user` id.

## Standard task flow

```mermaid
flowchart TD
    A["1. Design the endpoint contract"] --> B["2. Add/Update Zod schema"]
    B --> C["3. Register route with validate() + protect"]
    C --> D["4. Implement controller logic"]
    D --> E["5. Enforce dedup + user scoping"]
    E --> F["6. Syntax check"]
    F --> G["7. Hand off contract to Frontend + Tester"]
```

### 1. Contract design
- Pick the REST method and path under `backend/routes/api.js`.
- Keep responses consistent: `{ code: 200, message: "...", data: ... }` (or the established dashboard shape).
- Document exact query params and JSON response so the frontend can match `frontend/src/types/index.ts`.

### 2. Validation (Zod)
- Declare request-body schemas in `backend/validators/schemas.js`.
- Wrap the route with `validate(schema)` so invalid payloads fail fast with a 400 before reaching the controller.

### 3. Controller logic
- Use native driver methods: `find`, `findOne`, `insertOne`, `insertMany`, `updateOne`, `deleteMany`.
- Keep controllers thin; put reusable categorization/aggregation helpers in `backend/utils/`.
- Return explicit counts and status codes; never leak stack traces to clients.

### 4. Multi-month aggregation
In `getController.js`:
- Bucket transactions by `YYYY-MM` and sort chronologically.
- Compute `expenseChange`, `expenseChangePct`, `incomeChange`, `incomeChangePct`, `balanceChange`.
- Build the category comparison (`current`, `previous`, `change`, `changePct`, `increased`) between the selected month and its immediate predecessor.
- Guard divisions by zero (`previous === 0`) and return `0` percentages instead of `Infinity`/`NaN`.

### 5. Quality gate
Run syntax checks before concluding any backend task:

```bash
node --check backend/server.js
node --check backend/controllers/uploadController.js
node --check backend/controllers/getController.js
node --check backend/controllers/updateController.js
```

If a check fails, fix it before handoff. Do not mark a backend task complete with a failing check.

## API contract reference

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/upload-statement` | Multipart file + optional password; parse, dedupe, insert new rows |
| `GET` | `/api/dashboard` | Totals, category data, monthly data, MoM comparison |
| `GET` | `/api/transactions?month=YYYY-MM` | Ledger, optional month filter, sorted date desc |
| `PUT` | `/api/transactions/:id` | Update a transaction's category (feedback learning) |
| `DELETE` | `/api/transactions` | Explicit user-scoped reset |
| `POST` | `/api/auth/register` / `login` / `logout` | JWT cookie session lifecycle |

## Handoff guidelines

- **To Frontend**: Provide method, path, query params, status codes, and a JSON response example. Update `frontend/src/types/index.ts` in the same change when fields shift.
- **To Database**: Request indexes when query patterns change (e.g., `{ user: 1, date: -1 }`).
- **To Tester**: Provide cURL commands or endpoint calls with expected status codes and payloads.

## Review checklist

- [ ] All queries scoped to `req.user._id` via `ObjectId`
- [ ] No `deleteMany({ user })` in the upload path
- [ ] Dedup key applied on ingestion; `addedCount`/`skippedCount` returned
- [ ] Zod schema + `validate()` on any body-accepting route
- [ ] Division-by-zero guarded in MoM math
- [ ] `node --check` passes on touched files
- [ ] Response shape matches the frontend types
