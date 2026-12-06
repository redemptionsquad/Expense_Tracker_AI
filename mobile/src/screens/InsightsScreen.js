import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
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

export default function InsightsScreen({ navigation, route }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState(route?.params?.tab === "save" ? "save" : "compare");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setError("");
    try {
      setData(await getDashboard());
    } catch (err) {
      setError(err.message || "Could not load insights");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (route?.params?.tab === "save" || route?.params?.tab === "compare") {
        setTab(route.params.tab);
      }
      setLoading(true);
      load(false);
    }, [load, route?.params?.tab]),
  );

  const months = data?.monthlyData || [];
  const comparison = data?.comparison;
  const tips = data?.savingsTips || [];
  const potential = data?.potentialMonthlySavings || 0;
  const tipProfile = data?.tipProfile;

  const sideBySide = useMemo(() => {
    if (!comparison?.hasComparison || months.length < 2) return null;
    const current = months[months.length - 1];
    const previous = months[months.length - 2];
    return { current, previous };
  }, [comparison, months]);

  if (loading && !data) return <LoadingBlock />;

  const empty = months.length === 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 48 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.stamp} />
      }
    >
      <Heading>Insights</Heading>
      <Subheading>Compare months and get plain-rupee ideas to save</Subheading>
      <ErrorText>{error}</ErrorText>

      {empty ? (
        <EmptyState
          title="Need statement data first"
          body="Import at least one month. Two months unlock Compare + smarter save tips."
          actionLabel="Import statement"
          onAction={() => navigation.navigate("Upload")}
        />
      ) : (
        <>
          <View style={styles.segment}>
            <SegButton label="Compare" active={tab === "compare"} onPress={() => setTab("compare")} />
            <SegButton label="How to save" active={tab === "save"} onPress={() => setTab("save")} />
          </View>

          {tab === "compare" ? (
            <ComparePanel comparison={comparison} sideBySide={sideBySide} />
          ) : (
            <SavePanel
              tips={tips}
              potential={potential}
              tipProfile={tipProfile}
              navigation={navigation}
            />
          )}
        </>
      )}
    </ScrollView>
  );
}

function SegButton({ label, active, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.segBtn, active && styles.segBtnActive]}>
      <Text style={[styles.segText, active && styles.segTextActive]}>{label}</Text>
    </Pressable>
  );
}

function ComparePanel({ comparison, sideBySide }) {
  if (!comparison?.hasComparison || !sideBySide) {
    return (
      <Card>
        <Text style={typography.section}>Need one more month</Text>
        <Text style={[typography.muted, { marginTop: 8 }]}>
          {comparison?.message ||
            "Upload another month’s statement to unlock side-by-side compare."}
        </Text>
      </Card>
    );
  }

  const { current, previous } = sideBySide;

  return (
    <>
      <Card style={{ marginBottom: spacing.md }}>
        <Text style={typography.section}>
          {comparison.currentMonth} vs {comparison.previousMonth}
        </Text>
        <Text style={[typography.muted, { marginTop: 4, marginBottom: spacing.md }]}>
          Same wallet, two months — what changed?
        </Text>

        <View style={styles.tableHead}>
          <Text style={[styles.colLabel, { flex: 1.2 }]}>Metric</Text>
          <Text style={styles.colLabel}>{previous.name}</Text>
          <Text style={styles.colLabel}>{current.name}</Text>
        </View>
        <CompareRow label="Income" prev={previous.income} curr={current.income} goodUp />
        <CompareRow label="Expense" prev={previous.expense} curr={current.expense} goodUp={false} />
        <CompareRow label="Balance" prev={previous.balance} curr={current.balance} goodUp />
      </Card>

      <Text style={[typography.section, { marginBottom: spacing.sm }]}>Category shifts</Text>
      {(comparison.categoryComparison || []).slice(0, 8).map((row) => (
        <View key={row.category} style={styles.shiftCard}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.shiftTitle}>{row.category}</Text>
            <Text style={typography.muted}>
              {money(row.previous)} → {money(row.current)}
            </Text>
          </View>
          <Text
            style={{
              fontWeight: "800",
              color: row.increased ? colors.debit : colors.credit,
            }}
          >
            {row.increased ? "↑" : "↓"} {money(Math.abs(row.change))}
            {"\n"}
            <Text style={{ fontSize: 12 }}>{pct(row.changePct)}</Text>
          </Text>
        </View>
      ))}
    </>
  );
}

