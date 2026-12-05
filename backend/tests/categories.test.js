import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, CATEGORY_SET } from '../constants/categories.js';
import { CATEGORIES as FRONTEND_CATEGORIES } from '../../frontend/src/constants/categories.js';

test('backend and frontend category lists stay in sync', () => {
  assert.deepEqual(FRONTEND_CATEGORIES, CATEGORIES);
});

test('category list is unique, non-empty, and has a single catch-all', () => {
  assert.ok(CATEGORIES.length > 0);
  assert.equal(CATEGORY_SET.size, CATEGORIES.length);
  assert.ok(CATEGORIES.includes('Others'));
  assert.ok(CATEGORIES.includes('Transfers'));
  assert.ok(!CATEGORIES.includes('Miscellaneous'));
});
