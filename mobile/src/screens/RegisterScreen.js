import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../AuthContext";
import { PRIVACY_POLICY_URL } from "../config";
import { Button, Card, ErrorText, Field, Label } from "../components/ui";
import { colors, spacing, typography } from "../theme";

export default function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit() {
    setError("");
    if (!name.trim() || !email.trim() || !password) {
      setError("Name, email, and password are required.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      await register(name.trim(), email.trim(), password);
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Card>
        <Text style={typography.title}>Create account</Text>
        <Text style={[typography.muted, { marginBottom: spacing.lg, marginTop: 4 }]}>
          Privacy-first ledger. AI is off until you turn it on.
        </Text>

        <Label>Name</Label>
        <Field value={name} onChangeText={setName} placeholder="Your name" autoComplete="name" />

        <Label>Email</Label>
        <Field
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
        />

        <Label>Password</Label>
        <Field
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          placeholder="Min 8 characters"
          autoComplete="new-password"
        />

        <Text style={[typography.muted, { marginBottom: spacing.md }]}>
          By creating an account you accept our{" "}
          <Text style={styles.linkInline} onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}>
            privacy policy
          </Text>
          .
        </Text>

        <ErrorText>{error}</ErrorText>
        <Button title="Create account" onPress={onSubmit} loading={busy} />

        <Pressable onPress={() => navigation.goBack()} style={{ marginTop: spacing.lg }}>
          <Text style={styles.link}>Already have an account? Sign in</Text>
        </Pressable>
      </Card>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.paper,
    justifyContent: "center",
    padding: spacing.lg,
  },
  link: {
    textAlign: "center",
    color: colors.stampDeep,
    fontWeight: "700",
  },
  linkInline: {
    color: colors.stampDeep,
    fontWeight: "700",
  },
});
