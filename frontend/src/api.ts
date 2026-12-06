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

export const registerUser = (
  name: string,
  email: string,
  password: string,
  acceptPrivacy = false,
) =>
  request<User>('/auth/register', {
    method: 'POST',
    body: { name, email, password, acceptPrivacy },
  });

export const registerRequest = registerUser;

export const logoutUser = () => request('/auth/logout', { method: 'POST' });

export const logoutRequest = logoutUser;

export const forgotPassword = (email: string) =>
  request<{ code: number; message: string; resetToken?: string; resetPath?: string }>(
    '/auth/forgot-password',
    { method: 'POST', body: { email } },
  );

export const resetPassword = (token: string, password: string) =>
  request<{ code: number; message: string }>('/auth/reset-password', {
    method: 'POST',
    body: { token, password },
  });

export const changePassword = (currentPassword: string, newPassword: string) =>
  request<{ code: number; message: string }>('/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword },
  });

export const updatePreferences = (body: { aiEnabled?: boolean; acceptPrivacy?: boolean }) =>
  request<User>('/auth/preferences', { method: 'PATCH', body });

export const deleteAccount = (password: string) =>
  request<{ code: number; message: string }>('/auth/account', {
    method: 'DELETE',
    body: { password },
  });

export const exportTransactionsCsv = async () => {
  const response = await fetch(`${API_URL}/transactions/export`, {
    method: 'GET',
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ApiError(data.error || 'Export failed', response.status, data);
  }
  return response.blob();
};

export const uploadStatement = (file: File, password?: string) => {
  const formData = new FormData();
  formData.append('file', file);
  if (password) {
    formData.append('password', password);
  }
  return request<{
    code: number;
    message: string;
    bank?: string;
    addedCount?: number;
    skippedCount?: number;
    transactionCount?: number;
  }>('/upload-statement', { method: 'POST', body: formData });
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
