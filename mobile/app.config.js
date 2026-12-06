/**
 * Expo config — use EXPO_PUBLIC_API_URL for production HTTPS API.
 * EAS production profile sets APP_ENV=production and refuses cleartext HTTP.
 */
const APP_ENV = process.env.APP_ENV || process.env.EXPO_PUBLIC_APP_ENV || "development";
const isProd = APP_ENV === "production";

const apiUrl = (
  process.env.EXPO_PUBLIC_API_URL ||
  (isProd ? "" : "http://10.0.2.2:8000/api")
).replace(/\/+$/, "");

const privacyPolicyUrl =
  process.env.EXPO_PUBLIC_PRIVACY_URL || "https://expenseai.example.com/privacy";

if (isProd && !/^https:\/\//i.test(apiUrl)) {
  console.warn(
    "[ExpenseAI] APP_ENV=production but EXPO_PUBLIC_API_URL is missing or not https. EAS build will fail at runtime until set.",
  );
}

export default {
  expo: {
    name: "ExpenseAI",
    slug: "expenseai",
    version: "1.0.0",
    orientation: "portrait",
    userInterfaceStyle: "light",
    icon: "./assets/icon.png",
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#DFE1D7",
    },
    android: {
      package: "com.expenseai.app",
      versionCode: 1,
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#203FB8",
      },
      // Cleartext only for local/dev. Production Play builds must use HTTPS.
      usesCleartextTraffic: !isProd,
      permissions: [
        "READ_EXTERNAL_STORAGE",
        "WRITE_EXTERNAL_STORAGE",
        "RECEIVE_BOOT_COMPLETED",
        "VIBRATE",
        "POST_NOTIFICATIONS",
      ],
    },
    ios: {
      bundleIdentifier: "com.expenseai.app",
      supportsTablet: true,
      infoPlist: {
        NSAppTransportSecurity: isProd
          ? undefined
          : { NSAllowsArbitraryLoads: true },
        UIBackgroundModes: ["remote-notification"],
      },
    },
    plugins: [
      "expo-secure-store",
      "expo-document-picker",
      "expo-sharing",
      [
        "expo-notifications",
        {
          color: "#203FB8",
          defaultChannel: "spend-reminders",
        },
      ],
    ],
    extra: {
      appEnv: APP_ENV,
      apiUrl,
      privacyPolicyUrl,
      eas: {
        projectId: process.env.EAS_PROJECT_ID || "replace-after-eas-init",
      },
    },
  },
};
