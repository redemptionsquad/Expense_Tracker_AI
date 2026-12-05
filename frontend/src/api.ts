import type { DashboardData, Transaction, User, ApiErrorBody } from './types';
import { ApiError } from './types';

export { ApiError } from './types';

// In development Vite proxies /api to the Node backend (see vite.config.ts).
// Deployments that serve the frontend and backend on different origins can
// set VITE_API_URL, e.g. https://api.example.com/api.
const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

type RequestOptions = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

const parseResponse = async (response: Response): Promise<unknown> => {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const request = async <T = unknown>(path: string, options: RequestOptions = {}): Promise<T> => {
  const { method = 'GET', body, headers = {}, signal } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const response = await fetch(`${API_URL}${path}`, {
    method,
    credentials: 'include',
    headers: {
      // Required by the backend's CSRF guard for browser state changes.
      'X-Requested-With': 'XMLHttpRequest',
      ...(body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body:
      body && !isFormData && typeof body !== 'string'
        ? JSON.stringify(body)
        : (body as BodyInit | undefined),
    signal,
  });

  const data = await parseResponse(response);
  if (!response.ok) {
    const errorBody = (data || {}) as ApiErrorBody;
    const message =
      errorBody.error || errorBody.message || errorBody.details || `Request failed (${response.status})`;
    throw new ApiError(message, response.status, errorBody);
  }
  return data as T;
};

export const getCurrentUser = ({ signal }: { signal?: AbortSignal } = {}) =>
  request<User>('/auth/me', { signal });

export const getMe = getCurrentUser;

export const loginUser = (email: string, password: string) =>
  request<User>('/auth/login', { method: 'POST', body: { email, password } });

export const loginRequest = loginUser;

export const registerUser = (name: string, email: string, password: string) =>
  request<User>('/auth/register', { method: 'POST', body: { name, email, password } });

export const registerRequest = registerUser;

export const logoutUser = () => request('/auth/logout', { method: 'POST' });

export const logoutRequest = logoutUser;

export const uploadStatement = (file: File, password?: string) => {
  const formData = new FormData();
  formData.append('file', file);
  if (password) {
    formData.append('password', password);
  }
  return request('/upload-statement', { method: 'POST', body: formData });
};

export const getTransactions = (params?: { month?: string; signal?: AbortSignal }) => {
  const query = params?.month ? `?month=${encodeURIComponent(params.month)}` : '';
  return request<Transaction[]>(`/transactions${query}`, { signal: params?.signal });
};

export const clearAllTransactions = () =>
  request<{ code: number; message: string }>('/transactions', { method: 'DELETE' });

export const updateTransactionCategory = (id: string, category: string) =>
  request(`/transaction/${id}/category`, {
    method: 'PUT',
    body: { category },
  });

export const recategorizeTransactions = ({ mode }: { mode?: 'preview' | 'apply' } = { mode: 'preview' }) =>
  request('/transactions/recategorize', {
    method: 'POST',
    body: { mode },
  });

export const bulkUpdateTransactionCategory = (ids: string[], category: string) =>
  request('/transactions/bulk-category', {
    method: 'PUT',
    body: { ids, category },
  });

export const getDashboardData = ({ signal }: { signal?: AbortSignal } = {}) =>
  request<DashboardData>('/dashboard', { signal });
