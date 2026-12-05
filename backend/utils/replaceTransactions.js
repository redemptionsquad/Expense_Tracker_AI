import { getClient } from '../config/db.js';
import Transaction from '../models/Transaction.js';

const TRANSACTION_UNSUPPORTED = /transaction numbers are only allowed|replica set|mongos|transaction api/i;

/**
 * Replaces a user's ledger with the newly parsed transactions.
 *
 * The primary path is a MongoDB transaction, so a failed insert cannot leave
 * the user without their previous statement. Standalone MongoDB deployments
 * (which do not support transactions) fall back to insert-then-delete, which
 * still avoids data loss: old rows are only removed after the new rows exist.
 */
export const replaceUserTransactions = async (userId, documents, client = getClient()) => {
  const collection = Transaction.getCollection();

  const session = client.startSession();
  try {
    await session.withTransaction(async () => {
      await collection.deleteMany({ user: userId }, { session });
      if (documents.length > 0) {
        await collection.insertMany(documents, { session });
      }
    });
    return { mode: 'transaction' };
  } catch (error) {
    if (!TRANSACTION_UNSUPPORTED.test(String(error?.message || ''))) {
      throw error;
    }

    console.warn('MongoDB transactions unavailable; using safe insert-then-delete fallback.');

    if (documents.length === 0) {
      await collection.deleteMany({ user: userId });
      return { mode: 'fallback' };
    }

    // The batch id must identify exactly the rows this call wrote.
    const batchId = documents[0].uploadBatchId;
    if (!batchId) {
      throw new Error('uploadBatchId is required for the fallback path');
    }

    try {
      const insertResult = await collection.insertMany(documents);
      if (insertResult.insertedCount !== documents.length) {
        throw new Error('Failed to insert all parsed transactions');
      }
    } catch (insertError) {
      // Do not leave a partially inserted batch behind on top of the old
      // ledger. The batch id lets us remove exactly what this upload wrote.
      await collection.deleteMany({ uploadBatchId: batchId }).catch(() => {});
      throw insertError;
    }

    // Delete everything that is not this batch: the old ledger plus any rows
    // a concurrent upload inserted meanwhile. Snapshotting _ids instead let two
    // overlapping uploads each miss the other's rows and leave both statements
    // merged into one double-counted ledger.
    try {
      await collection.deleteMany({ user: userId, uploadBatchId: { $ne: batchId } });
    } catch (deleteError) {
      // Remove the newly inserted rows so a failed cleanup cannot leave the
      // user with two copies of the same statement.
      await collection.deleteMany({ uploadBatchId: batchId }).catch(() => {});
      throw deleteError;
    }

    return { mode: 'fallback' };
  } finally {
    // Session cleanup must not mask the original error.
    await session.endSession().catch(() => {});
  }
};
