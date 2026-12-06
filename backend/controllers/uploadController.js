import fs from 'fs';
import { ObjectId } from 'mongodb';
import CategoryCorrection from '../models/CategoryCorrection.js';
import { CATEGORY_SET } from '../constants/categories.js';
import { mergeUserTransactions } from '../utils/mergeTransactions.js';
import User from '../models/User.js';

const ALLOWED_EXTENSIONS = new Set(['pdf', 'csv', 'xls', 'xlsx']);
const DEFAULT_PARSER_URL = 'http://127.0.0.1:8001/parse';
const PARSER_TIMEOUT_MS = 120_000;

const toFiniteNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const buildTransactionDocuments = (transactions, userId, batchId) => {
  const user = userId instanceof ObjectId ? userId : new ObjectId(userId);
  const now = new Date();

  return transactions
    .map((transaction) => {
      if (!transaction || typeof transaction !== 'object') return null;

      const date = new Date(transaction.date);
      const description = String(transaction.description || '').trim();
      const amount = Number(transaction.amount);

      if (!description || Number.isNaN(date.getTime()) || !Number.isFinite(amount) || amount === 0) {
        return null;
      }

      const confidence = Math.max(0, Math.min(100, toFiniteNumber(transaction.confidence, 40)));
      const parsedCategory = typeof transaction.category === 'string'
        ? transaction.category.trim()
        : '';
      const category = CATEGORY_SET.has(parsedCategory) ? parsedCategory : 'Others';

      return {
        user,
        date,
        description,
        amount,
        category,
        confidence,
        needsReview: typeof transaction.needsReview === 'boolean'
          ? transaction.needsReview
          : confidence < 70,
        categorizationSource: typeof transaction.categorizationSource === 'string' && transaction.categorizationSource
          ? transaction.categorizationSource
          : 'unknown',
        uploadBatchId: batchId,
        // Keep the parser's transaction metadata: recategorization feeds these
        // back to the categorizer (bank/reference/balance), so dropping them
        // degraded AI categorization on the next run.
        type: transaction.type === 'credit' ? 'credit' : 'debit',
        balance: toFiniteNumber(transaction.balance, 0),
        reference: String(transaction.reference || ''),
        bank: String(transaction.bank || ''),
        createdAt: now,
        updatedAt: now,
      };
    })
    .filter(Boolean);
};

export const uploadStatement = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ code: 400, error: 'No file uploaded' });
  }

  const filePath = req.file.path;

  try {
    const fileExt = req.file.originalname.split('.').pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(fileExt)) {
      return res.status(400).json({
        code: 400,
        error: 'Unsupported file type. Please upload a PDF, CSV, or Excel file.',
      });
    }

    const fileBuffer = await fs.promises.readFile(filePath);
    let mimeType = 'application/octet-stream';
    if (fileExt === 'pdf') mimeType = 'application/pdf';
    else if (fileExt === 'csv') mimeType = 'text/csv';
    else if (fileExt === 'xls') mimeType = 'application/vnd.ms-excel';
    else if (fileExt === 'xlsx') {
      mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    }

    const { password } = req.body;
    const aiEnabled = req.user?.aiEnabled === true;
    const fileBlob = new Blob([fileBuffer], { type: mimeType });
    const formData = new FormData();
    formData.append('file', fileBlob, req.file.originalname);
    formData.append('enable_ai', aiEnabled ? 'true' : 'false');
    if (password) {
      formData.append('password', password);
    }

    // Corrections are per-user. Always send the cache (even when empty) so the
    // parser never falls back to its legacy shared cache file for a request
    // that came from a real account. Stay below the parser's 1 MB multipart
    // field limit; personalization is optional, correctness is not.
    const categoryCache = await CategoryCorrection.getForUser(req.user._id);
    let categoryCachePayload = JSON.stringify(categoryCache);
    if (Buffer.byteLength(categoryCachePayload, 'utf8') > 900_000) {
      categoryCachePayload = '{}';
      console.warn('Category correction cache exceeded the safe payload size; sending an empty cache for this upload.');
    }
    formData.append('category_cache', categoryCachePayload);

    const signal = typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(PARSER_TIMEOUT_MS)
      : undefined;

    const parserHeaders = process.env.PARSER_API_KEY
      ? { 'X-Parser-Key': process.env.PARSER_API_KEY }
      : undefined;

    const response = await fetch(process.env.PARSER_URL || DEFAULT_PARSER_URL, {
      method: 'POST',
      body: formData,
      headers: parserHeaders,
      signal,
    });

    if (response.status === 401) {
      return res.status(401).json({ code: 401, error: 'Password required or incorrect.' });
    }

    if (response.status === 413) {
      return res.status(413).json({ code: 413, error: 'The uploaded statement is too large.' });
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      console.error('Parser service error:', response.status, errorText.slice(0, 500));
      return res.status(502).json({
        code: 502,
        error: 'The statement parser failed to process this file.',
      });
    }

    const parseResult = await response.json();
    const parsedTransactions = Array.isArray(parseResult.transactions)
      ? parseResult.transactions
      : [];

    const batchId = new ObjectId();
    const finalResults = buildTransactionDocuments(parsedTransactions, req.user._id, batchId);

    if (finalResults.length === 0) {
      return res.status(422).json({
        code: 422,
        error: 'No valid transactions could be extracted from this statement. Your existing data was not changed.',
      });
    }

    const mergeResult = await mergeUserTransactions(
      new ObjectId(req.user._id),
      finalResults,
    );

    if (parseResult.category_cache_updates && typeof parseResult.category_cache_updates === 'object') {
      try {
        await CategoryCorrection.saveMany(req.user._id, parseResult.category_cache_updates);
      } catch (cacheError) {
        // Categorization already succeeded; a cache write failure must not
        // make the upload appear to have failed.
        console.error('Failed to save category cache updates:', cacheError.message);
      }
    }

    // Refresh last-upload metadata for onboarding / settings surfaces.
    try {
      await User.getCollection().updateOne(
        { _id: new ObjectId(req.user._id) },
        {
          $set: {
            lastUploadAt: new Date(),
            lastUploadBank: String(parseResult.bank || 'Unknown'),
            updatedAt: new Date(),
          },
        },
      );
    } catch (metaError) {
      console.error('Failed to update upload metadata:', metaError.message);
    }

    const bank = parseResult.bank || 'Unknown';
    return res.status(200).json({
      code: 200,
      message:
        mergeResult.addedCount === 0
          ? `Parsed ${mergeResult.totalParsed} transactions from ${bank}. All were already in your ledger.`
          : `Added ${mergeResult.addedCount} new transaction${mergeResult.addedCount === 1 ? '' : 's'} from ${bank}`
            + (mergeResult.skippedCount > 0
              ? ` (${mergeResult.skippedCount} duplicate${mergeResult.skippedCount === 1 ? '' : 's'} skipped).`
              : '.'),
      bank,
      transactionCount: mergeResult.totalParsed,
      addedCount: mergeResult.addedCount,
      skippedCount: mergeResult.skippedCount,
      summary: parseResult.summary,
      insights: parseResult.insights,
    });
  } catch (error) {
    console.error('Upload failed:', error.message);
    return res.status(500).json({
      code: 500,
      error: 'Failed to parse and save the uploaded statement.',
    });
  } finally {
    try {
      await fs.promises.unlink(filePath);
    } catch {
      // The file may already have been removed; nothing else to clean up.
    }
  }
};
