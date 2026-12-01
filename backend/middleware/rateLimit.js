import { rateLimit } from 'express-rate-limit';

const handler = (req, res) => {
  res.status(429).json({
    code: 429,
    error: 'Too many requests. Please wait a few minutes and try again.',
  });
};

const baseOptions = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
};

// Brute-force protection for login/register. Successful requests are not
// counted, so normal sign-in usage is unaffected.
export const authLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
});

// Statement parsing is CPU/LLM heavy; cap uploads per client.
export const uploadLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  limit: 30,
});

// Recategorizing scans the whole ledger and calls the parser/LLM for each
// chunk, so it needs the same kind of ceiling as an upload.
export const recategorizeLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  limit: 60,
});
