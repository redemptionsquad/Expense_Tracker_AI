import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { registerPushToken } from "./api";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const WEEKLY_ID = "expenseai-weekly-checkin";
const MONTHLY_ID = "expenseai-monthly-compare";

async function ensurePermissions() {
  if (!Device.isDevice && Platform.OS === "ios") {
    // Simulator often cannot register for remote push; local still works on Android emulator.
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }
  const asked = await Notifications.requestPermissionsAsync();
  return (
    asked.granted || asked.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  );
}

export async function enableSpendReminders() {
  const ok = await ensurePermissions();
  if (!ok) {
    throw new Error("Notification permission denied. Enable it in system settings.");
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("spend-reminders", {
      name: "Spend reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  // Cancel previous schedules so toggles stay idempotent.
  await Notifications.cancelScheduledNotificationAsync(WEEKLY_ID).catch(() => null);
  await Notifications.cancelScheduledNotificationAsync(MONTHLY_ID).catch(() => null);

  await Notifications.scheduleNotificationAsync({
    identifier: WEEKLY_ID,
    content: {
      title: "Weekly money check-in",
      body: "Open ExpenseAI → Insights to see what rose vs last month and how to save.",
      data: { screen: "Insights" },
      sound: false,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: 2, // Monday
      hour: 9,
      minute: 30,
      channelId: Platform.OS === "android" ? "spend-reminders" : undefined,
    },
  });

  await Notifications.scheduleNotificationAsync({
    identifier: MONTHLY_ID,
    content: {
      title: "Month compare ready?",
      body: "Import this month’s statement, then check Compare + Save tips.",
      data: { screen: "Insights" },
      sound: false,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
      day: 2,
      hour: 10,
      minute: 0,
      channelId: Platform.OS === "android" ? "spend-reminders" : undefined,
    },
  });

  // Best-effort remote token for future server pushes (upload alerts, etc.).
  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ||
      Constants.easConfig?.projectId;
    if (projectId && projectId !== "replace-after-eas-init" && Device.isDevice) {
      const push = await Notifications.getExpoPushTokenAsync({ projectId });
      if (push?.data) {
        await registerPushToken(push.data, Platform.OS);
      }
    }
  } catch {
    // Local reminders still work without EAS project / remote token.
  }

  return true;
}

export async function disableSpendReminders() {
  await Notifications.cancelScheduledNotificationAsync(WEEKLY_ID).catch(() => null);
  await Notifications.cancelScheduledNotificationAsync(MONTHLY_ID).catch(() => null);
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => null);
}

export async function notifyAfterUpload({ addedCount = 0, skippedCount = 0 } = {}) {
  const ok = await Notifications.getPermissionsAsync();
  if (!ok.granted) return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Statement imported",
      body:
        addedCount > 0
          ? `${addedCount} new rows added${skippedCount ? `, ${skippedCount} duplicates skipped` : ""}. Check Insights for save tips.`
          : "No new rows — duplicates were skipped. Open Insights anytime.",
      data: { screen: "Insights" },
    },
    trigger: null,
  });
}
