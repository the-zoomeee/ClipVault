import { useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Alert,
  Animated,
} from "react-native";
import { Video, ResizeMode } from "expo-av";
import NetInfo from "@react-native-community/netinfo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useQueue } from "../context/QueueContext";
import { downloadAndSave } from "../utils/downloader";
import { ALBUM_NAME } from "../utils/config";

export default function PreviewScreen({ route, navigation }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { addToQueue, isOnline } = useQueue();
  const { pageUrl, info } = route.params;
  const { title, thumbnail, previewStreamUrl, formats = [] } = info;

  const [selectedFormat, setSelectedFormat] = useState(formats[0] || null);
  const [status, setStatus] = useState("idle"); 
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const [organizedIntoAlbum, setOrganizedIntoAlbum] = useState(true);

  const queueForLater = async () => {
    if (!selectedFormat) return;
    await addToQueue({
      pageUrl,
      formatId: selectedFormat.id,
      isAudioOnly: selectedFormat.isAudioOnly,
      needsMerge: selectedFormat.needsMerge,
      qualityLabel: selectedFormat.label,
      title,
      thumbnail,
    });
    setStatus("queued");
  };

  const handleDownload = async () => {
    if (!selectedFormat) {
      Alert.alert("Pick a quality", "Choose a resolution or audio-only first.");
      return;
    }

    const netState = await NetInfo.fetch();
    const online = !!(netState.isConnected && netState.isInternetReachable !== false);
    if (!online) {
      await queueForLater();
      return;
    }

    setStatus("downloading");
    setProgress(0);
    try {
      const result = await downloadAndSave(
        {
          pageUrl,
          formatId: selectedFormat.id,
          isAudioOnly: selectedFormat.isAudioOnly,
          needsMerge: selectedFormat.needsMerge,
          qualityLabel: selectedFormat.label,
          title,
          thumbnail,
        },
        setProgress
      );
      setOrganizedIntoAlbum(result?.savedToCustomFolder === true);
      setStatus("done");
    } catch (err) {
      const stillOnline = (await NetInfo.fetch()).isConnected;
      if (!stillOnline) {
        await queueForLater();
        return;
      }
      setStatus("error");
      setErrorMsg(err.message || "Download failed");
    }
  };

  const styles = makeStyles(colors);
  const isDownloading = status === "downloading";

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 + insets.bottom }}>
      <View style={styles.previewBox}>
        {previewStreamUrl ? (
          <Video
            source={{ uri: previewStreamUrl }}
            posterSource={thumbnail ? { uri: thumbnail } : undefined}
            usePoster
            style={styles.previewMedia}
            resizeMode={ResizeMode.COVER}
            useNativeControls
            isLooping
          />
        ) : thumbnail ? (
          <Image source={{ uri: thumbnail }} style={styles.previewMedia} resizeMode="cover" />
        ) : (
          <View style={[styles.previewMedia, styles.previewFallback]}>
            <Ionicons name="film-outline" size={40} color={colors.textDim} />
          </View>
        )}
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {title || "Untitled video"}
      </Text>

      <Text style={styles.sectionLabel}>Choose quality</Text>
      <View style={styles.formatList}>
        {formats.map((f) => {
          const selected = selectedFormat?.id === f.id;
          return (
            <Pressable
              key={f.id}
              onPress={() => setSelectedFormat(f)}
              disabled={isDownloading}
              style={[styles.formatRow, selected && styles.formatRowSelected]}
            >
              <View style={styles.formatLeft}>
                <Ionicons
                  name={f.isAudioOnly ? "musical-notes-outline" : "videocam-outline"}
                  size={18}
                  color={selected ? colors.primary : colors.textDim}
                />
                <Text style={[styles.formatLabel, selected && { color: colors.primary }]}>
                  {f.label}
                </Text>
              </View>
              {f.filesize ? <Text style={styles.formatSize}>{f.filesize}</Text> : null}
              <Ionicons
                name={selected ? "radio-button-on" : "radio-button-off"}
                size={20}
                color={selected ? colors.primary : colors.border}
              />
            </Pressable>
          );
        })}
        {formats.length === 0 && (
          <Text style={{ color: colors.textDim, fontSize: 13 }}>
            No format info from server — will fall back to best available quality.
          </Text>
        )}
      </View>

      <Pressable
        onPress={handleDownload}
        disabled={isDownloading}
        style={({ pressed }) => [
          styles.downloadBtn,
          pressed && styles.pressed,
          isDownloading && styles.downloadBtnDisabled,
        ]}
      >
        {isDownloading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.downloadBtnText}>
            {!isOnline
              ? "Queue for later"
              : selectedFormat?.isAudioOnly
                ? "Download audio"
                : "Download video"}
          </Text>
        )}
      </Pressable>

      {isDownloading && (
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      )}

      {status === "done" && (
        <View style={styles.statusBox}>
          <Ionicons name="checkmark-circle" size={20} color={colors.success} />
          <Text style={styles.successText}>
            {organizedIntoAlbum ? `Saved to "${ALBUM_NAME}"` : "Saved to your gallery"}
          </Text>
        </View>
      )}

      {status === "error" && (
        <View style={styles.statusBox}>
          <Ionicons name="alert-circle" size={20} color={colors.error} />
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      )}

      {status === "error" && (
        <Pressable onPress={queueForLater} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>Save for later instead</Text>
        </Pressable>
      )}

      {status === "queued" && (
        <View style={styles.statusBox}>
          <Ionicons name="cloud-upload-outline" size={20} color={colors.primary} />
          <Text style={styles.queuedText}>Queued — will download automatically when online</Text>
        </View>
      )}

      {status === "queued" && (
        <Pressable onPress={() => navigation.navigate("Queue")} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>View Queue</Text>
        </Pressable>
      )}

      {status === "done" && (
        <Pressable onPress={() => navigation.navigate("History")} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>View in History</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, padding: 20 },
    previewBox: {
      borderRadius: 16,
      overflow: "hidden",
      backgroundColor: colors.surfaceAlt,
      aspectRatio: 9 / 12,
      maxHeight: 380,
    },
    previewMedia: { width: "100%", height: "100%" },
    previewFallback: { alignItems: "center", justifyContent: "center" },
    title: { color: colors.text, fontSize: 17, fontWeight: "700", marginTop: 16 },
    sectionLabel: { color: colors.textDim, fontSize: 13, fontWeight: "600", marginTop: 22, marginBottom: 10 },
    formatList: { gap: 8 },
    formatRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 14,
      gap: 10,
    },
    formatRowSelected: { borderColor: colors.primary },
    formatLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
    formatLabel: { color: colors.text, fontSize: 14, fontWeight: "600" },
    formatSize: { color: colors.textDim, fontSize: 12, marginRight: 6 },
    downloadBtn: {
      marginTop: 24,
      paddingVertical: 15,
      borderRadius: 12,
      alignItems: "center",
      backgroundColor: colors.primary,
    },
    downloadBtnDisabled: { backgroundColor: colors.primaryDim },
    downloadBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
    pressed: { opacity: 0.8 },
    progressTrack: {
      marginTop: 14,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.surfaceAlt,
      overflow: "hidden",
    },
    progressFill: { height: "100%", backgroundColor: colors.primary, borderRadius: 4 },
    statusBox: { marginTop: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    successText: { color: colors.success, fontWeight: "600", fontSize: 14 },
    errorText: { color: colors.error, fontWeight: "600", fontSize: 14, textAlign: "center" },
    queuedText: { color: colors.primary, fontWeight: "600", fontSize: 14, textAlign: "center" },
    secondaryBtn: { marginTop: 14, alignItems: "center", paddingVertical: 10 },
    secondaryBtnText: { color: colors.primary, fontWeight: "600", fontSize: 14 },
  });
