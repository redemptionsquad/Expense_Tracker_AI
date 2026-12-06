import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { colors, radii, shadow, spacing, typography } from "../theme";

export function Screen({ children, style }) {
  return <View style={[styles.screen, style]}>{children}</View>;
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Heading({ children, style }) {
  return <Text style={[typography.display, style]}>{children}</Text>;
}

export function Subheading({ children, style }) {
  return <Text style={[typography.muted, { marginTop: 4, marginBottom: spacing.lg }, style]}>{children}</Text>;
}

export function Label({ children }) {
  return <Text style={[typography.label, { marginBottom: 6 }]}>{children}</Text>;
}

export function Field({ style, ...props }) {
  return (
    <TextInput
      placeholderTextColor={colors.inkFaint}
      style={[styles.input, style]}
      {...props}
    />
  );
}

export function Button({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = "primary",
  style,
}) {
  const isGhost = variant === "ghost";
  const isDanger = variant === "danger";
  const isSecondary = variant === "secondary";

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        isGhost && styles.buttonGhost,
        isDanger && styles.buttonDanger,
        isSecondary && styles.buttonSecondary,
        (disabled || loading) && styles.buttonDisabled,
        pressed && !disabled && { opacity: 0.88 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isGhost ? colors.stamp : colors.white} />
      ) : (
        <Text
          style={[
            styles.buttonText,
            isGhost && { color: colors.stampDeep },
            isSecondary && { color: colors.ink },
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function ErrorText({ children }) {
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

export function SuccessText({ children }) {
  if (!children) return null;
  return <Text style={styles.success}>{children}</Text>;
}

export function LoadingBlock() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.stamp} />
    </View>
  );
}

export function EmptyState({ title, body, actionLabel, onAction }) {
  return (
    <Card>
      <Text style={typography.title}>{title}</Text>
      {body ? <Text style={[typography.muted, { marginTop: 8 }]}>{body}</Text> : null}
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} style={{ marginTop: spacing.lg }} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  card: {
    backgroundColor: colors.paperRaised,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.rule,
    padding: spacing.lg,
    ...shadow.card,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: spacing.md,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.paperSunken,
  },
  button: {
    backgroundColor: colors.stamp,
    borderRadius: radii.md,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonSecondary: {
    backgroundColor: colors.paperSunken,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  buttonGhost: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: colors.ruleStrong,
  },
  buttonDanger: {
    backgroundColor: colors.debit,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonText: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 15,
  },
  error: {
    color: colors.debit,
    marginBottom: spacing.sm,
    fontWeight: "600",
  },
  success: {
    color: colors.credit,
    marginBottom: spacing.sm,
    fontWeight: "600",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paper,
  },
});
