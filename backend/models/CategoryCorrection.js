import { ObjectId } from 'mongodb';
import { getDb } from '../config/db.js';
import { CATEGORY_SET } from '../constants/categories.js';

const COLLECTION = 'category_corrections';
// Kept well below the parser's 1 MB multipart field limit. The cache is a
// personalization aid, not a source of truth, so an older mapping dropping
// out is harmless.
const MAX_CACHE_ENTRIES = 2000;
const BULK_CHUNK_SIZE = 500;

const normalizeDescription = (description = '') =>
  String(description).toLowerCase().trim().replace(/\s+/g, ' ');

const toObjectId = (userId) => (userId instanceof ObjectId ? userId : new ObjectId(userId));

const getCollection = () => getDb().collection(COLLECTION);

/**
 * Returns the user's saved description -> category corrections as a plain
 * object, ready to send to the Python parser.
 */
const getForUser = async (userId) => {
  const docs = await getCollection()
    .find({ user: toObjectId(userId) })
    .project({ description: 1, category: 1, _id: 0 })
    .sort({ updatedAt: -1 })
    .limit(MAX_CACHE_ENTRIES)
    .toArray();

  return docs.reduce((cache, doc) => {
    if (doc.description && doc.category) {
      cache[doc.description] = doc.category;
    }
    return cache;
  }, {});
};

const save = async (userId, description, category) => {
  const normalized = normalizeDescription(description);
  const normalizedCategory = typeof category === 'string' ? category.trim() : '';
  if (!normalized || !CATEGORY_SET.has(normalizedCategory)) return false;

  await getCollection().updateOne(
    { user: toObjectId(userId), description: normalized },
    {
      $set: { category: normalizedCategory, updatedAt: new Date() },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true }
  );

  return true;
};

/**
 * Persists category mappings returned by the parser. This is deliberately
 * per-user; a correction made by one account must never affect another.
 */
const saveMany = async (userId, entries) => {
  if (!entries || typeof entries !== 'object') return 0;

  const user = toObjectId(userId);
  const now = new Date();
  const operations = Object.entries(entries)
    .filter(([description, category]) =>
      typeof description === 'string' &&
      description.trim() &&
      typeof category === 'string' &&
      category.trim() !== 'Others' &&
      CATEGORY_SET.has(category.trim())
    )
    .map(([description, category]) => ({
      updateOne: {
        filter: { user, description: normalizeDescription(description) },
        update: {
          $set: { category: category.trim(), updatedAt: now },
          $setOnInsert: { createdAt: now },
        },
        upsert: true,
      },
    }));

  for (let start = 0; start < operations.length; start += BULK_CHUNK_SIZE) {
    await getCollection().bulkWrite(
      operations.slice(start, start + BULK_CHUNK_SIZE),
      { ordered: false }
    );
  }

  return operations.length;
};

const CategoryCorrection = {
  getCollection,
  getForUser,
  normalizeDescription,
  save,
  saveMany,
};

export default CategoryCorrection;
