import * as FileSystem from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import { API_BASE_URL, ALBUM_NAME } from "./config";
import { addHistoryItem } from "./history";
import { copyIntoMediaFolder } from "./mediaFolder";

// Basic sanity check before we even hit the network.
export function isSupportedUrl(url) {
  if (!url) return false;
  const patterns = [
    /instagram\.com\/(reel|p|tv)\//i,
    /youtube\.com\/watch\?v=/i,
    /youtube\.com\/shorts\//i,
    /youtu\.be\//i,
    /facebook\.com\/.+\/(videos|reel)/i,
    /fb\.watch\//i,
  ];
  return patterns.some((p) => p.test(url));
}

// Step 1: ask the backend for metadata + the list of available formats
export async function fetchFormats(pageUrl) {
  const res = await fetch(`${API_BASE_URL}/formats`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: pageUrl }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Server error (${res.status})`);
  }

  return res.json();
}

// Step 2: resolve the chosen format to a final direct download URL.
export async function resolveMediaUrl(pageUrl, formatId, isAudioOnly, needsMerge) {
  const res = await fetch(`${API_BASE_URL}/extract`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: pageUrl, formatId, isAudioOnly, needsMerge }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Server error (${res.status})`);
  }

  return res.json();
}

// Step 3: download the file to a temp path, tracking progress.
export async function downloadFile(downloadUrl, ext, onProgress) {
  const fileUri = `${FileSystem.cacheDirectory}ClipVault_${Date.now()}.${ext || "mp4"}`;

  const downloadResumable = FileSystem.createDownloadResumable(
    downloadUrl,
    fileUri,
    {},
    (progressEvent) => {
      if (!onProgress) return;
      const progress =
        progressEvent.totalBytesWritten / progressEvent.totalBytesExpectedToWrite;
      onProgress(Number.isFinite(progress) ? progress : 0);
    }
  );

  const result = await downloadResumable.downloadAsync();
  if (!result || !result.uri) throw new Error("Download failed");
  return result.uri;
}

// Step 4: save into the gallery, and if a custom folder was set up, copy the file there
export async function saveToMediaLibrary(fileUri, filename, ext) {
  try {
    const savedToCustomFolder = await copyIntoMediaFolder(fileUri, filename, ext);
    if (savedToCustomFolder) {
      return { asset: null, savedToCustomFolder: true };
    }
  } catch (err) {
    console.warn("Couldn't copy into custom media folder, falling back to gallery:", err.message);
  }

  const { status } = await MediaLibrary.requestPermissionsAsync();
  if (status !== "granted") {
    throw new Error("Media library permission was denied");
  }
  const asset = await MediaLibrary.createAssetAsync(fileUri);
  return { asset, savedToCustomFolder: false };
}

export async function downloadAndSave({ pageUrl, formatId, isAudioOnly, needsMerge, qualityLabel, title, thumbnail }, onProgress) {
  const { downloadUrl, ext } = await resolveMediaUrl(pageUrl, formatId, isAudioOnly, needsMerge);
  const localUri = await downloadFile(downloadUrl, ext, onProgress);
  const filename = localUri.split("/").pop();
  const { savedToCustomFolder } = await saveToMediaLibrary(localUri, filename, ext);
  await FileSystem.deleteAsync(localUri, { idempotent: true });

  await addHistoryItem({
    title: title || "Untitled",
    thumbnail: thumbnail || null,
    sourceUrl: pageUrl,
    ext,
    quality: qualityLabel || "Original",
  });

  return { title, savedToCustomFolder };
}
