const API_URL = 'http://localhost:8000/api';

const customFetch = async (url, options = {}) => {
  options.credentials = 'include';
  const response = await fetch(url, options);
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error = new Error(errorData.message || errorData.error || errorData.details || 'API Error');
    error.response = { status: response.status, data: errorData };
    throw error;
  }
  return response.json(); 
};

export const uploadStatement = (file, password) => {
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

export const getTransactions = ({ signal } = {}) => {
  return customFetch(`${API_URL}/transactions`, { signal });
};

export const updateTransactionCategory = (id, category) => {
  return customFetch(`${API_URL}/transaction/${id}/category`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category }),
  });
};

export const getDashboardData = ({ signal } = {}) => {
  return customFetch(`${API_URL}/dashboard`, { signal });
};
