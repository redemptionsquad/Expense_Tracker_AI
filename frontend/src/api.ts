import type { DashboardData, Transaction, ApiErrorBody } from './types';
import { ApiError } from './types';

const API_URL = '/api';

type FetchOptions = RequestInit & { signal?: AbortSignal };

export const customFetch = async <T = unknown>(
  url: string,
  options: FetchOptions = {}
): Promise<T> => {
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
  });

  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({}))) as ApiErrorBody;
    throw new ApiError(
      errorData.message || errorData.error || errorData.details || 'API Error',
      response.status,
      errorData
    );
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : {}) as T;
};

export const uploadStatement = (file: File, password?: string) => {
  const formData = new FormData();
  formData.append('file', file);
  if (password) {
    formData.append('password', password);
  }
  return customFetch(`${API_URL}/upload-statement`, {
    method: 'POST',
    body: formData,
  });
};

export const getTransactions = (params?: { month?: string; signal?: AbortSignal }) => {
  const query = params?.month ? `?month=${encodeURIComponent(params.month)}` : '';
  return customFetch<Transaction[]>(`${API_URL}/transactions${query}`, { signal: params?.signal });
};

export const clearAllTransactions = () => {
  return customFetch<{ code: number; message: string }>(`${API_URL}/transactions`, {
    method: 'DELETE',
  });
};

export const updateTransactionCategory = (id: string, category: string) => {
  return customFetch(`${API_URL}/transaction/${id}/category`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category }),
  });
};

export const getDashboardData = ({ signal }: { signal?: AbortSignal } = {}) => {
  return customFetch<DashboardData>(`${API_URL}/dashboard`, { signal });
};

export const getMe = ({ signal }: { signal?: AbortSignal } = {}) => {
  return customFetch(`${API_URL}/auth/me`, { signal });
};

export const loginRequest = (email: string, password: string) => {
  return customFetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
};

export const registerRequest = (name: string, email: string, password: string) => {
  return customFetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
};

export const logoutRequest = () => {
  return customFetch(`${API_URL}/auth/logout`, { method: 'POST' });
};
