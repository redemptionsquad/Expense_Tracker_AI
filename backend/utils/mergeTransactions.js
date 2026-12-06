import Transaction from '../models/Transaction.js';

/**
 * Stable dedupe key for permanent ledger merges.
 * date|description|amount
 */
export const buildDedupeKey = (transaction) => {
  const date = transaction.date instanceof Date
    ? transaction.date
    : new Date(transaction.date);
  if (Number.isNaN(date.getTime())) return null;

  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const description = String(transaction.description || '').trim().toLowerCase();
  const amount = Number(transaction.amount);
  if (!description || !Number.isFinite(amount)) return null;

  return `${yyyy}-${mm}-${dd}|${description}|${amount.toFixed(2)}`;
};

/**
 * Merge newly parsed rows into the user's permanent ledger.
 * Existing rows are never deleted. Only non-duplicate rows are inserted.
 */
export const mergeUserTransactions = async (userId, documents) => {
  const collection = Transaction.getCollection();
  const existing = await collection
    .find({ user: userId })
    .project({ date: 1, description: 1, amount: 1 })
    .toArray();

  const existingKeys = new Set();
  for (const row of existing) {
    const key = buildDedupeKey(row);
    if (key) existingKeys.add(key);
  }

  const uniqueNew = [];
  const seenInBatch = new Set();

  for (const doc of documents) {
    const key = buildDedupeKey(doc);
    if (!key) continue;
    if (existingKeys.has(key) || seenInBatch.has(key)) continue;
    seenInBatch.add(key);
    uniqueNew.push(doc);
  }

  if (uniqueNew.length > 0) {
    await collection.insertMany(uniqueNew);
  }

  return {
    addedCount: uniqueNew.length,
    skippedCount: documents.length - uniqueNew.length,
    totalParsed: documents.length,
  };
};
