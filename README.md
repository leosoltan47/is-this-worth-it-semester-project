<div align="center">

```
 ██╗███████╗    ████████╗██╗  ██╗██╗███████╗    ██╗    ██╗ ██████╗ ██████╗ ████████╗██╗  ██╗    ██╗████████╗
 ██║██╔════╝    ╚══██╔══╝██║  ██║██║██╔════╝    ██║    ██║██╔═══██╗██╔══██╗╚══██╔══╝██║  ██║    ██║╚══██╔══╝
 ██║███████╗       ██║   ███████║██║███████╗    ██║ █╗ ██║██║   ██║██████╔╝   ██║   ███████║    ██║   ██║
 ██║╚════██║       ██║   ██╔══██║██║╚════██║    ██║███╗██║██║   ██║██╔══██╗   ██║   ██╔══██║    ██║   ██║
 ██║███████║       ██║   ██║  ██║██║███████║    ╚███╔███╔╝╚██████╔╝██║  ██║   ██║   ██║  ██║    ██║   ██║
 ╚═╝╚══════╝       ╚═╝   ╚═╝  ╚═╝╚═╝╚══════╝     ╚══╝╚══╝  ╚═════╝ ╚═╝  ╚═╝   ╚═╝   ╚═╝  ╚═╝    ╚═╝   ╚═╝
                          N O R T H   C Y P R U S
```

### Snap a receipt. Get the truth. Know in seconds if you're getting a fair price in Northern Cyprus.

<br>