function CompareRow({ label, prev, curr, goodUp }) {
  const delta = (Number(curr) || 0) - (Number(prev) || 0);
  const up = delta > 0;
  const good = goodUp ? up : !up;
  return (
    <View style={styles.tableRow}>
      <Text style={[styles.rowLabel, { flex: 1.2 }]}>{label}</Text>
      <Text style={styles.rowNum}>{money(prev)}</Text>
      <View style={{ flex: 1, alignItems: "flex-end" }}>
        <Text style={styles.rowNum}>{money(curr)}</Text>
        <Text style={{ fontSize: 11, fontWeight: "700", color: good ? colors.credit : colors.debit }}>
          {up ? "+" : ""}
          {money(delta)}
        </Text>
      </View>
    </View>
  );
}

function SavePanel({ tips, potential, navigation, tipProfile }) {
  return (
    <>
      <Card style={{ marginBottom: spacing.md, backgroundColor: colors.paperSunken }}>
        <Text style={typography.label}>Auto-suggested for your ledger</Text>
        <Text style={[typography.display, { color: colors.credit, marginTop: 4 }]}>
          {money(potential)}
          <Text style={[typography.muted, { fontSize: 14 }]}> / month</Text>
        </Text>
        <Text style={[typography.muted, { marginTop: 6 }]}>
          Built from your merchants, habits, and month shifts
          {tipProfile?.merchantsTracked
            ? ` · ${tipProfile.merchantsTracked} payees tracked`
            : ""}
          . No generic advice.
        </Text>
      </Card>

      {tips.map((tip) => (
        <View key={tip.id} style={styles.tipCard}>
          <View style={styles.tipHeader}>
            <Text style={styles.tipTitle}>{tip.title}</Text>
            {tip.monthlySaveEstimate > 0 ? (
              <Text style={styles.tipSave}>~{money(tip.monthlySaveEstimate)}</Text>
            ) : null}
          </View>
          <Text style={[typography.muted, { marginTop: 6 }]}>{tip.message}</Text>
          <Text style={styles.tipAction}>{tip.action}</Text>
          <View style={styles.pillRow}>
            <View style={styles.priorityPill}>
              <Text style={styles.priorityText}>{tip.priority} priority</Text>
            </View>
            <View style={[styles.priorityPill, styles.forYouPill]}>
              <Text style={[styles.priorityText, { color: colors.stampDeep }]}>
                {tip.personalized ? "for you" : "tip"} · {tip.source || "ledger"}
              </Text>
            </View>
          </View>
        </View>
      ))}

      <Pressable onPress={() => navigation.navigate("Ledger")} style={{ marginTop: spacing.md }}>
        <Text style={styles.link}>Review your transactions →</Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  segment: {
    flexDirection: "row",
    backgroundColor: colors.paperSunken,
    borderRadius: radii.md,
    padding: 4,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  segBtn: { flex: 1, paddingVertical: 10, borderRadius: radii.sm, alignItems: "center" },
  segBtnActive: { backgroundColor: colors.paperRaised },
  segText: { fontWeight: "700", color: colors.inkFaint },
  segTextActive: { color: colors.stampDeep },
  tableHead: { flexDirection: "row", marginBottom: 8 },
  colLabel: { flex: 1, ...typography.label, textAlign: "right" },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.rule,
  },
  rowLabel: { fontWeight: "700", color: colors.ink },
  rowNum: { flex: 1, textAlign: "right", fontWeight: "700", color: colors.ink },
  shiftCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.paperRaised,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  shiftTitle: { fontWeight: "800", color: colors.ink },
  tipCard: {
    backgroundColor: colors.paperRaised,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  tipHeader: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  tipTitle: { flex: 1, fontWeight: "800", color: colors.ink, fontSize: 16 },
  tipSave: { fontWeight: "800", color: colors.credit },
  tipAction: {
    marginTop: 10,
    color: colors.stampDeep,
    fontWeight: "700",
    lineHeight: 20,
  },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  priorityPill: {
    alignSelf: "flex-start",
    backgroundColor: colors.paperSunken,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  forYouPill: { backgroundColor: "#E8EEFB" },
  priorityText: { fontSize: 11, fontWeight: "700", color: colors.inkSoft, textTransform: "uppercase" },
  link: { color: colors.stampDeep, fontWeight: "700", textAlign: "center" },
});
