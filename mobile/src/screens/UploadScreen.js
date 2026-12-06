import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { uploadStatement } from "../api";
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
import { notifyAfterUpload } from "../notifications";
import { colors, radii, spacing, typography } from "../theme";

export default function UploadScreen() {
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function pickFile() {
    setError("");
    setMessage("");
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          "application/pdf",
          "text/csv",
          "application/vnd.ms-excel",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "*/*",
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      if (asset.size && asset.size > 15 * 1024 * 1024) {
        setError("File is too large (max 15 MB).");
        return;
      }
      setFile(asset);
    } catch (err) {
      setError(err.message || "Could not open file picker");
    }
  }

  async function onUpload() {
    if (!file) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await uploadStatement(file, password);
      setMessage(
        result.message ||
          `Imported ${result.addedCount ?? 0} new · ${result.skippedCount ?? 0} duplicates skipped`,
      );
      setFile(null);
      setPassword("");
      notifyAfterUpload({
        addedCount: result.addedCount || 0,
        skippedCount: result.skippedCount || 0,
      }).catch(() => null);
    } catch (err) {
      if (err.status === 401 && /password/i.test(err.message || "")) {
        setError("PDF is password-protected. Enter the statement password and retry.");
      } else {
        setError(err.message || "Upload failed");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Heading>Import</Heading>
      <Subheading>New rows merge into your permanent ledger. Duplicates are skipped.</Subheading>

      <Card>
        <Text style={[typography.muted, { marginBottom: spacing.md }]}>
          Banks: HDFC, ICICI, SBI, Indian Bank, Axis, Kotak. Formats: PDF, CSV, Excel.
        </Text>

        <Button
          title={file ? file.name : "Choose PDF / CSV / Excel"}
          variant="secondary"
          onPress={pickFile}
        />

        <View style={{ height: spacing.md }} />
        <Label>PDF password (optional)</Label>
        <Field
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          placeholder="Only if the PDF is locked"
        />

        <ErrorText>{error}</ErrorText>
        <SuccessText>{message}</SuccessText>

        <Button
          title="Import and merge"
          onPress={onUpload}
          loading={busy}
          disabled={!file}
        />
      </Card>

      <View style={styles.note}>
        <Text style={typography.label}>Production tip</Text>
        <Text style={[typography.muted, { marginTop: 4 }]}>
          Statement passwords are used only for parsing and are never stored.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper, padding: spacing.lg },
  note: {
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.paperSunken,
    borderWidth: 1,
    borderColor: colors.rule,
  },
});