[![Expo](https://img.shields.io/badge/Expo_55-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React_Native-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactnative.dev/)
[![Convex](https://img.shields.io/badge/Convex-6C47FF?style=for-the-badge)](https://convex.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Gemini](https://img.shields.io/badge/Google_Gemini-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://deepmind.google/technologies/gemini/)
[![Android](https://img.shields.io/badge/Android-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://www.android.com/)
[![MIT](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](./LICENSE)

<br>

[Why It Exists](#why-this-exists) · [What It Does](#what-it-does) · [Stack](#tech-stack) · [Architecture](#architecture) · [Run It](#getting-started)

</div>

## Why this exists

If you've shopped in Northern Cyprus, you know the feeling - you look at a price tag and genuinely have no idea if you're being charged fairly or being taken advantage of. There's no Amazon to compare against. No price history. Just vibes and hope.

This app fixes that. Point your camera at a receipt, and within seconds you'll know exactly where that price stands relative to the local market - with a source, a confidence score, and the cheapest alternative we could find.

It's not a complicated idea. But the execution matters a lot, and that's what this repo is about.

## Semester project scope

This clean presentation repo contains the implemented semester build:

- Expo React Native receipt flow: camera/gallery input, OCR review, product matching, verdict, explanation chat, and history screens
- Convex backend: catalog schema, product search, offer lookup, price scoring, receipt processing, history, and HTTP endpoints
- AI pipeline: Google Vision OCR, Gemini receipt structuring, and grounded Gemini verdict explanations
- Worker pipeline: local retailer ingestion, parsing, normalization, matching, dedupe, and quality validation tests
- Test coverage for backend validation, catalog behavior, worker ingestion, verdict IDs, history, and review queue helpers

## What it does

```
📸 Snap a receipt  →  🤖 OCR + AI parse  →  🔍 Match product  →  📊 Get verdict
```

**Capture or type** - Take a photo of any receipt, or search a product name manually. Supports English, Turkish, and Russian.

**AI does the reading** - Google Vision OCR extracts the text. Gemini structures it into clean line items with prices and currencies. You can edit anything before confirming.

**We check the market** - Your product gets matched against our North Cyprus price database, refreshed every 24 hours from tracked local sources.

**You get a verdict:**

| Label | Meaning |
|---|---|
| ✅ **Good** | You paid ≤ 92% of the local median - solid deal |
| 😐 **Average** | Within 8% of median either way - totally normal |
| ❌ **Ripoff** | You paid ≥ 108% of median - cheaper options exist |
| ⚠️ **Insufficient data** | Not enough offers to be confident - we won't fake a verdict |

**Cheapest alternative** - We show you the lowest valid in-stock price we tracked, with a source link and timestamp.

**Ask why** - Tap the chat button. Gemini explains the verdict in plain language, citing exact stores and prices. It only talks about what we actually found.

## Tech stack

| Layer | What | Why |
|---|---|---|
| Mobile | **React Native + Expo** | Cross-platform foundation, camera + gallery APIs, EAS build for direct APK distribution |
| Backend | **Convex** | Real-time queries, built-in scheduling, TypeScript-native - no REST glue code needed |
| Workers | **Google Cloud Run** | Stateless, scalable ingestion jobs; pay only when crawling |
| OCR | **Google Vision API** | Best-in-class text extraction from real-world receipt photos |
| AI | **Google Gemini** | Structured output for extraction, grounded explanation for the chatbot |
| Local cache | **SQLite / MMKV** | Verdict history stays fast and offline-accessible |
| Currency | **Daily FX sync** | USD default, TRY shown with a "last updated" timestamp - no stale conversions |

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                  Mobile App (Expo)                   │
│   Camera → OCR Review → Match → Verdict → Chat      │
└───────────────────┬─────────────────────────────────┘
                    │  Convex SDK
┌───────────────────▼─────────────────────────────────┐
│               Convex Backend                         │
│  queries / mutations / actions / cron jobs           │
│  Products · Offers · Verdicts · History · FX Rates   │
└──────────┬────────────────────┬────────────────────┬─┘
           │                    │                    │
    ┌──────▼──────┐   ┌─────────▼──────┐   ┌────────▼────────┐
    │ Google      │   │ Google Gemini  │   │ Cloud Run       │
    │ Vision OCR  │   │ (extract +     │   │ (ingestion      │
    │             │   │  explain)      │   │  workers, 24h)  │
    └─────────────┘   └────────────────┘   └─────────────────┘
```

The mobile app is intentionally thin - it renders and captures. Convex holds the state and orchestrates the AI calls. Cloud Run workers handle the crawler work on a schedule, keeping the backend clean.

## Project structure

```
/
├── mobile/                  ← Expo React Native app
│   ├── src/screens/         ← App screens
│   ├── src/components/      ← Shared UI components
│   ├── src/hooks/           ← Custom hooks (verdict, history, OCR)
│   └── assets/              ← Icons, splash, fonts
│
├── convex/                  ← Convex backend
│   ├── schema.ts            ← Single source of truth for all types
│   ├── products.ts
│   ├── offers.ts
│   ├── verdicts.ts
│   ├── receipts.ts          ← OCR + Gemini extraction action
│   ├── explain.ts           ← Gemini chatbot action
│   └── crons.ts             ← 24h refresh + daily FX sync
│
├── workers/                 ← Cloud Run ingestion workers
│   └── src/
│       ├── crawlers.ts      ← Per-source HTTP fetching
│       ├── parsers.ts       ← HTML/JSON/CSV extraction
│       ├── normalization.ts ← Brand/model/unit token pipeline
│       └── pipeline.ts      ← Orchestration + dedupe
│
├── tests/                   ← Backend regression tests
├── scripts/                 ← Validation helpers
└── README.md
```

## Getting started

**Mobile app:**
```bash
cd mobile
npm install
npx expo start
```

**Convex backend:**
```bash
npx convex dev
```

**AI environment:**
```bash
cp .env.example .env.local
npx convex env set GEMINI_API_KEY "your_gemini_key"
npx convex env set GOOGLE_CLOUD_VISION_API_KEY "your_vision_key"
```

**Ingestion workers (local demo):**
```bash
npm run workers:run -- --demo
```

**Full Cloud Run worker:**
```bash
npm run workers:serve
```

## Verdict engine

The scoring is deterministic and auditable. No black box.

```
Inputs:  All offers for a matched product in North Cyprus, age ≤ 7 days

Compute: medianTRY, minTRY, offerCount, sourceDiversity, staleness

Output:
  good        → userPrice ≤ 0.92 × medianTRY
  average     → 0.92 × median < userPrice < 1.08 × median
  ripoff      → userPrice ≥ 1.08 × medianTRY
  insufficient → offerCount < 3  OR  confidence < 0.55
```

The `insufficient` label exists precisely to avoid guessing when data is thin. A forced wrong verdict is worse than no verdict.

## App screens

```
Onboarding  →  Home (scan / search)  →  OCR Review  →  Product Match
     →  Verdict Card  →  Explanation Chat  →  History
```

The critical path - from camera tap to verdict - is designed to finish in **≤ 8 seconds for cached products** and ≤ 20 seconds for an uncached item triggering a live fetch.

## Privacy

We handle real receipts, so this is taken seriously:

- Receipt images are **encrypted at rest** and **auto-deleted after 24 hours**
- Only structured, parsed line items are kept - not the raw image or text
- Phone numbers, card fragments, and customer IDs are redacted before storage
- V1 uses anonymous device ID - no mandatory sign-in, no email, no name

## What's next

- [ ] iOS support
- [ ] Barcode scanner
- [ ] Electronics category
- [ ] User accounts and cross-device history
- [ ] Grocery and food category expansion
- [ ] Web dashboard for offer data management
- [ ] Docker + CI/CD with GitHub Actions

## Development phases

| # | Goal | Status |
|---|---|---|
| 1 | Repo scaffold, schema, Convex setup | ✅ Done |
| 2 | OCR pipeline (Vision → Gemini extraction) | ✅ Done |
| 3 | Product matching engine + verdict scoring | ✅ Done |
| 4 | First store ingestion worker (Cloud Run) | ✅ Done |
| 5 | Mobile UI - receipt flow + verdict card | 🔄 In progress |
| 6 | Gemini explanation chatbot (grounded) | ✅ Done |
| 7 | Currency layer (daily FX sync) | ⬜ |
| 8 | Internal QA APK → closed beta | ⬜ |
| 9 | Public APK release | ⬜ |

## License

[MIT](LICENSE)
