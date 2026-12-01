import { ObjectId } from 'mongodb';
import Transaction from '../models/Transaction.js';
import CategoryCorrection from '../models/CategoryCorrection.js';
import { CATEGORY_SET } from '../constants/categories.js';

const DEFAULT_PARSER_URL = 'http://127.0.0.1:8001';
const PARSER_TIMEOUT_MS = 120_000;
const BULK_CHUNK_SIZE = 500;

/**
 * Calls the parser /categorize endpoint to get rule-based / AI categorization
 * for a list of transactions, using the user's correction cache.
 */
const categorizeViaParser = async (transactions, userId, parserApiKey) => {
  const categoryCache = await CategoryCorrection.getForUser(userId);

  const parserHeaders = {
    'Content-Type': 'application/json',
    ...(parserApiKey ? { 'X-Parser-Key': parserApiKey } : {}),
  };

  const signal = typeof AbortSignal.timeout === 'function'
    ? AbortSignal.timeout(PARSER_TIMEOUT_MS)
    : undefined;

  // .env.example documents PARSER_URL as the /parse endpoint, so accept both
  // forms instead of requesting /parse/categorize.
  const parserBaseUrl = (process.env.PARSER_URL || DEFAULT_PARSER_URL).replace(/\/parse\/?$/, '');
  const response = await fetch(`${parserBaseUrl}/categorize`, {
    method: 'POST',
    headers: parserHeaders,
    body: JSON.stringify({
      transactions,
      category_cache: categoryCache,
      // Recategorization re-applies the deterministic narration rules and the
      // user's correction cache. Re-running the AI fallback here is slow (one
      // provider call per chunk) and usually returns the same 'Others' guess.
      use_ai: false,
    }),
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`Parser categorize failed: ${response.status} ${errorText.slice(0, 500)}`);
  }

  return response.json();
};

/**
 * Builds the parser input from MongoDB transaction rows.
 * Skips rows that already have an explicit user correction (source === 'user_correction')
 * so the user's manual choices are never overwritten.
 */
const buildParserInput = (transactions, userCorrections) => {
  return transactions.map((tx) => {
    const desc = String(tx.description || '').trim();
    const normalizedDesc = desc.toLowerCase().replace(/\s+/g, ' ');
    const hasUserCorrection = userCorrections.has(normalizedDesc);

    return {
      id: String(tx._id),
      description: desc,
      amount: Number(tx.amount) || 0,
      type: tx.type || (Number(tx.amount) > 0 ? 'credit' : 'debit'),
      merchant_name: tx.merchant_name || '',
      vpa: tx.vpa || '',
      balance: Number(tx.balance) || 0,
      reference: tx.reference || '',
      bank: tx.bank || '',
      _skip: hasUserCorrection,
    };
  });
};

