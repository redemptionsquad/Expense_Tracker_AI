# Database Architecture & Task Flow — ExpenseTracker AI

This document details the MongoDB data models, collection schemas, indexing strategies, deduplication algorithms, and maintenance procedures for **ExpenseTracker AI**.

---

## 1. Database Architecture & Driver Overview

- **Database Engine**: MongoDB (Local instance or MongoDB Atlas Cluster)
- **Client Driver**: Official MongoDB Node.js Native Driver v7 (`mongodb`)
- **Design Pattern**: Helper wrapper models (`Transaction.js`, `User.js`) exporting collection accessors via `getDb().collection(...)`.
- **Tenancy Model**: Logical user isolation scoped by `user: new ObjectId(req.user._id)`.

### Connection Configuration (`backend/config/db.js`)
```javascript
import { MongoClient } from 'mongodb';

const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
```

---

## 2. Collection Schemas & Data Models

### 1. `users` Collection
Stores registered user identities and encrypted credentials.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `_id` | `ObjectId` | Yes | MongoDB primary key |
| `name` | `string` | Yes | User display name |
| `email` | `string` | Yes | User email (normalized lowercase, unique) |
| `password` | `string` | Yes | Bcrypt password hash (10 salt rounds) |
| `createdAt` | `Date` | Yes | Account creation timestamp |

#### Example Document
```json
{
  "_id": { "$oid": "6541f23b1234567890abcdef" },
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "$2a$10$e7q8m...<bcrypt_hash>",
  "createdAt": { "$date": "2023-11-01T10:00:00.000Z" }
}
```

---

### 2. `transactions` Collection
Stores parsed, categorized, and verified bank statement transaction entries.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `_id` | `ObjectId` | Yes | Transaction record primary key |
| `user` | `ObjectId` | Yes | Foreign key reference to `users._id` |
| `date` | `Date` | Yes | Transaction execution date |
| `description` | `string` | Yes | Raw or sanitized statement line item description |
| `amount` | `number` | Yes | Value in INR (Positive = Credit/Income, Negative = Debit/Expense) |
| `category` | `string` | Yes | Tagged category (e.g. `Food & Dining`, `Fuel`, `Shopping`) |
| `confidence` | `number` | Yes | Categorization confidence score (0 to 100) |
| `needsReview` | `boolean`| Yes | Flag marking transactions that require user verification |
| `categorizationSource` | `string` | Yes | Source (`ai`, `rule`, `user_correction`, `cache`) |
| `createdAt` | `Date` | Yes | Record creation timestamp |
| `updatedAt` | `Date` | Yes | Last category correction or update timestamp |

#### Example Document
```json
{
  "_id": { "$oid": "6542a12c9876543210fedcba" },
  "user": { "$oid": "6541f23b1234567890abcdef" },
  "date": { "$date": "2023-10-02T00:00:00.000Z" },
  "description": "SWIGGY FOOD DELIVERY BANGALORE",
  "amount": -450.50,
  "category": "Food & Dining",
  "confidence": 95,
  "needsReview": false,
  "categorizationSource": "rule",
  "createdAt": { "$date": "2023-10-02T12:00:00.000Z" },
  "updatedAt": { "$date": "2023-10-02T12:00:00.000Z" }
}
```

---

## 3. Recommended Performance Indexes

To ensure fast query execution as multi-month transaction histories grow:

```javascript
// Compound index for sorted transaction ledger & month filtering
db.transactions.createIndex({ user: 1, date: -1 });

// Index for category spending aggregations
db.transactions.createIndex({ user: 1, category: 1 });

// Unique index for user email lookup during login/registration
db.users.createIndex({ email: 1 }, { unique: true });
```

---

## 4. Deduplication & Permanent Ledger Policy

> [!IMPORTANT]
> Bank transactions represent permanent financial history. Multiple uploads across different months or overlapping statements must **never delete existing records**.

### In-Memory Deduplication Key
Before inserting transactions during `uploadStatement`, existing records for `req.user._id` are evaluated using the compound key:
```text
${date(YYYY-MM-DD)}|${description.trim().toLowerCase()}|${amount.toFixed(2)}
```
- If key exists in `existingTransactions`, it is skipped.
- If key is new, it is added to the batch and inserted via `insertMany()`.
- The API returns both `addedCount` and `skippedCount`.

---

## 5. Database Test & Verification Checklist

| Test ID | Test Scenario | Expected Result | Pass Criteria |
|---------|---------------|-----------------|---------------|
| **TC-DB-01** | User Isolation | User A cannot query or read User B's transactions | Query always scoped by `user: ObjectId(req.user._id)` |
| **TC-DB-02** | Amount Sign Standard | Inflows are stored positive; outflows are stored negative | Credits `> 0`, Debits `< 0` |
| **TC-DB-03** | Date Precision | Stored as valid `ISODate` objects | `new Date(t.date)` produces valid date, never `NaN` |
| **TC-DB-04** | Deduplication Integrity | Uploading duplicate CSV entries inserts 0 duplicate records | Record count in collection remains identical |
| **TC-DB-05** | Bulk Reset Operation | `DELETE /api/transactions` wipes only the caller's records | Other users' records remain completely untouched |
