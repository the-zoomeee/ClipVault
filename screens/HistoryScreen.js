import { useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  Image,
  FlatList,
  Pressable,
  StyleSheet,
  Alert,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { getHistory, removeHistoryItem, filterHistory } from "../utils/history";

function formatDate(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) +
    " · " +
    d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export default function HistoryScreen() {
  const { colors } = useTheme();
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    const list = await getHistory();
    setItems(list);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const handleDelete = (id) => {
    Alert.alert("Remove from history?", "This only removes the history entry, not the saved file.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          const updated = await removeHistoryItem(id);
          setItems(updated);
        },
      },
    ]);
  };

  const styles = makeStyles(colors);
  const filtered = filterHistory(items, query);

  return (
    <View style={styles.container}>
      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={18} color={colors.textDim} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by title or quality"
          placeholderTextColor={colors.textDim}
          style={styles.searchInput}
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery("")} hitSlop={10}>
            <Ionicons name="close-circle" size={18} color={colors.textDim} />
          </Pressable>
        )}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingTop: 8 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="albums-outline" size={36} color={colors.textDim} />
            <Text style={styles.emptyText}>
              {items.length === 0 ? "No downloads yet" : "No matches for your search"}
            </Text>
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
              <Text style={styles.rowMeta}>
                {item.quality} · {formatDate(item.savedAt)}
              </Text>
            </View>
            <Pressable onPress={() => handleDelete(item.id)} hitSlop={10} style={styles.deleteBtn}>
              <Ionicons name="trash-outline" size={18} color={colors.error} />
            </Pressable>
          </View>
        )}
      />
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      margin: 16,
      marginBottom: 4,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
    },
    searchInput: { flex: 1, color: colors.text, paddingVertical: 10, fontSize: 14 },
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
    rowMeta: { color: colors.textDim, fontSize: 12, marginTop: 3 },
    deleteBtn: { padding: 6 },
    empty: { alignItems: "center", justifyContent: "center", marginTop: 80, gap: 10 },
    emptyText: { color: colors.textDim, fontSize: 14 },
  });
