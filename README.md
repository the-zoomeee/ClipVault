# ClipVault [![View on DevLib](https://devlib.onrender.com/api/badge/clipvault.svg)](https://devlib.onrender.com/project/clipvault)

A React Native (Expo) app for saving Instagram Reels, YouTube videos, and Facebook videos/reels from a pasted link — with offline queueing, a searchable download history, and an optional Android WhatsApp Status saver.

> **Disclaimer:** Downloading content from these platforms may violate their respective Terms of Service. This project is intended for personal, educational use with content you have the right to save. Users are responsible for how they use it.

---

## Features

- **Paste & fetch** — paste a link or use the clipboard button; the app resolves it and shows a preview before downloading anything
- **In-app preview** — see the thumbnail/video and title before committing to a download
- **Quality / format picker** — choose a resolution or **Audio only (MP3)**
- **Custom save folder** — pick a folder once via Android's Storage Access Framework; downloads are saved there automatically (falls back to the default gallery if no folder is set)
- **Download history** — searchable list of everything saved, with thumbnails, quality, and timestamp
- **Offline queueing** — no signal? Downloads queue automatically and resume the moment you're back online
- **Share-sheet integration** — share a link directly from Instagram/YouTube/Facebook's own share menu into the app (requires a custom dev build — see below)
- **Dark / light theme** — persisted across restarts
- **WhatsApp Status Saver** (Android only) — save statuses already cached locally by WhatsApp

---

## Project structure

```
├── app/        # React Native (Expo) mobile app
└── server/     # Backend that resolves links to downloadable media
```

## Tech stack

**App:** React Native, Expo SDK 51, React Navigation, `expo-media-library`, `expo-file-system`, `expo-share-intent`, AsyncStorage

**Backend:** Node.js, Express, [`yt-dlp`](https://github.com/yt-dlp/yt-dlp), ffmpeg (for merging separate video/audio streams)

---

## Getting started

### 1. Backend

```bash
cd server
npm install
```

Install `yt-dlp` and `ffmpeg` (ffmpeg is required for merging video+audio on platforms that serve them as separate streams):

```bash
# macOS
brew install yt-dlp ffmpeg

# Windows
winget install yt-dlp.yt-dlp

# Linux
pip install -U yt-dlp
```

Start the server:

```bash
npm start
# -> Server running on http://localhost:3000
```

**API:**
| Endpoint | Method | Body | Returns |
|---|---|---|---|
| `/formats` | POST | `{ url }` | Title, thumbnail, preview stream, list of quality options |
| `/extract` | POST | `{ url, formatId, isAudioOnly, needsMerge }` | Direct download URL for the chosen format |
| `/health` | GET | — | `{ ok: true }` |

### 2. App

```bash
cd app
npm install
```

In `utils/config.js`, point `API_BASE_URL` at your machine's local network IP so a physical device can reach it (a phone can't resolve `localhost` on your computer):

```js
export const API_BASE_URL = "http://<your-local-ip>:3000";
```

Then start Metro:

```bash
npx expo start
```

Scan the QR code with **Expo Go** to test everything except the share-sheet feature (see below).

### Share-sheet integration

Appearing in another app's native "Share" menu requires OS-level registration (an Android intent filter / iOS share extension) that Expo Go can't provide. This needs a custom dev build:

```bash
npx expo prebuild
npx expo run:android    # or: npx expo run:ios (macOS + Xcode required)
```

or via EAS:

```bash
eas build --profile development
```

Everything else in the app works fine in Expo Go without this step.

---

## How it works

1. The user pastes (or shares in) a link and taps **Continue**.
2. The app calls `/formats` on the backend, which resolves the link via `yt-dlp` and returns metadata plus available quality options.
3. The user picks a quality and taps **Download**.
4. The app calls `/extract`; the backend downloads (and merges video+audio with ffmpeg if the platform serves them separately) and returns a URL to the finished file.
5. The app downloads that file, saves it locally, and logs it to history.

### Offline queueing

If the device is offline when a download is requested (or loses connection mid-download), the item is added to a persistent queue instead of failing outright. The app listens for connectivity changes and automatically resumes queued downloads the moment a connection is available. Items that fail repeatedly are marked for manual retry rather than being retried indefinitely.

### Custom save folder

Android's scoped storage model restricts how apps can organize files into custom folders. Rather than relying on APIs that behave inconsistently across Android versions, the app lets the user grant access to a folder once via the system folder picker (Storage Access Framework) and writes files there directly. If no folder has been set up, files save to the device's default gallery instead.

### WhatsApp Status Saver (Android only)

WhatsApp statuses don't have shareable links. When a status is viewed in WhatsApp, the app briefly caches that media locally on the device before it expires. This feature reads from that local cache (via a one-time, user-granted folder permission) and copies selected items into the same custom folder used elsewhere in the app — it does not interact with WhatsApp's servers in any way.

This is Android-only because iOS sandboxes every app's local storage; no third-party app can read another app's cached files there.

---

## Known limitations

- `yt-dlp` requires periodic updates as platforms change their internal formats; if downloads start failing, try `pip install -U yt-dlp` (or your platform's equivalent) first.
- The share-sheet feature and WhatsApp Status Saver both require a custom build — they will not work in Expo Go.

## Roadmap

- Batch/multi-link paste
- Re-download directly from history
- iOS support for the custom save-folder feature
