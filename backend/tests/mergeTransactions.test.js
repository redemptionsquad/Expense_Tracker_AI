import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDedupeKey, mergeUserTransactions } from '../utils/mergeTransactions.js';

test('buildDedupeKey normalizes date description and amount', () => {
  const key = buildDedupeKey({
    date: new Date(2024, 3, 2),
    description: '  UPI Swiggy Food  ',
    amount: -450,
  });
  assert.equal(key, '2024-04-02|upi swiggy food|-450.00');
});

test('mergeUserTransactions inserts only new keys', async () => {
  const inserted = [];
  const fakeCollection = {
    find: () => ({
      project: () => ({
        toArray: async () => [
          {
            date: new Date(2024, 3, 2),
            description: 'UPI Swiggy Food',
            amount: -450,
          },
        ],
      }),
    }),
    insertMany: async (docs) => {
      inserted.push(...docs);
      return { insertedCount: docs.length };
    },
  };

  const original = (await import('../models/Transaction.js')).default;
  const previous = original.getCollection;
  original.getCollection = () => fakeCollection;

  try {
    const result = await mergeUserTransactions('user-1', [
      {
        date: new Date(2024, 3, 2),
        description: 'UPI Swiggy Food',
        amount: -450,
      },
      {
        date: new Date(2024, 3, 3),
        description: 'UPI Uber Trip',
        amount: -220,
      },
      {
        date: new Date(2024, 3, 3),
        description: 'UPI Uber Trip',
        amount: -220,
      },
    ]);

    assert.equal(result.addedCount, 1);
    assert.equal(result.skippedCount, 2);
    assert.equal(inserted.length, 1);
    assert.equal(inserted[0].description, 'UPI Uber Trip');
  } finally {
    original.getCollection = previous;
  }
});
