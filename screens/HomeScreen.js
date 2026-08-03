import { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import NetInfo from "@react-native-community/netinfo";
import { Ionicons } from "@expo/vector-icons";
import { useShareIntentContext } from "expo-share-intent";
import { APP_NAME, ALBUM_NAME } from "../utils/config";
import { isSupportedUrl, fetchFormats } from "../utils/downloader";
import { useTheme } from "../context/ThemeContext";
import { useQueue } from "../context/QueueContext";
import {
  isFolderPickerSupported,
  getSavedMediaFolderUri,
  requestMediaFolderAccess,
} from "../utils/mediaFolder";

export default function HomeScreen({ navigation }) {
  const { colors, isDark, toggleTheme } = useTheme();
  const { pendingCount, isOnline, addToQueue } = useQueue();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [mediaFolderSet, setMediaFolderSet] = useState(false);
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();

  useEffect(() => {
    if (isFolderPickerSupported) {
      getSavedMediaFolderUri().then((uri) => setMediaFolderSet(!!uri));
    }
  }, []);

  const handleChooseMediaFolder = async () => {
    try {
      await requestMediaFolderAccess();
      setMediaFolderSet(true);
      Alert.alert("Folder set", `Downloads will now also be copied into your chosen "${ALBUM_NAME}" folder.`);
    } catch (err) {
      Alert.alert("Couldn't set folder", err.message);
    }
  };

  useEffect(() => {
    if (hasShareIntent && shareIntent?.webUrl) {
      const sharedUrl = shareIntent.webUrl;
      resetShareIntent();
      if (isSupportedUrl(sharedUrl)) {
        handleFetch(sharedUrl);
      } else {
        setUrl(sharedUrl);
      }
    }
  }, [hasShareIntent]);

  const handlePaste = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text) setUrl(text.trim());
    } catch (err) {
      Alert.alert("Clipboard access blocked", "Your browser didn't allow clipboard access — paste the link manually instead.");
    }
  };

  const handleFetch = async (overrideUrl) => {
    const target = (overrideUrl || url).trim();
    if (!target) {
      Alert.alert("Nothing to fetch", "Paste a link first.");
      return;
    }
    if (!isSupportedUrl(target)) {
      Alert.alert(
        "Unsupported link",
        "Paste an Instagram Reel, YouTube, or Facebook video/reel link."
      );
      return;
    }

    const netState = await NetInfo.fetch();
    const online = !!(netState.isConnected && netState.isInternetReachable !== false);

    if (!online) {
      await addToQueue({
        pageUrl: target,
        formatId: null,
        qualityLabel: "Best available (auto)",
        title: target,
        thumbnail: null,
      });
      setUrl("");
      Alert.alert("Queued", "You're offline — this link will download automatically once you're back online. Check the queue icon for status.");
      return;
    }

    setLoading(true);
    try {
      const info = await fetchFormats(target);
      setLoading(false);
      navigation.navigate("Preview", { pageUrl: target, info });
    } catch (err) {
      setLoading(false);
      Alert.alert("Couldn't fetch link", err.message || "Something went wrong");
    }
  };

  const styles = makeStyles(colors);

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.logo}>{APP_NAME}</Text>
              <Text style={styles.tagline}>Save reels & videos, instantly</Text>
            </View>
            <View style={styles.headerBtns}>
              <Pressable onPress={toggleTheme} style={styles.iconBtn} hitSlop={10}>
                <Ionicons name={isDark ? "sunny-outline" : "moon-outline"} size={22} color={colors.text} />
              </Pressable>
              <Pressable onPress={() => navigation.navigate("Queue")} style={styles.iconBtn} hitSlop={10}>
                <Ionicons name="cloud-upload-outline" size={22} color={colors.text} />
                {pendingCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{pendingCount}</Text>
                  </View>
                )}
              </Pressable>
              <Pressable onPress={() => navigation.navigate("History")} style={styles.iconBtn} hitSlop={10}>
                <Ionicons name="time-outline" size={22} color={colors.text} />
              </Pressable>
            </View>
          </View>
          {!isOnline && (
            <View style={styles.offlineBanner}>
              <Ionicons name="cloud-offline-outline" size={14} color={colors.error} />
              <Text style={styles.offlineBannerText}>
                Offline — new downloads will be queued and resume automatically
              </Text>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Paste a link</Text>

          <View style={styles.inputRow}>
            <TextInput
              value={url}
              onChangeText={setUrl}
              placeholder="https://instagram.com/reel/..."
              placeholderTextColor={colors.textDim}
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />
            {url.length > 0 && (
              <Pressable onPress={() => setUrl("")} style={styles.clearBtn} hitSlop={10}>
                <Text style={styles.clearBtnText}>✕</Text>
              </Pressable>
            )}
          </View>

          <Pressable
            onPress={handlePaste}
            style={({ pressed }) => [styles.pasteBtn, pressed && styles.pressed]}
            disabled={loading}
          >
            <Text style={styles.pasteBtnText}>Paste from clipboard</Text>
          </Pressable>

          <Pressable
            onPress={() => handleFetch()}
            disabled={loading}
            style={({ pressed }) => [styles.fetchBtn, pressed && styles.pressed, loading && styles.fetchBtnDisabled]}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.fetchBtnText}>Continue</Text>}
          </Pressable>
        </View>

        <Pressable
          onPress={() => navigation.navigate("StatusSaver")}
          style={({ pressed }) => [styles.statusCard, pressed && styles.pressed]}
        >
          <View style={styles.statusIconWrap}>
            <Ionicons name="logo-whatsapp" size={22} color="#25D366" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.statusCardTitle}>WhatsApp Status Saver</Text>
            <Text style={styles.statusCardSub}>Save statuses cached on your device</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
        </Pressable>

        {isFolderPickerSupported && (
          <Pressable
            onPress={handleChooseMediaFolder}
            style={({ pressed }) => [styles.statusCard, pressed && styles.pressed]}
          >
            <View style={styles.statusIconWrap}>
              <Ionicons
                name={mediaFolderSet ? "checkmark-circle" : "folder-open-outline"}
                size={22}
                color={mediaFolderSet ? colors.success : colors.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.statusCardTitle}>
                {mediaFolderSet ? "Media folder set" : "Set up media folder"}
              </Text>
              <Text style={styles.statusCardSub}>
                {mediaFolderSet
                  ? `Downloads are copied into your chosen "${ALBUM_NAME}" folder`
                  : "Choose a folder to keep downloads organized"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
          </Pressable>
        )}

        <Text style={styles.footerNote}>
          Supports Instagram Reels, YouTube, and Facebook videos/reels. You can also share a link
          directly into {APP_NAME} from those apps' share menus.
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    flex: { flex: 1 },
    header: { paddingTop: 40, paddingHorizontal: 24, paddingBottom: 20 },
    headerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    logo: { fontSize: 34, fontWeight: "800", color: colors.text, letterSpacing: -0.5 },
    tagline: { fontSize: 15, color: colors.textDim, marginTop: 4 },
    headerBtns: { flexDirection: "row", gap: 12 },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    badge: {
      position: "absolute",
      top: -4,
      right: -4,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: colors.error,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 4,
    },
    badgeText: { color: "#fff", fontSize: 10, fontWeight: "700" },
    offlineBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 14,
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    offlineBannerText: { color: colors.textDim, fontSize: 12, flex: 1 },
    card: {
      marginHorizontal: 20,
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    label: { color: colors.textDim, fontSize: 13, marginBottom: 8, fontWeight: "600" },
    inputRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surfaceAlt,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
    },
    input: { flex: 1, color: colors.text, paddingVertical: 14, fontSize: 15 },
    clearBtn: { padding: 6 },
    clearBtnText: { color: colors.textDim, fontSize: 16 },
    pasteBtn: {
      marginTop: 12,
      paddingVertical: 12,
      borderRadius: 12,
      alignItems: "center",
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.border,
    },
    pasteBtnText: { color: colors.text, fontWeight: "600", fontSize: 14 },
    fetchBtn: {
      marginTop: 12,
      paddingVertical: 15,
      borderRadius: 12,
      alignItems: "center",
      backgroundColor: colors.primary,
    },
    fetchBtnDisabled: { backgroundColor: colors.primaryDim },
    fetchBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
    pressed: { opacity: 0.8 },
    statusCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginHorizontal: 20,
      marginTop: 14,
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    statusIconWrap: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surfaceAlt,
      alignItems: "center",
      justifyContent: "center",
    },
    statusCardTitle: { color: colors.text, fontWeight: "700", fontSize: 14 },
    statusCardSub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
    footerNote: {
      textAlign: "center",
      color: colors.textDim,
      fontSize: 12,
      marginTop: 24,
      paddingHorizontal: 40,
    },
  });
