import * as SecureStore from "expo-secure-store";
import { resolveApiUrl } from "./config";

const TOKEN_KEY = "expenseai_token";
const REQUEST_TIMEOUT_MS = 45000;

let apiUrlCache = null;
let onUnauthorized = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export function getApiUrl() {
  if (!apiUrlCache) {
    apiUrlCache = resolveApiUrl();
  }
  return apiUrlCache;
}

export async function getToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function setToken(token) {
  if (!token) {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

function parseErrorMessage(data, status) {
  if (typeof data === "string" && data.trim()) return data.trim().slice(0, 240);
  if (data?.error) return String(data.error);
  if (data?.message) return String(data.message);
  if (status === 401) return "Session expired. Please sign in again.";
  if (status === 413) return "File is too large (max 15 MB).";
  if (status >= 500) return "Server error. Try again in a moment.";
  return `Request failed (${status})`;
}

async function request(path, { method = "GET", body, token, isFormData = false, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  const headers = {
    "X-Client": "mobile",
    "X-Requested-With": "XMLHttpRequest",
    Accept: "application/json",
  };

  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const authToken = token || (await getToken());
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(`${getApiUrl()}${path}`, {
      method,
      headers,
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") {
      throw Object.assign(new Error("Request timed out. Check your connection and API URL."), {
        status: 0,
      });
    }
    throw Object.assign(
      new Error("Cannot reach the API. Is the backend running and reachable from this device?"),
      { status: 0, cause: err },
    );
  } finally {
    clearTimeout(timer);
  }

  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const isCsv = contentType.includes("text/csv");
  const data = isJson
    ? await response.json().catch(() => ({}))
    : isCsv || contentType.startsWith("text/")
      ? await response.text()
      : await response.text();

  if (!response.ok) {
    const message = parseErrorMessage(data, response.status);
    // Some endpoints reuse 401 for wrong passwords / locked PDFs — not session expiry.
    const credentialChallenge =
      /password|credentials|unauthorized password/i.test(message) &&
      !/session|token|authorized, no token|not authorized, token/i.test(message);
    if (response.status === 401 && onUnauthorized && !credentialChallenge) {
      onUnauthorized();
    }
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export function login(email, password) {
  return request("/auth/login", { method: "POST", body: { email, password } });
}

export function register(name, email, password, acceptPrivacy = true) {
  return request("/auth/register", {
    method: "POST",
    body: { name, email, password, acceptPrivacy },
  });
}

export function getMe() {
  return request("/auth/me");
}

export function getDashboard() {
  return request("/dashboard");
}

export function getTransactions(month) {
  const query = month ? `?month=${encodeURIComponent(month)}` : "";
  return request(`/transactions${query}`);
}

export function updateCategory(id, category) {
  return request(`/transaction/${id}/category`, {
    method: "PUT",
    body: { category },
  });
}

export function updatePreferences(body) {
  return request("/auth/preferences", { method: "PATCH", body });
}

export function registerPushToken(token, platform = "android") {
  return request("/auth/push-token", {
    method: "POST",
    body: { token, platform },
  });
}

export function changePassword(currentPassword, newPassword) {
  return request("/auth/change-password", {
    method: "POST",
    body: { currentPassword, newPassword },
  });
}

export function deleteAccount(password) {
  return request("/auth/account", {
    method: "DELETE",
    body: { password },
  });
}

export function exportTransactionsCsv() {
  return request("/transactions/export");
}

export async function uploadStatement(fileAsset, password = "") {
  const formData = new FormData();
  formData.append("file", {
    uri: fileAsset.uri,
    name: fileAsset.name || "statement.pdf",
    type: fileAsset.mimeType || "application/pdf",
  });
  if (password) {
    formData.append("password", password);
  }

  return request("/upload-statement", {
    method: "POST",
    body: formData,
    isFormData: true,
    timeoutMs: 120000,
  });
}

export function logoutRemote() {
  return request("/auth/logout", { method: "POST" }).catch(() => null);
}
