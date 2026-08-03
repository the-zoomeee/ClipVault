import { Platform } from "react-native";
import * as FileSystem from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ALBUM_NAME } from "./config";
import { addHistoryItem } from "./history";

const FOLDER_URI_KEY = "ClipVault:whatsappStatusFolderUri";

const IMAGE_EXT = ["jpg", "jpeg", "png", "webp"];
const VIDEO_EXT = ["mp4", "3gp", "mov"];

export const isStatusSaverSupported = Platform.OS === "android";

function extOf(name) {
  const m = /\.([a-zA-Z0-9]+)$/.exec(name || "");
  return m ? m[1].toLowerCase() : "";
}

export const LIKELY_STATUS_PATHS = [
  "Android/media/com.whatsapp/WhatsApp/Media/.Statuses",
  "Android/media/com.whatsapp.w4b/WhatsApp Business/Media/.Statuses",
  "WhatsApp/Media/.Statuses",
];

export async function getSavedFolderUri() {
  return AsyncStorage.getItem(FOLDER_URI_KEY);
}

export async function clearSavedFolderUri() {
  return AsyncStorage.removeItem(FOLDER_URI_KEY);
}

export async function requestFolderAccess() {
  if (!isStatusSaverSupported) {
    throw new Error("WhatsApp Status Saver is only available on Android.");
  }
  const result = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!result.granted) {
    throw new Error("Folder access wasn't granted.");
  }
  await AsyncStorage.setItem(FOLDER_URI_KEY, result.directoryUri);
  return result.directoryUri;
}

export async function listStatusFiles(folderUri) {
  const uris = await FileSystem.StorageAccessFramework.readDirectoryAsync(folderUri);

  const items = uris
    .map((uri) => {
      const decoded = decodeURIComponent(uri);
      const name = decoded.split("/").pop() || decoded;
      const ext = extOf(name);
      return { uri, name, ext };
    })
    .filter((f) => IMAGE_EXT.includes(f.ext) || VIDEO_EXT.includes(f.ext))
    .map((f) => ({ ...f, isVideo: VIDEO_EXT.includes(f.ext) }));

  items.sort((a, b) => b.name.localeCompare(a.name));
  return items;
}

export async function saveStatusFile(item) {
  const base64 = await FileSystem.StorageAccessFramework.readAsStringAsync(item.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const localUri = `${FileSystem.cacheDirectory}status_${Date.now()}_${item.name}`;
  await FileSystem.writeAsStringAsync(localUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

const asset = await MediaLibrary.createAssetAsync(localUri);
  await FileSystem.deleteAsync(localUri, { idempotent: true });

  await addHistoryItem({
    title: item.name,
    thumbnail: null,
    sourceUrl: "whatsapp-status",
    ext: item.ext,
    quality: "WhatsApp Status",
  });

  return asset;
}
