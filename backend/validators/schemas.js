import { z } from 'zod';
import { CATEGORY_SET } from '../constants/categories.js';

// Zod 4 ignores `required_error`; `error` is the supported option.
const email = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .max(254, 'Email must be at most 254 characters')
  .email('Invalid email format');

const password = z
  .string({ error: 'Password is required' })
  .min(6, 'Password must be at least 6 characters')
  // bcrypt only hashes the first 72 bytes, so longer passwords were silently
  // truncated (two different long passwords authenticated the same hash).
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 bytes');

export const registerSchema = z.object({
  body: z.object({
    name: z
      .string({ error: 'Name is required' })
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80, 'Name must be at most 80 characters'),
    email,
    password,
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email,
    password: z.string({ error: 'Password is required' }).min(1, 'Password is required'),
  }),
});

export const updateCategorySchema = z.object({
  body: z.object({
    category: z
      .string({ error: 'Category is required' })
      .trim()
      .refine((value) => CATEGORY_SET.has(value), 'Invalid category'),
  }),
  params: z.object({
    id: z
      .string({ error: 'Transaction ID is required' })
      .regex(/^[0-9a-fA-F]{24}$/, 'Invalid transaction ID'),
  }),
});
