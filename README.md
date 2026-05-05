# ☁️ Jollify: Cloud & Channel

**Version 6.0** · Built with React Native (Expo) + Supabase

A secure cloud storage and community channel app — with fast file backups, public/private channels, DMCA moderation, and high-speed transfers.

---

## Tech Stack

| Layer       | Technology                     |
|-------------|-------------------------------|
| Framework   | React Native 0.74 + Expo 51   |
| Navigation  | Expo Router (file-based)       |
| Backend     | Supabase (Auth + DB + Storage) |
| Build/Deploy| EAS Build + EAS Submit         |
| Language    | TypeScript (strict)            |

---

## Features

- **Auth** — Email/password sign up & login, secure session via expo-secure-store
- **Cloud Storage** — Upload photos, videos, documents from device with real-time progress tracking
- **File Browser** — Filter by category (Photos / Videos / Docs / Audio), search, share, delete
- **Channels** — Create public or private channels; public channels go through a 7-day moderation review
- **DMCA** — Content reporting and takedown request flow built in
- **Profile** — Storage plan meter, auto-backup toggle, Wi-Fi-only uploads, account management
- **Dark Theme** — Full dark UI, safe area aware, Android & iOS

---

## Project Structure

```
jollify/
├── app/
│   ├── _layout.tsx           Root layout, auth guard
│   ├── (auth)/
│   │   ├── login.tsx
│   │   └── signup.tsx
│   └── (tabs)/
│       ├── _layout.tsx       Bottom tab bar
│       ├── index.tsx         Home dashboard
│       ├── files.tsx         File browser
│       ├── channels.tsx      Channels
│       └── profile.tsx       Profile & settings
├── lib/
│   ├── supabase.ts           Supabase client + DB types
│   ├── storage.ts            Upload/download/delete service
│   └── channels.ts           Channel operations
├── hooks/
│   ├── useAuth.ts            Session + profile state
│   └── useFiles.ts           File upload/transfer state
├── constants/
│   └── theme.ts              Colors, spacing, typography
└── supabase/
    └── schema.sql            Full DB schema + RLS + storage
```

---

## Setup

### 1. Clone & Install

```bash
git clone https://github.com/yourorg/jollify.git
cd jollify
npm install
```

### 2. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) → New Project
2. Open **SQL Editor** → paste the contents of `supabase/schema.sql` → Run
3. Go to **Storage** → confirm the `user-files` bucket was created
4. Copy your **Project URL** and **anon/public key** from Settings → API

### 3. Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:
```
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
```

Also update `app.json` → `extra`:
```json
"extra": {
  "supabaseUrl": "https://xxxx.supabase.co",
  "supabaseAnonKey": "eyJhbGciOiJIUzI1NiIs..."
}
```

### 4. Run Locally

```bash
# Start Expo dev server
npm start

# Run on Android emulator / device
npm run android
```

---

## Play Store Build (EAS)

### Prerequisites

```bash
npm install -g eas-cli
eas login       # Log in with your Expo account
```

### One-time EAS project setup

```bash
eas build:configure
```

Update `app.json` → `extra.eas.projectId` with your EAS project ID.

### Build APK (internal testing)

```bash
eas build --platform android --profile preview
```

This produces a signed `.apk` you can install directly on any Android device.

### Build AAB (Play Store submission)

```bash
eas build --platform android --profile production
```

This produces a `.aab` (Android App Bundle) ready for Google Play.

### Submit to Play Store

```bash
# Requires google-play-key.json (service account from Google Play Console)
eas submit --platform android
```

---

## Play Store Checklist

| Item                          | Status |
|-------------------------------|--------|
| App icon (512×512 PNG)        | ☐ Add to assets/ |
| Feature graphic (1024×500)    | ☐ Upload in Play Console |
| Screenshots (phone + tablet)  | ☐ Use Expo Go or emulator |
| Short description (80 chars)  | "Secure cloud storage & community channels" |
| Full description              | See below |
| Content rating                | Teen / Medium Maturity |
| Privacy policy URL            | Required — host at jollifycloud.com/privacy |
| Data safety form              | Declare: files, account info, usage data |
| Target API level              | 34 (Android 14) — set by Expo 51 |
| Signing keystore              | Auto-managed by EAS |

### Play Store Description (copy-paste ready)

```
Jollify: Cloud & Channel is your all-in-one secure cloud storage and community platform.

☁️ CLOUD STORAGE
Instantly back up your photos, videos, and documents. Access them from anywhere, anytime. Your files are encrypted and stored securely.

⚡ HIGH-SPEED TRANSFERS
Optimized upload and download engine with real-time progress tracking. Resume interrupted transfers automatically.

📡 COMMUNITY CHANNELS
Create public or private channels to share content with the world or just your team. Public channels go through a 7-day moderation review to keep the community safe.

🛡️ SAFE & MODERATED
Built-in DMCA takedown system, content moderation tools, and a 7-day approval process for new public channels.

📦 PLANS
• Free — 15 GB cloud storage
• Pro — 100 GB
• Enterprise — 1 TB

Developer: Jollify Cloud Space
```

---

## Required Assets

Place in `assets/`:

| File                  | Size        | Notes                  |
|-----------------------|-------------|------------------------|
| `icon.png`            | 1024×1024   | App icon (no alpha)    |
| `adaptive-icon.png`   | 1024×1024   | Android adaptive icon  |
| `splash.png`          | 1242×2436   | Splash screen          |
| `favicon.png`         | 32×32       | Web only               |

Use a dark background (`#0d1117`) with the Jollify cloud logo centered.

---

## Environment Variables Reference

| Variable                      | Where to get it              |
|-------------------------------|------------------------------|
| `EXPO_PUBLIC_SUPABASE_URL`    | Supabase → Settings → API    |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API  |

---

## Supabase Storage Setup

The schema automatically creates the `user-files` bucket. Verify in Supabase dashboard:

- **Bucket:** `user-files` (private)
- **Max file size:** 1 GB
- **RLS:** Users can only access `{uid}/...` paths

---

## License

Proprietary · © 2026 Jollify Cloud Space
