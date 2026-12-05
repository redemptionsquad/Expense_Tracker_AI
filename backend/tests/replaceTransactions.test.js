import test from 'node:test';
import assert from 'node:assert/strict';
import Transaction from '../models/Transaction.js';
import { replaceUserTransactions } from '../utils/replaceTransactions.js';

const matches = (row, filter) =>
  Object.entries(filter).every(([key, expected]) => {
    if (expected && typeof expected === 'object' && '$in' in expected) {
      return expected.$in.includes(row[key]);
    }
    if (expected && typeof expected === 'object' && '$ne' in expected) {
      return row[key] !== expected.$ne;
    }
    return row[key] === expected;
  });

const makeCollection = (initialRows = []) => {
  const state = { rows: [...initialRows] };
  const collection = {
    get rows() {
      return state.rows;
    },
    find: (filter) => ({
      project: () => ({
        toArray: async () =>
          state.rows.filter((row) => matches(row, filter)).map((row) => ({ _id: row._id })),
      }),
    }),
    insertMany: async (documents) => {
      state.rows.push(
        ...documents.map((document, index) => ({
          ...document,
          _id: document._id ?? `new-${index}`,
        }))
      );
      return { insertedCount: documents.length };
    },
    deleteMany: async (filter) => {
      const before = state.rows.length;
      state.rows = state.rows.filter((row) => !matches(row, filter));
      return { deletedCount: before - state.rows.length };
    },
  };
  return collection;
};

const fallbackClient = {
  startSession: () => ({
    withTransaction: async () => {
      throw new Error('Transaction numbers are only allowed on a replica set member or mongos');
    },
    endSession: async () => {},
  }),
};

const transactionClient = {
  startSession: () => ({
    withTransaction: async (callback) => callback(),
    endSession: async () => {},
  }),
};

const withCollection = async (collection, run) => {
  const original = Transaction.getCollection;
  Transaction.getCollection = () => collection;
  try {
    return await run();
  } finally {
    Transaction.getCollection = original;
  }
};

test('fallback replaces the old ledger and keeps every new row', async () => {
  const collection = makeCollection([
    { _id: 'old-1', user: 'u1', description: 'old row' },
  ]);

  const result = await withCollection(collection, () =>
    replaceUserTransactions(
      'u1',
      [
        { user: 'u1', description: 'new one', uploadBatchId: 'batch-1' },
        { user: 'u1', description: 'new two', uploadBatchId: 'batch-1' },
      ],
      fallbackClient
    )
  );

  assert.equal(result.mode, 'fallback');
  assert.deepEqual(
    collection.rows.map((row) => row.description),
    ['new one', 'new two']
  );
});

test('transaction path deletes and inserts inside one session', async () => {
  const collection = makeCollection([
    { _id: 'old-1', user: 'u1', description: 'old row' },
  ]);

  const result = await withCollection(collection, () =>
    replaceUserTransactions(
      'u1',
      [{ user: 'u1', description: 'replacement', uploadBatchId: 'batch-1' }],
      transactionClient
    )
  );

  assert.equal(result.mode, 'transaction');
  assert.deepEqual(
    collection.rows.map((row) => row.description),
    ['replacement']
  );
});

test('a failed fallback insert removes only the new partial batch', async () => {
  const collection = makeCollection([
    { _id: 'old-1', user: 'u1', description: 'old row' },
  ]);
  collection.insertMany = async () => {
    throw new Error('disk full');
  };

  await assert.rejects(
    withCollection(collection, () =>
      replaceUserTransactions(
        'u1',
        [{ user: 'u1', description: 'new row', uploadBatchId: 'batch-1' }],
        fallbackClient
      )
    ),
    /disk full/
  );

  assert.deepEqual(
    collection.rows.map((row) => row.description),
    ['old row']
  );
});

test('fallback keeps only the newest upload when two uploads overlap', async () => {
  const collection = makeCollection([
    { _id: 'old-1', user: 'u1', description: 'old row' },
  ]);

  // Another upload finishes its insert while this one is still running.
  const originalInsertMany = collection.insertMany;
  collection.insertMany = async (documents) => {
    const result = await originalInsertMany(documents);
    await originalInsertMany([
      { user: 'u1', description: 'concurrent row', uploadBatchId: 'batch-other' },
    ]);
    return result;
  };

  await withCollection(collection, () =>
    replaceUserTransactions(
      'u1',
      [{ user: 'u1', description: 'new one', uploadBatchId: 'batch-1' }],
      fallbackClient
    )
  );

  // Exactly one ledger survives: the upload that finished last.
  assert.deepEqual(collection.rows.map((row) => row.description), ['new one']);
});
