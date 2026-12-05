---
name: Database
description: Guidance for the ExpenseTracker AI MongoDB data layer. Use when changing schemas, writing aggregation pipelines, adding indexes, enforcing multi-tenant isolation, or validating deduplication and date/sign conventions in backend/config/db.js and backend/models/. Covers the native driver, BSON types, and index strategy.
license: Project-internal guidance for ExpenseTracker AI
---

# Database

Apply this skill for anything touching the data layer: `backend/config/db.js`, `backend/models/Transaction.js`, `backend/models/User.js`, and the `transactions` / `users` collections. Favor correctness and data preservation over clever queries.

## Stack and conventions

- **Engine**: MongoDB (local or Atlas cluster).
- **Driver**: Official MongoDB Node.js **native** driver v7 (`mongodb`). Never Mongoose.
- **Isolation**: strict logical tenancy scoped by `{ user: new ObjectId(req.user._id) }`.
- **Sign convention**:
  - `amount > 0` → income / inflow / credit (stored positive)
  - `amount < 0` → expense / outflow / debit (stored negative)
- **Dates**: stored as native BSON `ISODate`. Never store dates as raw strings.

## Document shapes

### `transactions`
| Field | Type | Notes |
|-------|------|-------|
| `user` | ObjectId | FK to `users._id` |
| `date` | Date | BSON ISODate |
| `description` | string | trimmed on write |
| `amount` | number | currency, 2-decimal precision |
| `category` | string | one of the canonical categories |
| `confidence` | number | 0–100 |
| `needsReview` | boolean | true when confidence is low |
| `categorizationSource` | string | `'ai' \| 'rule' \| 'user_correction' \| 'cache'` |
| `createdAt` | Date | |
| `updatedAt` | Date | |

### `users`
| Field | Type | Notes |
|-------|------|-------|
| `_id` | ObjectId | |
| `name` | string | |
| `email` | string | unique |
| `password` | string | bcrypt hash, never plaintext |

## Index strategy

Create/maintain these indexes for fast ledger retrieval, month filtering, and category breakdowns:

```js
db.transactions.createIndex({ user: 1, date: -1 });   // ledger + month filtering
db.transactions.createIndex({ user: 1, category: 1 }); // category breakdowns
db.users.createIndex({ email: 1 }, { unique: true });  // auth uniqueness
```

Add indexes when a new query pattern becomes hot; avoid speculative indexes that only add write cost.

## Aggregation guidance

- Bucket by month with `$dateToString: { format: "%Y-%m", date: "$date" }` or equivalent JS grouping, then sort chronologically.
- Use `$match` on `{ user }` **first** in every pipeline so indexes are used.
- Project only needed fields (`$project`) to keep payloads small.
- Guard percentage math against divide-by-zero (`previous === 0`) and return `0`, never `Infinity`/`NaN`.
- Normalize floating point when comparing amounts (`.toFixed(2)`) to avoid dedup misses.

## Deduplication rule

Never duplicate records on upload. Compare against the compound key:

```
${date(YYYY-MM-DD)}|${description.trim().toLowerCase()}|${amount.toFixed(2)}
```

Historical months must be permanently retained across uploads. `DELETE /api/transactions` is the only explicit reset path.

## Data isolation checklist

- [ ] Every read/update/delete includes `{ user: new ObjectId(userId) }`
- [ ] No query can return or mutate another user's data
- [ ] Aggregations `$match` on `user` before grouping
- [ ] Amounts stored with correct sign; dates as BSON `ISODate`
- [ ] Dedup key applied and float-normalized
- [ ] New hot query paths have a supporting index

## Handoff

- **To Backend**: supply optimized query patterns, projections, and index recommendations.
- **To Tester**: provide verification queries proving multi-month records persist without loss or duplication.
