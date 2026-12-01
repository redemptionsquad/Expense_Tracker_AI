import { z } from 'zod';

export const validate = (schema) => (req, res, next) => {
  try {
    const parsed = schema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    // Keep Zod's transformations (trim/lowercase) instead of discarding them.
    if (parsed.body !== undefined) req.body = parsed.body;
    if (parsed.params !== undefined) req.params = parsed.params;

    next();
  } catch (error) {
    if (error.name === 'ZodError' || error instanceof z.ZodError) {
      const issues = error.issues || error.errors || [];
      const messages = issues.map((issue) => issue.message);
      return res.status(400).json({
        code: 400,
        error: messages.length ? messages.join(', ') : error.message,
      });
    }
    next(error);
  }
};
