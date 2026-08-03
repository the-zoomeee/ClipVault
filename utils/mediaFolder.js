import { Platform } from "react-native";
import * as FileSystem from "expo-file-system";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ALBUM_NAME } from "./config";

const FOLDER_URI_KEY = "clipvault:mediaFolderUri";

export const isFolderPickerSupported = Platform.OS === "android";

export async function getSavedMediaFolderUri() {
  return AsyncStorage.getItem(FOLDER_URI_KEY);
}

export async function clearSavedMediaFolderUri() {
  return AsyncStorage.removeItem(FOLDER_URI_KEY);
}

export async function requestMediaFolderAccess() {
  if (!isFolderPickerSupported) {
    throw new Error("Choosing a custom media folder is only available on Android.");
  }
  const result = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!result.granted) {
    throw new Error("Folder access wasn't granted.");
  }
  await AsyncStorage.setItem(FOLDER_URI_KEY, result.directoryUri);
  return result.directoryUri;
}

function mimeTypeFor(ext) {
  const map = {
    mp4: "video/mp4",
    mov: "video/quicktime",
    mp3: "audio/mpeg",
    m4a: "audio/mp4",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
  };
  return map[ext?.toLowerCase()] || "application/octet-stream";
}

export async function copyIntoMediaFolder(localUri, filename, ext) {
  const folderUri = await getSavedMediaFolderUri();
  if (!folderUri) return false;

  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const destUri = await FileSystem.StorageAccessFramework.createFileAsync(
    folderUri,
    filename,
    mimeTypeFor(ext)
  );

  await FileSystem.StorageAccessFramework.writeAsStringAsync(destUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return true;
}

export { ALBUM_NAME };