export const recategorizeTransactions = async (req, res) => {
  try {
    const userId = new ObjectId(req.user._id);
    const { mode } = req.body || {};

    if (mode !== 'preview' && mode !== 'apply') {
      return res.status(400).json({
        code: 400,
        error: "mode must be 'preview' or 'apply'",
      });
    }

    // Fetch all user transactions with user field set.
    const txCollection = Transaction.getCollection();
    const transactions = await txCollection.find({ user: userId }).toArray();

    if (transactions.length === 0) {
      return res.status(200).json({
        code: 200,
        message: 'No transactions to recategorize.',
        changes: 0,
        results: [],
      });
    }

    // Load user corrections to preserve explicit choices.
    const corrections = await CategoryCorrection.getForUser(userId);
    const userCorrections = new Set(Object.keys(corrections));

    // Build parser input.
    const parserInput = buildParserInput(transactions, userCorrections);
    const parserApiKey = process.env.PARSER_API_KEY || undefined;

    // Call the parser.
    const parseResponse = await categorizeViaParser(parserInput, userId, parserApiKey);
    const results = Array.isArray(parseResponse.results) ? parseResponse.results : [];

    // Build a lookup by id.
    const resultById = new Map();
    for (const r of results) {
      resultById.set(r.id, r);
    }

    // Determine changes.
    const changes = [];
    const txUpdateOps = [];
    const correctionOps = [];

    for (const tx of transactions) {
      const result = resultById.get(String(tx._id));
      if (!result) continue;

      const normalizedDesc = String(tx.description || '').trim().toLowerCase().replace(/\s+/g, ' ');
      if (userCorrections.has(normalizedDesc)) continue; // preserve user corrections

      const newCategory = result.category;
      const oldCategory = tx.category;

      // Never downgrade a specific category to 'Others'.
      if (oldCategory !== 'Others' && newCategory === 'Others') continue;

      // Only report actual category changes. A different categorization source
      // with the same category (e.g. ai -> unknown for 'Others') is not a
      // recategorization; treating it as one would overwrite confidence and
      // review metadata without improving the category.
      if (oldCategory === newCategory) continue;

      changes.push({
        id: String(tx._id),
        description: tx.description,
        amount: tx.amount,
        oldCategory,
        newCategory,
        oldSource: tx.categorizationSource,
        newSource: result.categorizationSource,
        confidence: result.confidence,
      });

      if (mode === 'apply') {
        txUpdateOps.push({
          updateOne: {
            filter: { _id: tx._id, user: userId },
            update: {
              $set: {
                category: newCategory,
                confidence: result.confidence,
                needsReview: result.needsReview,
                categorizationSource: result.categorizationSource,
                updatedAt: new Date(),
              },
            },
          },
        });

        // Persist explicit corrections (non-Others) so future uploads learn.
        if (newCategory !== 'Others' && CATEGORY_SET.has(newCategory)) {
          correctionOps.push({
            updateOne: {
              filter: { user: userId, description: normalizedDesc },
              update: {
                $set: { category: newCategory, updatedAt: new Date() },
                $setOnInsert: { createdAt: new Date() },
              },
              upsert: true,
            },
          });
        }
      }
    }

    if (mode === 'preview') {
      return res.status(200).json({
        code: 200,
        message: `Preview: ${changes.length} transaction(s) would be recategorized.`,
        totalTransactions: transactions.length,
        changes,
        changesByCategory: changes.reduce((acc, c) => {
          acc[c.newCategory] = (acc[c.newCategory] || 0) + 1;
          return acc;
        }, {}),
      });
    }

    // mode === 'apply'
    if (txUpdateOps.length > 0) {
      for (let i = 0; i < txUpdateOps.length; i += BULK_CHUNK_SIZE) {
        await txCollection.bulkWrite(txUpdateOps.slice(i, i + BULK_CHUNK_SIZE), { ordered: false });
      }
    }

    if (correctionOps.length > 0) {
      try {
        await CategoryCorrection.saveMany(userId, Object.fromEntries(
          correctionOps.map(op => {
            const filter = op.updateOne.filter;
            const update = op.updateOne.update;
            return [filter.description, update.$set.category];
          })
        ));
      } catch (cacheError) {
        // The transactions were already updated; a cache write failure must
        // not turn a successful recategorization into a 500.
        console.error('Failed to save recategorization corrections:', cacheError.message);
      }
    }

    // Save new cache updates from the parser (non-Others only).
    if (parseResponse.cache_updates && typeof parseResponse.cache_updates === 'object') {
      try {
        const updates = Object.entries(parseResponse.cache_updates)
          .filter(([, cat]) => cat !== 'Others' && CATEGORY_SET.has(cat));
        if (updates.length > 0) {
          await CategoryCorrection.saveMany(userId, Object.fromEntries(updates));
        }
      } catch (cacheError) {
        console.error('Failed to save parser cache updates:', cacheError.message);
      }
    }

    return res.status(200).json({
      code: 200,
      message: `Applied recategorization to ${changes.length} transaction(s).`,
      totalTransactions: transactions.length,
      changes,
      changesByCategory: changes.reduce((acc, c) => {
        acc[c.newCategory] = (acc[c.newCategory] || 0) + 1;
        return acc;
      }, {}),
    });
  } catch (error) {
    console.error('Recategorize failed:', error.message);
    return res.status(500).json({
      code: 500,
      error: 'Failed to recategorize transactions.',
    });
  }
};
