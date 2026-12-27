# CaffeinO'Clock 2.0 — Google Maps & Real AI API Setup Guide

This guide details how to configure real **Google Maps & Places API** credentials and **Google Gemini API** (or OpenAI API) credentials for CaffeinO'Clock 2.0.

---

## 1. Architecture Overview

CaffeinO'Clock 2.0 supports a dual-mode integration:
1. **Full-Stack / Secure Backend Proxy Mode (Recommended):**
   - Keys are stored securely in `.env` and never exposed in browser source code.
   - Run `node server.js` to start the backend proxy server at `http://localhost:3000`.
   - The frontend automatically detects the backend proxy at `/api/config` and `/api/ai/chat`.
2. **Client-Side / Static Standalone Mode:**
   - If running `index.html` directly or hosted statically without a backend, keys can be entered directly in the **Settings** view (`⚙️ Settings`) or directly in the setup cards on the **Study Spots** and **Adaptive AI** pages.
   - Keys are persisted securely in the browser's `localStorage` and sent directly to Google's official developer endpoints.

---

## 2. Environment Variables (.env)

Create a `.env` file in the project root by copying `.env.example`:

```bash
cp .env.example .env
```

| Variable | Description | Default / Example |
|---|---|---|
| `PORT` | Local server port | `3000` |
| `GEMINI_API_KEY` | Official Google Gemini API Key | `AIzaSy...` |
| `GEMINI_MODEL` | Gemini model variant | `gemini-3.8-flash` (recommended) or `gemini-3.8-pro` |
| `GOOGLE_MAPS_API_KEY`| Google Maps & Places JavaScript API Key | `AIzaSy...` |
| `OPENAI_API_KEY` | Optional alternative OpenAI API Key | `sk-...` |
| `OPENAI_MODEL` | OpenAI model variant | `gpt-4o-mini` |
| `AI_PROVIDER` | Active AI provider | `gemini` or `openai` |

---

## 3. How to Obtain Google Gemini API Key (Free)

1. Navigate to **Google AI Studio**: [https://aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey).
2. Sign in with your Google account.
3. Click **"Create API Key"** (or select an existing Google Cloud project).
4. Copy the generated key (starts with `AIzaSy...`).
5. Paste it into your `.env` file (`GEMINI_API_KEY=...`) OR enter it in the **Settings** tab in the dashboard.
6. Click **"⚡ Test Gemini Connection"** in Settings to verify connectivity.

---

## 4. How to Obtain Google Maps & Places JavaScript API Key

1. Go to the **Google Cloud Console**: [https://console.cloud.google.com/google/maps-apis](https://console.cloud.google.com/google/maps-apis).
2. Create or select a Google Cloud project.
3. In **APIs & Services**, ensure the following APIs are **Enabled**:
   - **Maps JavaScript API**
   - **Places API (New)** / Places API
   - **Geolocation API** (optional)
4. Go to **Credentials** -> Click **"Create Credentials"** -> Select **"API key"**.
5. *(Recommended for production)* Click **"Edit API key"** and restrict it:
   - Application restrictions: `HTTP referrers (web sites)` (e.g. `http://localhost:3000/*` or your production domain).
   - API restrictions: Restrict key to *Maps JavaScript API* and *Places API*.
6. Paste the key into `.env` (`GOOGLE_MAPS_API_KEY=...`) OR enter it in the **Settings** view in the dashboard.

---

## 5. How to Run the Application

### Option A: Running with Node.js Backend Proxy (Recommended)
```bash
# Start the server (zero external npm dependencies required)
node server.js
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Option B: Running Client-Side / Standalone
Open `index.html` directly in your browser:
```powershell
Start-Process "index.html"
```
Enter your API keys in the **Settings** tab or directly inside the setup cards.

---

## 6. Functional Verification Matrix

| Module | Feature | Status |
|---|---|---|
| **Study Spots** | Google Maps JavaScript API display | ✅ Functional (loads real map when key configured) |
| **Study Spots** | OpenStreetMap 403 tiles removal | ✅ Completely removed |
| **Study Spots** | Geolocation & manual area search | ✅ Functional |
| **Study Spots** | Real Google Places cafe queries | ✅ Functional via PlacesService |
| **Study Spots** | Interactive pins & InfoWindows | ✅ Functional |
| **Study Spots** | Directions navigation link | ✅ Functional (`https://www.google.com/maps/dir/...`) |
| **Adaptive AI** | Google Gemini API integration | ✅ Functional (`gemini-3.8-flash` / `gemini-3.8-pro`) |
| **Adaptive AI** | Multi-document upload (PDF/DOCX/TXT) | ✅ Functional with word/chunk counts |
| **Adaptive AI** | Grounded RAG with citations | ✅ Functional (prioritizes notes, cites source chunks) |
| **Adaptive AI** | Missing content explicit warning | ✅ Functional |
| **Adaptive AI** | 6 Learning Modes (Explain, Quiz, etc.)| ✅ Functional |
| **Adaptive AI** | Conversation history & management | ✅ Functional (New Chat, Clear, Copy, Regenerate) |
| **Dashboard** | Plan from tasks / Exams revision | ✅ Functional |
| **Caffeine Lab** | Pharmacokinetics & Hydration | ✅ Functional |
| **Soundscapes** | Web Audio ambient library (12 sounds)| ✅ Functional |
