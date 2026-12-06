import { useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useAuth } from "../AuthContext";
import {
  changePassword,
  deleteAccount,
  exportTransactionsCsv,
  getApiUrl,
  updatePreferences,
} from "../api";
import { IS_PROD, PRIVACY_POLICY_URL } from "../config";
import { disableSpendReminders, enableSpendReminders } from "../notifications";
import {
  Button,
  Card,
  ErrorText,
  Field,
  Heading,
  Label,
  Subheading,
  SuccessText,
} from "../components/ui";
import { colors, spacing, typography } from "../theme";

export default function SettingsScreen() {
  const { user, logout, setUser } = useAuth();
  const [aiEnabled, setAiEnabled] = useState(user?.aiEnabled === true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    user?.notificationsEnabled !== false,
  );
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deletePassword, setDeletePassword] = useState("");

  async function toggleNotifications() {
    const next = !notificationsEnabled;
    setBusy("notify");
    setError("");
    setMessage("");
    try {
      if (next) {
        await enableSpendReminders();
      } else {
        await disableSpendReminders();
      }
      const updated = await updatePreferences({ notificationsEnabled: next });
      setNotificationsEnabled(updated.notificationsEnabled !== false);
      setUser(updated);
      setMessage(
        next
          ? "Reminders on: Monday check-in + monthly compare nudge."
          : "Reminders off.",
      );
    } catch (err) {
      setError(err.message || "Could not update notifications");
    } finally {
      setBusy("");
    }
  }

  async function toggleAi() {
    const next = !aiEnabled;
    setBusy("ai");
    setError("");
    setMessage("");
    try {
      const updated = await updatePreferences({ aiEnabled: next });
      setAiEnabled(updated.aiEnabled === true);
      setUser(updated);
      setMessage(
        next
          ? "AI on: unknown merchants may use LLM providers."
          : "AI off: only free local rules will categorize.",
      );
    } catch (err) {
      setError(err.message || "Could not update preference");
    } finally {
      setBusy("");
    }
  }

  async function onExport() {
    setBusy("export");
    setError("");
    setMessage("");
    try {
      const csv = await exportTransactionsCsv();
      const text = typeof csv === "string" ? csv : JSON.stringify(csv);
      const path = `${FileSystem.cacheDirectory}expenseai-export-${Date.now()}.csv`;
      await FileSystem.writeAsStringAsync(path, text, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error("Sharing is not available on this device.");
      }
      await Sharing.shareAsync(path, {
        mimeType: "text/csv",
        dialogTitle: "Export ExpenseAI CSV",
        UTI: "public.comma-separated-values-text",
      });
      setMessage("Export shared.");
    } catch (err) {
      setError(err.message || "Export failed");
    } finally {
      setBusy("");
    }
  }

  async function onChangePassword() {
    setBusy("password");
    setError("");
    setMessage("");
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Password updated.");
    } catch (err) {
      setError(err.message || "Could not change password");
    } finally {
      setBusy("");
    }
  }

  function confirmDelete() {
    Alert.alert(
      "Delete account?",
      "This permanently deletes your account and all transactions. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: onDelete,
        },
      ],
    );
  }

  async function onDelete() {
    setBusy("delete");
    setError("");
    try {
      await deleteAccount(deletePassword);
      await logout();
    } catch (err) {
      setError(err.message || "Could not delete account");
      setBusy("");
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 48 }}
    >
      <Heading>Settings</Heading>
      <Subheading>{user?.email}</Subheading>

      <ErrorText>{error}</ErrorText>
      <SuccessText>{message}</SuccessText>

      <Card style={{ marginBottom: spacing.md }}>
        <Text style={typography.section}>Push reminders</Text>
        <Text style={[typography.muted, { marginVertical: spacing.sm }]}>
          Weekly spend check-in and a monthly “compare your months” nudge. Local on-device reminders; optional Expo push token saved for later server alerts.
        </Text>
        <Button
          title={notificationsEnabled ? "Turn reminders off" : "Turn reminders on"}
          onPress={toggleNotifications}
          loading={busy === "notify"}
        />
      </Card>

      <Card style={{ marginBottom: spacing.md }}>
        <Text style={typography.section}>AI categorization</Text>
        <Text style={[typography.muted, { marginVertical: spacing.sm }]}>
          Keep this off to avoid paid AI hits. Local merchant rules handle Swiggy, Amazon, Uber, and more.
        </Text>
        <Button
          title={aiEnabled ? "Turn AI off" : "Turn AI on"}
          onPress={toggleAi}
          loading={busy === "ai"}
        />
      </Card>

      <Card style={{ marginBottom: spacing.md }}>
        <Text style={typography.section}>Export data</Text>
        <Text style={[typography.muted, { marginVertical: spacing.sm }]}>
          Download every transaction as CSV (GDPR-style portability).
        </Text>
        <Button title="Share CSV export" variant="secondary" onPress={onExport} loading={busy === "export"} />
      </Card>

      <Card style={{ marginBottom: spacing.md }}>
        <Text style={typography.section}>Change password</Text>
        <View style={{ height: spacing.sm }} />
        <Label>Current password</Label>
        <Field secureTextEntry value={currentPassword} onChangeText={setCurrentPassword} />
        <Label>New password</Label>
        <Field secureTextEntry value={newPassword} onChangeText={setNewPassword} />
        <Button
          title="Update password"
          variant="secondary"
          onPress={onChangePassword}
          loading={busy === "password"}
          disabled={!currentPassword || newPassword.length < 8}
        />
      </Card>

      <Card style={{ marginBottom: spacing.md }}>
        <Text style={typography.section}>Account</Text>
        <Text style={[typography.muted, { marginVertical: spacing.sm }]}>
          Signed in as {user?.name || "User"}
        </Text>
        <Button title="Privacy policy" variant="ghost" onPress={() => Linking.openURL(PRIVACY_POLICY_URL)} />
        <View style={{ height: spacing.sm }} />
        <Button title="Sign out" variant="secondary" onPress={() => logout()} />
      </Card>

      <Card style={{ marginBottom: spacing.md }}>
        <Text style={[typography.section, { color: colors.debit }]}>Delete account</Text>
        <Text style={[typography.muted, { marginVertical: spacing.sm }]}>
          Permanently erase your account and ledger.
        </Text>
        <Label>Confirm with password</Label>
        <Field secureTextEntry value={deletePassword} onChangeText={setDeletePassword} />
        <Button
          title="Delete my account"
          variant="danger"
          onPress={confirmDelete}
          loading={busy === "delete"}
          disabled={!deletePassword}
        />
      </Card>

      <Text style={[typography.muted, { textAlign: "center" }]}>
        Env: {IS_PROD ? "production" : "development"} · API: {safeHost(getApiUrl())}
      </Text>
    </ScrollView>
  );
}

function safeHost(url) {
  try {
    return new URL(url).host;
  } catch {
    return "invalid-api-url";
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
});
