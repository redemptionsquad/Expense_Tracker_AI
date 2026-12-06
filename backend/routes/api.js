import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';

// Import auth and middleware
import { registerUser, loginUser, logoutUser, getMe } from '../controllers/authController.js';
import {
  updatePreferences,
  registerPushToken,
  forgotPassword,
  resetPassword,
  changePassword,
  exportTransactions,
  deleteAccount,
} from '../controllers/accountController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { authLimiter, uploadLimiter, recategorizeLimiter } from '../middleware/rateLimit.js';

// Import schemas
import {
  registerSchema,
  loginSchema,
  updateCategorySchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  preferencesSchema,
  pushTokenSchema,
  deleteAccountSchema,
} from '../validators/schemas.js';

// Import our modular controllers
import { uploadStatement } from '../controllers/uploadController.js';
import { getTransactions, getDashboardData, clearTransactions } from '../controllers/getController.js';
import { updateCategory } from '../controllers/updateController.js';
import { recategorizeTransactions } from '../controllers/recategorizeController.js';
import { bulkUpdateCategory } from '../controllers/bulkCategoryController.js';

const router = express.Router();

// Keep uploads inside backend/uploads regardless of the process working
// directory, and create the directory if it does not exist yet.
const uploadsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

// Setup Multer for file upload. The size limit protects the parser and the
// server from oversized or malicious uploads.
const upload = multer({
  dest: uploadsDir,
  limits: {
    fileSize: 15 * 1024 * 1024,
    files: 1,
    // The endpoint expects one file plus an optional password; without these
    // caps an authenticated client can post an unbounded number of text parts.
    fields: 10,
    parts: 12,
    fieldNameSize: 100,
    fieldSize: 16 * 1024,
  },
});

// Statement files are unlinked after each request; anything older than a day
// was orphaned by a crash or restart and would otherwise grow without bound.
for (const entry of fs.readdirSync(uploadsDir)) {
  const orphan = path.join(uploadsDir, entry);
  try {
    if (Date.now() - fs.statSync(orphan).mtimeMs > 24 * 60 * 60 * 1000) {
      fs.unlinkSync(orphan);
    }
  } catch {
    // A file removed concurrently is not a problem.
  }
}

// Auth Routes
router.post('/api/auth/register', authLimiter, validate(registerSchema), registerUser);
router.post('/api/auth/login', authLimiter, validate(loginSchema), loginUser);
router.post('/api/auth/logout', logoutUser);
router.get('/api/auth/me', protect, getMe);
router.post('/api/auth/forgot-password', authLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post('/api/auth/reset-password', authLimiter, validate(resetPasswordSchema), resetPassword);
router.post('/api/auth/change-password', protect, validate(changePasswordSchema), changePassword);
router.patch('/api/auth/preferences', protect, validate(preferencesSchema), updatePreferences);
router.post('/api/auth/push-token', protect, validate(pushTokenSchema), registerPushToken);
router.delete('/api/auth/account', protect, validate(deleteAccountSchema), deleteAccount);

// Protected POST Routes
router.post('/api/upload-statement', protect, uploadLimiter, upload.single('file'), uploadStatement);

// Protected GET Routes
router.get('/api/transactions', protect, getTransactions);
router.get('/api/transactions/export', protect, exportTransactions);
router.get('/api/dashboard', protect, getDashboardData);

// Protected PUT Routes
router.put('/api/transaction/:id/category', protect, validate(updateCategorySchema), updateCategory);
// Both endpoints trigger parser/LLM work over the whole ledger.
router.post('/api/transactions/recategorize', protect, recategorizeLimiter, recategorizeTransactions);
router.put('/api/transactions/bulk-category', protect, recategorizeLimiter, bulkUpdateCategory);

// Protected DELETE Routes
router.delete('/api/transactions', protect, clearTransactions);

export default router;


