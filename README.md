# ClipVault

A React Native (Expo) application for saving video content from social platforms to a dedicated media album on-device.

[![Download APK](https://img.shields.io/badge/Download-APK-brightgreen)](https://github.com/the-zoomeee/ClipVault/releases/latest)

## Overview

ClipVault consists of two components:

| Component | Description |
|---|---|
| `ClipVault-app/` | Mobile client (Expo / React Native) |
| `ClipVault-server/` | Backend service responsible for resolving media links |

## Features

- **Link resolution** — paste a link (or use the clipboard shortcut) to fetch a preview
- **In-app preview** — review thumbnail, video, and title before downloading
- **Quality / format selection** — choose resolution (e.g. 1080p / 720p / 480p) or audio-only export
- **Automatic album save** — downloads are saved to a dedicated **ClipVault Media** album
- **Download history** — searchable list of past downloads with thumbnails, quality, and timestamps; swipe to remove entries
- **Share-sheet integration** — accept shared links directly from supported platforms' native share menus (requires a custom development build — see below)
- **Theme support** — light/dark mode, persisted across sessions
- **Offline queueing** — downloads made without connectivity are queued and processed automatically once the device reconnects
- **WhatsApp status saver** — saves statuses already cached locally by WhatsApp (Android only; see dedicated section below)

## Getting Started

### 1. Backend setup

```bash
cd ClipVault-server
npm install
```

The server relies on `yt-dlp` for link resolution:

```bash
# macOS
brew install yt-dlp
# Windows
winget install yt-dlp
# Linux
pip install -U yt-dlp
```

Start the server:

```bash
npm start
# Server runs on http://localhost:3000
```

**API endpoints:**

| Endpoint | Method | Description |
|---|---|---|
| `/formats` | POST | Accepts `{ url }`, returns title, thumbnail, preview stream, and available format options |
| `/extract` | POST | Accepts `{ url, formatId }`, returns a direct download URL for the selected format |

### 2. App setup

```bash
cd ClipVault-app
npm install
npx expo start
```

Configure the backend endpoint in `utils/config.js`. Use your local network IP rather than `localhost`, since the mobile device cannot resolve `localhost` to your development machine:

```js
export const API_BASE_URL = "http://<your-local-network-ip>:3000";
```

Scan the QR code with **Expo Go** to run the app. This covers all functionality except the share-sheet integration (see below).

### Share-sheet integration

Registering the app in the native OS share sheet (an Android intent filter or iOS share extension) requires native configuration not supported by Expo Go. A custom development build is required:

```bash
npx expo prebuild
npx expo run:ios      # or: npx expo run:android
```

Alternatively, build via EAS:

```bash
eas build --profile development
```

All other functionality (link paste, preview, format selection, history, theming) works normally in Expo Go.

## How It Works

1. The user submits a link (pasted or shared in) and taps **Continue**.
2. The app calls `/formats` and displays a preview with thumbnail/video and available quality options.
3. The user selects a quality and taps **Download**.
4. The app calls `/extract` with the selected format, retrieves a direct file URL, downloads the file, saves it to the **ClipVault Media** album, and logs the entry to history.

### Offline queueing

- If the device is offline at the time of a Continue/Download action, or connectivity is lost mid-download, the item is added to a persistent queue (`utils/queue.js`, `context/QueueContext.js`) rather than failing outright.
- `QueueContext` monitors connectivity via `@react-native-community/netinfo` and automatically processes queued items, one at a time, once the device reconnects.
- An item that fails five consecutive attempts is marked **Failed** and requires manual retry from the Queue screen, preventing indefinite automatic retries against an invalid link.
- A Continue action made while offline (before a preview can be generated) queues the raw link with a "Best available (auto)" quality setting, ensuring no request is lost.

## WhatsApp Status Saver

This feature operates independently of the rest of the app, since WhatsApp statuses have no shareable link and involve no backend call.

**Mechanism:** When a status is viewed in WhatsApp, the app temporarily caches the media file locally on-device so it can be displayed. This feature copies that already-locally-cached file into the user's own gallery before WhatsApp's cache clears it. It does not access WhatsApp's servers, accounts, or any remote data.

**Platform support:** Android only. iOS sandboxes per-app storage at the OS level, so no third-party app — including this one — can access another app's private files. This is a platform limitation, not a missing feature.

**Permissions:** Android also sandboxes app-specific folders, requiring the user to grant one-time access via the system folder picker (Storage Access Framework). The app cannot auto-select the folder; the user must navigate to it manually. Typical folder locations are shown in-app as guidance. Once granted, permission persists across app restarts.

**Implementation notes:**
- `utils/statusSaver.js` — handles folder access and file reads via `expo-file-system`'s `StorageAccessFramework`, and copies selected files into the shared **ClipVault Media** album.
- `screens/StatusSaverScreen.js` — displays a thumbnail grid (via `expo-video-thumbnails`) with multi-select and bulk save support.

## Notes

- `yt-dlp` should be updated periodically (`pip install -U yt-dlp`) to keep pace with upstream platform changes.
- Downloading third-party content may be subject to the terms of service of the originating platform; review applicable terms before distribution or public release.

## Roadmap

- Batch / multi-link paste
- Per-item re-download from history