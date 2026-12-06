import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../AuthContext";
import { Button, Card, ErrorText, Field, Label } from "../components/ui";
import { colors, spacing, typography } from "../theme";

export default function LoginScreen({ navigation }) {
  const { login, bootError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit() {
    setError("");
    if (!email.trim() || !password) {
      setError("Email and password are required.");
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.brand}>
        <Text style={styles.brandMark}>ExpenseAI</Text>
        <Text style={styles.brandLine}>Indian bank statements → permanent ledger</Text>
      </View>

      <Card>
        <Text style={typography.title}>Sign in</Text>
        <Text style={[typography.muted, { marginBottom: spacing.lg, marginTop: 4 }]}>
          AI stays off by default. Uploads merge; nothing is wiped.
        </Text>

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
          autoComplete="password"
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
        />

        <ErrorText>{error || bootError}</ErrorText>
        <Button title="Open ledger" onPress={onSubmit} loading={busy} />

        <Pressable onPress={() => navigation.navigate("Register")} style={{ marginTop: spacing.lg }}>
          <Text style={styles.link}>Create account</Text>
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
  brand: {
    marginBottom: spacing.xl,
  },
  brandMark: {
    ...typography.display,
    color: colors.stampDeep,
  },
  brandLine: {
    ...typography.muted,
    marginTop: 6,
  },
  link: {
    textAlign: "center",
    color: colors.stampDeep,
    fontWeight: "700",
  },
});
