import { z } from 'zod';
import { CATEGORY_SET } from '../constants/categories.js';

const email = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Invalid email format');

const password = z
  .string({ required_error: 'Password is required' })
  .min(6, 'Password must be at least 6 characters')
  .max(128, 'Password must be at most 128 characters');

export const registerSchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'Name is required' })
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
    password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
  }),
});

export const updateCategorySchema = z.object({
  body: z.object({
    category: z
      .string({ required_error: 'Category is required' })
      .trim()
      .refine((value) => CATEGORY_SET.has(value), 'Invalid category'),
  }),
  params: z.object({
    id: z
      .string({ required_error: 'Transaction ID is required' })
      .regex(/^[0-9a-fA-F]{24}$/, 'Invalid transaction ID'),
  }),
});
