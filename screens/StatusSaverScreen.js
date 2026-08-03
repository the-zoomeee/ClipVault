import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  FlatList,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as VideoThumbnails from "expo-video-thumbnails";
import { useTheme } from "../context/ThemeContext";
import {
  isStatusSaverSupported,
  LIKELY_STATUS_PATHS,
  getSavedFolderUri,
  requestFolderAccess,
  clearSavedFolderUri,
  listStatusFiles,
  saveStatusFile,
} from "../utils/statusSaver";

function StatusThumb({ item, colors }) {
  const [thumbUri, setThumbUri] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (item.isVideo) {
      VideoThumbnails.getThumbnailAsync(item.uri, { time: 200 })
        .then((res) => {
          if (!cancelled) setThumbUri(res.uri);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [item.uri]);

  const imageSource = item.isVideo ? thumbUri : item.uri;

  return (
    <View style={{ flex: 1 }}>
      {imageSource ? (
        <Image source={{ uri: imageSource }} style={styles.thumbImg} />
      ) : (
        <View
          style={[
            styles.thumbImg,
            { alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceAlt },
          ]}
        >
          <Ionicons name="image-outline" size={22} color={colors.textDim} />
        </View>
      )}
      {item.isVideo && (
        <View style={styles.playBadge}>
          <Ionicons name="play" size={12} color="#fff" />
        </View>
      )}
    </View>
  );
}

export default function StatusSaverScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [folderUri, setFolderUri] = useState(null);
  const [files, setFiles] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const refreshList = useCallback(async (uri) => {
    if (!uri) return;
    setLoading(true);
    try {
      const list = await listStatusFiles(uri);
      setFiles(list);
    } catch (err) {
      Alert.alert(
        "Couldn't read folder",
        "Access may have been revoked. Try selecting the folder again."
      );
      await clearSavedFolderUri();
      setFolderUri(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const uri = await getSavedFolderUri();
        setFolderUri(uri);
        if (uri) refreshList(uri);
      })();
    }, [refreshList])
  );

  const handlePickFolder = async () => {
    try {
      const uri = await requestFolderAccess();
      setFolderUri(uri);
      refreshList(uri);
    } catch (err) {
      Alert.alert("Couldn't get access", err.message);
    }
  };

  const toggleSelect = (uri) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(uri)) next.delete(uri);
      else next.add(uri);
      return next;
    });
  };

  const handleSaveSelected = async () => {
    const toSave = files.filter((f) => selected.has(f.uri));
    if (toSave.length === 0) {
      Alert.alert("Nothing selected", "Tap statuses to select them first.");
      return;
    }
    setSaving(true);
    let ok = 0;
    for (const item of toSave) {
      try {
        await saveStatusFile(item);
        ok++;
      } catch {
        // continue with the rest even if one fails
      }
    }
    setSaving(false);
    setSelected(new Set());
    Alert.alert("Saved", `${ok} of ${toSave.length} status${toSave.length > 1 ? "es" : ""} saved.`);
  };

  if (!isStatusSaverSupported) {
    return (
      <View style={[styles.container, styles.centerPad, { backgroundColor: colors.background }]}>
        <Ionicons name="logo-android" size={40} color={colors.textDim} />
        <Text style={[styles.unsupportedTitle, { color: colors.text }]}>Android only</Text>
        <Text style={[styles.unsupportedText, { color: colors.textDim }]}>
          WhatsApp keeps status media in a folder that's only reachable through Android's file
          picker system. iOS sandboxes every app, including WhatsApp, so this feature can't work
          there — that's an OS restriction, not something an app can work around.
        </Text>
      </View>
    );
  }

  if (!folderUri) {
    return (
      <View style={[styles.container, styles.centerPad, { backgroundColor: colors.background }]}>
        <Ionicons name="folder-open-outline" size={40} color={colors.primary} />
        <Text style={[styles.unsupportedTitle, { color: colors.text }]}>One-time setup</Text>
        <Text style={[styles.unsupportedText, { color: colors.textDim }]}>
          View a few statuses in WhatsApp first (so it caches them), then grant ClipVault access to
          that folder. You'll only need to do this once.
        </Text>
        <View style={[styles.pathHints, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {LIKELY_STATUS_PATHS.map((p) => (
            <Text key={p} style={[styles.pathHintText, { color: colors.textDim }]} numberOfLines={1}>
              📁 {p}
            </Text>
          ))}
        </View>
        <Pressable onPress={handlePickFolder} style={[styles.primaryBtn, { backgroundColor: colors.primary }]}>
          <Text style={styles.primaryBtnText}>Select WhatsApp Status folder</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.toolbar}>
        <Text style={[styles.toolbarText, { color: colors.textDim }]}>
          {loading ? "Scanning…" : `${files.length} status${files.length === 1 ? "" : "es"} found`}
        </Text>
        <View style={{ flexDirection: "row", gap: 14 }}>
          <Pressable onPress={() => refreshList(folderUri)} hitSlop={10}>
            <Ionicons name="refresh-outline" size={20} color={colors.text} />
          </Pressable>
          <Pressable onPress={handlePickFolder} hitSlop={10}>
            <Ionicons name="folder-outline" size={20} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 60 }} color={colors.primary} />
      ) : (
        <FlatList
          data={files}
          keyExtractor={(item) => item.uri}
          numColumns={3}
          contentContainerStyle={{ padding: 12, paddingBottom: 100 }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="albums-outline" size={32} color={colors.textDim} />
              <Text style={[styles.emptyText, { color: colors.textDim }]}>
                No statuses cached right now. Open WhatsApp, view a few statuses, then tap refresh.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isSelected = selected.has(item.uri);
            return (
              <Pressable onPress={() => toggleSelect(item.uri)} style={styles.gridCell}>
                <StatusThumb item={item} colors={colors} />
                <View
                  style={[
                    styles.checkCircle,
                    { backgroundColor: isSelected ? colors.primary : "rgba(0,0,0,0.4)" },
                  ]}
                >
                  {isSelected && <Ionicons name="checkmark" size={12} color="#fff" />}
                </View>
              </Pressable>
            );
          }}
        />
      )}

      {selected.size > 0 && (
        <View
          style={[
            styles.saveBar,
            { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: 14 + insets.bottom },
          ]}
        >
          <Text style={[styles.saveBarText, { color: colors.text }]}>{selected.size} selected</Text>
          <Pressable onPress={handleSaveSelected} disabled={saving} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save</Text>}
          </Pressable>
        </View>
      )}
    </View>
  );
}

const CELL_SIZE = 110;

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerPad: { alignItems: "center", justifyContent: "center", padding: 32, gap: 12 },
  unsupportedTitle: { fontSize: 18, fontWeight: "700", marginTop: 4 },
  unsupportedText: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  pathHints: {
    alignSelf: "stretch",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 6,
    marginTop: 4,
  },
  pathHintText: { fontSize: 12 },
  primaryBtn: {
    marginTop: 8,
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 12,
  },
  primaryBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  toolbar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  toolbarText: { fontSize: 13, fontWeight: "600" },
  gridCell: { width: CELL_SIZE, height: CELL_SIZE, margin: 4, borderRadius: 12, overflow: "hidden" },
  thumbImg: { width: "100%", height: "100%" },
  playBadge: {
    position: "absolute",
    bottom: 6,
    right: 6,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: 10,
    padding: 4,
  },
  checkCircle: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: { alignItems: "center", justifyContent: "center", marginTop: 60, gap: 10, paddingHorizontal: 30 },
  emptyText: { fontSize: 13, textAlign: "center" },
  saveBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  saveBarText: { fontWeight: "600", fontSize: 14 },
  saveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 10,
  },
  saveBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },
});
