import axios from 'axios';

const API_URL = '/api';

// Configure axios to include cookies with requests
axios.defaults.withCredentials = true;

export const uploadStatement = (file, password) => {
  const formData = new FormData();
  formData.append('file', file);
  if (password) {
    formData.append('password', password);
  }
  console.log(formData, "formData")
  return axios.post(`${API_URL}/upload-statement`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
};

export const getTransactions = (signal) => {
  return axios.get(`${API_URL}/transactions`, { signal });
};

export const updateTransactionCategory = (id, category) => {
  return axios.put(`${API_URL}/transaction/${id}/category`, { category });
};

export const getDashboardData = (signal) => {
  return axios.get(`${API_URL}/dashboard`, { signal });
};
