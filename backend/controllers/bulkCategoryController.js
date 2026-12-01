import { ObjectId } from 'mongodb';
import Transaction from '../models/Transaction.js';
import CategoryCorrection from '../models/CategoryCorrection.js';
import { CATEGORY_SET } from '../constants/categories.js';

const BULK_CHUNK_SIZE = 500;
const MAX_BULK_IDS = 500;

/**
 * Normalize a description for cache storage.
 */
const normalizeDescription = (description = '') =>
  String(description).toLowerCase().trim().replace(/\s+/g, ' ');

export const bulkUpdateCategory = async (req, res) => {
  try {
    const userId = new ObjectId(req.user._id);
    const { ids, category } = req.body || {};

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        code: 400,
        error: 'ids must be a non-empty array of transaction IDs.',
      });
    }

    if (ids.length > MAX_BULK_IDS) {
      return res.status(400).json({
        code: 400,
        error: `Cannot update more than ${MAX_BULK_IDS} transactions at once.`,
      });
    }

    if (typeof category !== 'string' || !CATEGORY_SET.has(category.trim())) {
      return res.status(400).json({
        code: 400,
        error: 'Invalid category.',
      });
    }

    const categoryTrimmed = category.trim();
    const now = new Date();

    // Validate ObjectId format for all ids.
    const validIds = [];
    for (const id of ids) {
      try {
        validIds.push(new ObjectId(id));
      } catch {
        // Skip invalid IDs silently; they won't match anything.
      }
    }

    if (validIds.length === 0) {
      return res.status(400).json({
        code: 400,
        error: 'No valid transaction IDs provided.',
      });
    }

    // Fetch the transactions to capture descriptions for cache updates.
    const txCollection = Transaction.getCollection();
    const transactions = await txCollection
      .find({
        user: userId,
        _id: { $in: validIds },
      })
      .project({ _id: 1, description: 1, category: 1 })
      .toArray();

    const foundIds = new Set(transactions.map((t) => String(t._id)));

    // Build bulk update operations for the transactions collection.
    const txOps = transactions.map((tx) => ({
      updateOne: {
        filter: { _id: tx._id },
        update: {
          $set: {
            category: categoryTrimmed,
            confidence: 100,
            needsReview: false,
            categorizationSource: 'user_correction',
            updatedAt: now,
          },
        },
      },
    }));

    // Build correction cache operations (one per unique description).
    const correctionMap = new Map();
    for (const tx of transactions) {
      const desc = String(tx.description || '').trim();
      const normalized = normalizeDescription(desc);
      if (normalized && !correctionMap.has(normalized)) {
        correctionMap.set(normalized, desc);
      }
    }

    const correctionOps = Array.from(correctionMap.keys()).map((normalized) => ({
      updateOne: {
        filter: { user: userId, description: normalized },
        update: {
          $set: { category: categoryTrimmed, updatedAt: now },
          $setOnInsert: { createdAt: now },
        },
        upsert: true,
      },
    }));

    // Execute writes.
    let updatedCount = 0;
    if (txOps.length > 0) {
      for (let i = 0; i < txOps.length; i += BULK_CHUNK_SIZE) {
        const result = await txCollection.bulkWrite(txOps.slice(i, i + BULK_CHUNK_SIZE), { ordered: false });
        updatedCount += result.modifiedCount || 0;
      }
    }

    if (correctionOps.length > 0) {
      try {
        // Convert ops to saveMany-friendly format.
        const entries = {};
        for (const normalized of correctionMap.keys()) {
          entries[normalized] = categoryTrimmed;
        }
        await CategoryCorrection.saveMany(userId, entries);
      } catch (cacheError) {
        // Categorization already succeeded; cache write failure is non-fatal.
        console.error('Failed to save bulk category corrections:', cacheError.message);
      }
    }

    return res.status(200).json({
      code: 200,
      message: `Updated ${updatedCount} transaction(s) to '${categoryTrimmed}'.`,
      updatedCount,
      requestedCount: ids.length,
      foundCount: foundIds.size,
      category: categoryTrimmed,
    });
  } catch (error) {
    console.error('Bulk category update failed:', error.message);
    return res.status(500).json({
      code: 500,
      error: 'Failed to bulk update categories.',
    });
  }
};
