import { View, Text, Image, FlatList, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useQueue } from "../context/QueueContext";
import { MAX_ATTEMPTS } from "../utils/queue";

function statusLabel(item) {
  if (item.status === "downloading") return "Downloading…";
  if (item.status === "failed") return `Failed after ${item.attempts} tries`;
  if (item.attempts > 0) return `Retrying · attempt ${item.attempts + 1} of ${MAX_ATTEMPTS}`;
  return "Waiting for connection";
}

export default function QueueScreen() {
  const { colors } = useTheme();
  const { queue, isOnline, isProcessing, retryItem, removeItem, processQueue } = useQueue();
  const styles = makeStyles(colors);

  return (
    <View style={styles.container}>
      <View style={[styles.banner, { backgroundColor: isOnline ? colors.surfaceAlt : colors.surface }]}>
        <Ionicons
          name={isOnline ? "wifi-outline" : "cloud-offline-outline"}
          size={18}
          color={isOnline ? colors.success : colors.error}
        />
        <Text style={styles.bannerText}>
          {isOnline
            ? isProcessing
              ? "Online — processing queue…"
              : "Online"
            : "Offline — queued downloads will resume automatically"}
        </Text>
        {isOnline && !isProcessing && queue.some((i) => i.status !== "failed") && (
          <Pressable onPress={processQueue} hitSlop={8}>
            <Text style={styles.bannerAction}>Process now</Text>
          </Pressable>
        )}
      </View>

      <FlatList
        data={queue}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingTop: 8 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="cloud-done-outline" size={36} color={colors.textDim} />
            <Text style={styles.emptyText}>Nothing queued</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            {item.thumbnail ? (
              <Image source={{ uri: item.thumbnail }} style={styles.thumb} />
            ) : (
              <View style={[styles.thumb, styles.thumbFallback]}>
                <Ionicons name="film-outline" size={20} color={colors.textDim} />
              </View>
            )}
            <View style={styles.rowInfo}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.rowMeta}>{item.qualityLabel}</Text>
              <View style={styles.statusRow}>
                {item.status === "downloading" && (
                  <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 6 }} />
                )}
                <Text
                  style={[
                    styles.statusText,
                    item.status === "failed" && { color: colors.error },
                  ]}
                >
                  {statusLabel(item)}
                </Text>
              </View>
              {item.status === "failed" && item.lastError && (
                <Text style={styles.errorText} numberOfLines={2}>
                  {item.lastError}
                </Text>
              )}
            </View>
            <View style={styles.actions}>
              {item.status === "failed" && (
                <Pressable onPress={() => retryItem(item.id)} hitSlop={8} style={styles.actionBtn}>
                  <Ionicons name="refresh-outline" size={18} color={colors.primary} />
                </Pressable>
              )}
              <Pressable onPress={() => removeItem(item.id)} hitSlop={8} style={styles.actionBtn}>
                <Ionicons name="trash-outline" size={18} color={colors.error} />
              </Pressable>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      margin: 16,
      marginBottom: 4,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    bannerText: { color: colors.text, fontSize: 13, flex: 1 },
    bannerAction: { color: colors.primary, fontSize: 13, fontWeight: "700" },
    row: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 10,
      marginBottom: 10,
      gap: 12,
    },
    thumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: colors.surfaceAlt },
    thumbFallback: { alignItems: "center", justifyContent: "center" },
    rowInfo: { flex: 1 },
    rowTitle: { color: colors.text, fontWeight: "600", fontSize: 14 },
    rowMeta: { color: colors.textDim, fontSize: 12, marginTop: 2 },
    statusRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
    statusText: { color: colors.textDim, fontSize: 12 },
    errorText: { color: colors.error, fontSize: 11, marginTop: 2 },
    actions: { flexDirection: "row", gap: 4 },
    actionBtn: { padding: 6 },
    empty: { alignItems: "center", justifyContent: "center", marginTop: 80, gap: 10 },
    emptyText: { color: colors.textDim, fontSize: 14 },
  });
