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

    const previousIds = (
      await collection.find({ user: userId }).project({ _id: 1 }).toArray()
    ).map((doc) => doc._id);

    try {
      const insertResult = await collection.insertMany(documents);
      if (insertResult.insertedCount !== documents.length) {
        throw new Error('Failed to insert all parsed transactions');
      }
    } catch (insertError) {
      // Do not leave a partially inserted batch behind on top of the old
      // ledger. The batch id lets us remove exactly what this upload wrote.
      const batchId = documents[0]?.uploadBatchId;
      if (batchId) {
        await collection.deleteMany({ uploadBatchId: batchId }).catch(() => {});
      }
      throw insertError;
    }

    if (previousIds.length > 0) {
      try {
        await collection.deleteMany({ _id: { $in: previousIds } });
      } catch (deleteError) {
        // Remove the newly inserted rows so a failed cleanup cannot leave the
        // user with two copies of the same statement.
        const batchId = documents[0]?.uploadBatchId;
        if (batchId) {
          await collection.deleteMany({ uploadBatchId: batchId }).catch(() => {});
        }
        throw deleteError;
      }
    }

    return { mode: 'fallback' };
  } finally {
    await session.endSession();
  }
};
