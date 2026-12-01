// In development Vite proxies /api to the Node backend (see vite.config.js).
// Deployments that serve the frontend and backend on different origins can
// set VITE_API_URL, e.g. https://api.example.com/api.
const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.response = { status, data };
  }
}

const parseResponse = async (response) => {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const request = async (path, { method = 'GET', body, headers = {}, signal } = {}) => {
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
    body: body && !isFormData && typeof body !== 'string' ? JSON.stringify(body) : body,
    signal,
  });

  const data = await parseResponse(response);
  if (!response.ok) {
    const message =
      data?.error || data?.message || data?.details || `Request failed (${response.status})`;
    throw new ApiError(message, response.status, data);
  }
  return data;
};

export const getCurrentUser = ({ signal } = {}) => request('/auth/me', { signal });

export const loginUser = (email, password) =>
  request('/auth/login', { method: 'POST', body: { email, password } });

export const registerUser = (name, email, password) =>
  request('/auth/register', { method: 'POST', body: { name, email, password } });

export const logoutUser = () => request('/auth/logout', { method: 'POST' });

export const uploadStatement = (file, password) => {
  const formData = new FormData();
  formData.append('file', file);
  if (password) {
    formData.append('password', password);
  }
  return request('/upload-statement', { method: 'POST', body: formData });
};

export const getTransactions = ({ signal } = {}) => request('/transactions', { signal });

export const updateTransactionCategory = (id, category) =>
  request(`/transaction/${id}/category`, {
    method: 'PUT',
    body: { category },
  });

export const recategorizeTransactions = ({ mode } = { mode: 'preview' }) =>
  request('/transactions/recategorize', {
    method: 'POST',
    body: { mode },
  });

export const bulkUpdateTransactionCategory = (ids, category) =>
  request('/transactions/bulk-category', {
    method: 'PUT',
    body: { ids, category },
  });

export const getDashboardData = ({ signal } = {}) => request('/dashboard', { signal });
