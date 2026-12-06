import Constants from "expo-constants";
import { Platform } from "react-native";

const extra = Constants.expoConfig?.extra || {};

export const APP_ENV = extra.appEnv || process.env.APP_ENV || "development";
export const IS_PROD = APP_ENV === "production";

const emulatorFallback =
  Platform.OS === "android" ? "http://10.0.2.2:8000/api" : "http://127.0.0.1:8000/api";

/**
 * Production builds must ship with EXPO_PUBLIC_API_URL=https://…/api
 * (set in EAS secrets / eas.json env). Localhost is refused in production.
 */
export function resolveApiUrl() {
  const raw = (
    process.env.EXPO_PUBLIC_API_URL ||
    extra.apiUrl ||
    emulatorFallback
  )
    .trim()
    .replace(/\/+$/, "");

  if (IS_PROD) {
    const lower = raw.toLowerCase();
    if (!lower.startsWith("https://")) {
      throw new Error(
        "Production builds require EXPO_PUBLIC_API_URL to be an https:// API ending in /api",
      );
    }
    if (/localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\./.test(lower)) {
      throw new Error(
        "Production API URL cannot point at a local/private host. Use your public HTTPS API.",
      );
    }
  }

  return raw;
}

export const PRIVACY_POLICY_URL =
  extra.privacyPolicyUrl ||
  process.env.EXPO_PUBLIC_PRIVACY_URL ||
  "https://expenseai.example.com/privacy";
