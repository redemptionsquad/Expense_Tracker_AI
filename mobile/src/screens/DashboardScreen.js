import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { getDashboard } from "../api";
import {
  Card,
  EmptyState,
  ErrorText,
  Heading,
  LoadingBlock,
  Subheading,
} from "../components/ui";
import { money, pct } from "../utils/format";
import { colors, radii, spacing, typography } from "../theme";

export default function DashboardScreen({ navigation }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setError("");
    try {
      setData(await getDashboard());
    } catch (err) {
      setError(err.message || "Could not load dashboard");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load(false);
    }, [load]),
  );

  if (loading && !data) return <LoadingBlock />;

  const income = data?.totalIncome || 0;
  const expense = data?.totalExpense || 0;
  const balance = income - expense;
  const months = data?.monthlyData || data?.months || [];
  const empty = months.length === 0;
  const comparison = data?.comparison;
  const topTip = (data?.savingsTips || [])[0];
  const potential = data?.potentialMonthlySavings || 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.stamp} />
      }
    >
      <Heading>Home</Heading>
      <Subheading>3 steps: Import → Compare → Follow one save tip</Subheading>
      <ErrorText>{error}</ErrorText>

      <View style={styles.actions}>
        <QuickAction label="1. Import" onPress={() => navigation.navigate("Upload")} />
        <QuickAction label="2. Compare" onPress={() => navigation.navigate("Insights", { tab: "compare" })} />
        <QuickAction label="3. Save tips" onPress={() => navigation.navigate("Insights", { tab: "save" })} />
      </View>

      {empty ? (
        <EmptyState
          title="Start with one statement"
          body="Pick a bank PDF or CSV. We keep history forever and never wipe old months."
          actionLabel="Import statement"
          onAction={() => navigation.navigate("Upload")}
        />
      ) : (
        <>
          <View style={styles.kpiRow}>
            <Kpi label="Net" value={money(balance)} />
            <Kpi label="In" value={money(income)} tone="credit" />
            <Kpi label="Out" value={money(expense)} tone="debit" />
          </View>

          {comparison?.hasComparison ? (
            <Pressable onPress={() => navigation.navigate("Insights")}>
              <Card style={{ marginBottom: spacing.md }}>
                <Text style={typography.section}>vs last month</Text>
                <Text style={[typography.muted, { marginTop: 4, marginBottom: spacing.sm }]}>
                  {comparison.currentMonth} · tap for full compare
                </Text>
                <Text
                  style={{
                    fontWeight: "800",
                    fontSize: 16,
                    color: comparison.expenseChange > 0 ? colors.debit : colors.credit,
                  }}
                >
                  Expense {comparison.expenseChange > 0 ? "up" : "down"}{" "}
                  {money(Math.abs(comparison.expenseChange))} ({pct(comparison.expenseChangePct)})
                </Text>
              </Card>
            </Pressable>
          ) : (
            <Card style={{ marginBottom: spacing.md }}>
              <Text style={typography.section}>Compare unlocks next</Text>
              <Text style={[typography.muted, { marginTop: 6 }]}>
                Import one more month to see side-by-side income, expense, and category shifts.
              </Text>
            </Card>
          )}

          {topTip ? (
            <Pressable onPress={() => navigation.navigate("Insights", { tab: "save" })}>
              <Card style={{ marginBottom: spacing.md, backgroundColor: colors.paperSunken }}>
                <Text style={typography.label}>Auto tip for you</Text>
                <Text style={[typography.section, { marginTop: 6 }]}>{topTip.title}</Text>
                <Text style={[typography.muted, { marginTop: 6 }]} numberOfLines={3}>
                  {topTip.message}
                </Text>
                {topTip.action ? (
                  <Text style={{ marginTop: 8, fontWeight: "700", color: colors.stampDeep }} numberOfLines={2}>
                    {topTip.action}
                  </Text>
                ) : null}
                {potential > 0 ? (
                  <Text style={{ marginTop: 10, fontWeight: "800", color: colors.credit }}>
                    Up to ~{money(potential)} / month from your patterns →
                  </Text>
                ) : (
                  <Text style={{ marginTop: 10, fontWeight: "700", color: colors.stampDeep }}>
                    See all personalized tips →
                  </Text>
                )}
              </Card>
            </Pressable>
          ) : null}

          <Text style={[typography.section, { marginBottom: spacing.sm }]}>Top spends</Text>
          {(data?.categoryData || []).slice(0, 4).map((item) => (
            <View key={item.name} style={styles.row}>
              <Text style={styles.rowTitle}>{item.name}</Text>
              <Text style={styles.rowValue}>{money(item.value)}</Text>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

function QuickAction({ label, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.quick}>
      <Text style={styles.quickText}>{label}</Text>
    </Pressable>
  );
}

function Kpi({ label, value, tone }) {
  const color =
    tone === "credit" ? colors.credit : tone === "debit" ? colors.debit : colors.ink;
  return (
    <View style={styles.kpi}>
      <Text style={typography.label}>{label}</Text>
      <Text style={[styles.kpiValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  actions: { flexDirection: "row", gap: 8, marginBottom: spacing.lg },
  quick: {
    flex: 1,
    backgroundColor: colors.stamp,
    borderRadius: radii.md,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
  },
  quickText: { color: colors.white, fontWeight: "800", fontSize: 12, textAlign: "center" },
  kpiRow: { flexDirection: "row", gap: 8, marginBottom: spacing.md },
  kpi: {
    flex: 1,
    backgroundColor: colors.paperRaised,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  kpiValue: { marginTop: 6, fontSize: 15, fontWeight: "800" },
  row: {
    backgroundColor: colors.paperRaised,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.rule,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  rowTitle: { color: colors.ink, fontWeight: "600", flex: 1, marginRight: 8 },
  rowValue: { color: colors.ink, fontWeight: "800" },
});
