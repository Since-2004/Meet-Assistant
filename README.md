# 🤖 MeetAgent — Autonomous Google Meet Assistant

An automated agent that joins Google Meet sessions on schedule, mutes mic/camera, records the screen with audio, captures live captions, and saves everything for later review — **all without human intervention**.

![Node.js](https://img.shields.io/badge/Node.js-18+-green) ![Platform](https://img.shields.io/badge/Platform-Windows-blue) ![License](https://img.shields.io/badge/License-MIT-yellow)

---

## ✨ Features

- 🕐 **Scheduled Auto-Join** — Set a time, and the agent joins the meeting automatically.
- 🎤 **Auto Mute** — Camera and microphone are turned off before joining.
- 🖥️ **Screen Recording** — Records the entire desktop via FFmpeg.
- 🔊 **Audio Capture** — Auto-detects your audio device (Stereo Mix or Microphone).
- 📝 **Live Captions** — Scrapes Google Meet captions and saves them as a transcript.
- 🌐 **Web Dashboard** — A sleek UI to schedule meetings, monitor status, and browse past sessions.
- 🔒 **Separate Profile** — Runs in its own Chrome profile, so your main browser is unaffected.

---

## 📋 Prerequisites

- **Windows 10/11** (uses `gdigrab` for screen capture)
- **Node.js 18+** — [Download here](https://nodejs.org/)
- **Google Chrome** — installed on your system

---

## 🚀 Setup

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/meet-agent.git
cd meet-agent
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Install Playwright Chromium Bindings

```bash
npx playwright install chromium
```

### 4. Authenticate with Google (One-Time)

```bash
node setup_auth.js
```

- A Chrome window will open using a **dedicated profile** (`AutomationAgent`).
- **Log in to your Google account** in this window.
- Return to the terminal and press **Enter** to save the session.
- You only need to do this **once**.

---

## 🖥️ Usage

### Option 1: Web Dashboard (Recommended)

```bash
node server.js
```

Open your browser to **http://localhost:3000** and use the UI to:
- Enter a Google Meet URL
- Set the Start and Stop time
- Click **Schedule Agent**

The agent will auto-join at the scheduled time, mute mic/cam, record the screen, and save captions.

### Option 2: Direct Command Line

```bash
node meet_agent.js "https://meet.google.com/xxx-yyyy-zzz"
```

### Option 3: Scheduled via Terminal

```bash
node scheduler.js
```
Edit `scheduler.js` to set the `MEET_URL` and `START_TIME`.

---

## 📁 Output

All sessions are saved in the `sessions/` folder:

```
sessions/
  xxx-yyyy-zzz_2026-04-02T12-58-00/
    ├── screen_recording.mp4   # Desktop + audio recording
    ├── transcript.txt         # Scraped captions with timestamps
    └── *.webm                 # Playwright browser recording (backup)
```

---

## 🔊 Audio Recording Tips

The agent auto-detects your audio device. For best results:

| Method | Quality | Setup |
|--------|---------|-------|
| **Stereo Mix** (recommended) | ⭐⭐⭐ Direct system audio | Enable in Sound Settings → Recording → Show Disabled Devices → Enable Stereo Mix |
| **Microphone** (fallback) | ⭐⭐ Captures speaker output via mic | Turn up speaker volume during the meeting |

---

## 🛠️ Troubleshooting

| Issue | Solution |
|-------|----------|
| Agent creates folder but doesn't join | Run `node setup_auth.js` again to refresh the Google login |
| FFmpeg audio error | Check your audio device with `node server.js` → Dashboard → "List Audio Devices" |
| Chrome won't launch | Close all other Chrome windows using the `AutomationAgent` profile |
| "Ask to join" stuck | The meeting host needs to admit the agent |

---

## 📄 License

MIT — free to use, modify, and share.
