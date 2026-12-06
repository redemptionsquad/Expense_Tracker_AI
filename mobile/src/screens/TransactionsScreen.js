import { useCallback, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { getTransactions, updateCategory } from "../api";
import { CATEGORIES } from "../constants/categories";
import {
  ErrorText,
  Heading,
  LoadingBlock,
  Subheading,
} from "../components/ui";
import { money, shortDate } from "../utils/format";
import { colors, radii, spacing, typography } from "../theme";

export default function TransactionsScreen() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setError("");
    try {
      const data = await getTransactions();
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Could not load transactions");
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

  const countLabel = useMemo(() => `${rows.length} stored transactions`, [rows.length]);

  async function onPickCategory(category) {
    if (!editing) return;
    setSaving(true);
    setError("");
    try {
      await updateCategory(editing._id, category);
      setRows((prev) =>
        prev.map((row) => (row._id === editing._id ? { ...row, category } : row)),
      );
      setEditing(null);
    } catch (err) {
      setError(err.message || "Could not update category");
    } finally {
      setSaving(false);
    }
  }

  if (loading && rows.length === 0) return <LoadingBlock />;

  return (
    <View style={styles.container}>
      <Heading>Ledger</Heading>
      <Subheading>{countLabel}</Subheading>
      <ErrorText>{error}</ErrorText>

      <FlatList
        data={rows}
        keyExtractor={(item) => String(item._id)}
        initialNumToRender={16}
        maxToRenderPerBatch={20}
        windowSize={8}
        removeClippedSubviews
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.stamp} />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>No transactions yet. Import a statement first.</Text>
        }
        renderItem={({ item }) => {
          const amount = Number(item.amount) || 0;
          return (
            <Pressable style={styles.card} onPress={() => setEditing(item)}>
              <View style={styles.row}>
                <Text style={styles.desc} numberOfLines={2}>
                  {item.description}
                </Text>
                <Text style={[styles.amount, { color: amount < 0 ? colors.debit : colors.credit }]}>
                  {money(amount, { signed: true })}
                </Text>
              </View>
              <Text style={styles.meta}>
                {shortDate(item.date)} · {item.category || "Others"} · tap to recategorize
              </Text>
            </Pressable>
          );
        }}
      />

      <Modal visible={!!editing} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={typography.title}>Set category</Text>
            <Text style={[typography.muted, { marginBottom: spacing.md }]} numberOfLines={2}>
              {editing?.description}
            </Text>
            <FlatList
              data={CATEGORIES}
              keyExtractor={(item) => item}
              style={{ maxHeight: 360 }}
              renderItem={({ item }) => (
                <Pressable
                  style={[
                    styles.catOption,
                    editing?.category === item && styles.catOptionActive,
                  ]}
                  disabled={saving}
                  onPress={() => onPickCategory(item)}
                >
                  <Text
                    style={[
                      styles.catOptionText,
                      editing?.category === item && { color: colors.stampDeep },
                    ]}
                  >
                    {item}
                  </Text>
                </Pressable>
              )}
            />
            <Pressable onPress={() => setEditing(null)} style={{ marginTop: spacing.md }}>
              <Text style={styles.cancel}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper, padding: spacing.lg },
  card: {
    backgroundColor: colors.paperRaised,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  desc: { flex: 1, fontWeight: "700", color: colors.ink },
  amount: { fontWeight: "800" },
  meta: { marginTop: 6, color: colors.inkFaint, fontSize: 12 },
  empty: { marginTop: 40, textAlign: "center", color: colors.inkSoft },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: colors.paperRaised,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing.lg,
    maxHeight: "80%",
  },
  catOption: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  catOptionActive: {
    backgroundColor: colors.paperSunken,
  },
  catOptionText: {
    color: colors.ink,
    fontWeight: "600",
  },
  cancel: {
    textAlign: "center",
    color: colors.stampDeep,
    fontWeight: "700",
    paddingVertical: 8,
  },
});
