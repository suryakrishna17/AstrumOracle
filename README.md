# Astrum Oracle

[![CI](https://github.com/suryakrishna17/AstrumOracle/actions/workflows/ci.yml/badge.svg)](https://github.com/suryakrishna17/AstrumOracle/actions/workflows/ci.yml)

- **Live Observatory**: https://astrumoracle.sk17.workers.dev
- **Repository**: https://github.com/suryakrishna17/AstrumOracle

**Astrum Oracle** is an AI-powered **Western & Vedic Astrology + Tarot Observatory** built with React, TypeScript, Express, and `astronomy-engine`.

It combines JPL/VSOP87-level astronomical ephemeris calculations, Parashari & Tajika Jyotish timing systems, a complete 78-card Tarot deck, plain-English scenario deductions for non-astrologers, and multi-provider AI synthesis.

---

## Key Features

### 1. Dual-Tradition Astronomical Natal Chart
- **Real Ephemeris Math**: Computes geocentric longitudes for Sun, Moon, Mercury–Pluto, and Rahu/Ketu (**Mean Node** & **True Node** toggle) via `astronomy-engine`.
- **Western & Vedic Modes**:
  - **Western (Tropical)**: Interactive SVG Natal Wheel with **Whole Sign** and **Placidus** house systems, major aspects, Annual Profections, and upcoming **90-day exact transit peaks**.
  - **Vedic (Sidereal / True Lahiri Ayanamsa)**: Nutation-corrected Lahiri longitudes, all **27 Nakshatras & Padas**, Planetary Dignities (`Exalted`, `Own Sign`, `Debilitated`, `Combust`, `Rx`).
- **Worldwide Location Search**: Search any city, town, or village globally via `/api/geocode` (Open-Meteo + offline preset fallback) with date-aware historical DST / UTC offset resolution.

### 2. Vedic Jyotish & Kundli Milan Suite
- **North Indian (Diamond) & South Indian (Square) Kundli Charts** across **D1 (Rashi)**, **D9 (Navamsa)**, **D10 (Dashamsa)**, and **SR (Tajika Varshaphal / Solar Return)**.
- **3-Level Vimshottari Dasha**: Interactive **Mahadasha → Antardasha → Pratyantardasha** timeline.
- **Ashtakavarga**: Complete **337-bindu Sarvashtakavarga** & Bhinnashtakavarga tables.
- **Gochara, Sade Sati & Classical Yogas**: Moon-relative & Lagna-relative transits, Sade Sati phase detection, and Yoga detection (*Gajakesari, Budhaditya, Chandra-Mangala, Pancha Mahapurusha, Vargottama*).
- **Daily Panchang & 36-Point Ashtakoota Kundli Milan**: Vara, Tithi, Nakshatra, Yoga, Karana, 8-Koota compatibility scoring, and Mangal Dosha check.

### 3. Tarot Sanctum & Astro-Tarot Synthesis
- **Full 78-Card Deck** with upright/reversed meanings, sacred-geometry SVG card art, and Golden Dawn astrological correspondences.
- **Spreads**: Daily Celestial Draw (1), Triad Horizon (3), and Celtic Cross (10).
- **Astro-Tarot Synthesis**: Automatically links drawn cards to active natal planets, houses, and Ascendant, paired with interactive follow-up AI Oracle chat.

### 4. Plain-English Scenario Deductions & Forecasts
- **No-Jargon Deduction Panel**: Translates charts, houses, Dashas, Vargas, and Ashtakavarga into clear everyday explanations.
- **Daily & 30-Day Monthly Predictions**: Grounded in Daily Tara Bala, Moon transit house, Panchang, Pratyantardasha windows, and dated transit peaks.
- **Local Reading Journal**: Save profiles and readings with reflection notes and JSON export.

---

## Tech Stack
- **Frontend**: React 19, Vite 7, TypeScript, Tailwind CSS v4, Lucide Icons
- **Edge & Backend**: Cloudflare Workers + Workers Static Assets (`cf` CLI / `@cloudflare/vite-plugin`), plus optional Express 5 Node server (`server/index.ts`)
- **Astronomy**: `astronomy-engine`
- **AI Providers**: Google Gemini API, any OpenAI-compatible endpoint (OpenAI, OpenRouter, Ollama), plus a built-in deterministic **Local Celestial Engine** fallback (works out of the box with zero API key).

---

## Getting Started

```bash
npm install
cp .env.example .env   # Optional: configure GEMINI_API_KEY or OPENAI_API_KEY
npm run dev            # Runs locally in Cloudflare Workers runtime (cf dev)
```

- Local Cloudflare Dev Server: `http://localhost:5173`
- Legacy Node/Express Dev Server: `npm run dev:node` (`http://localhost:5173` + `http://localhost:3001`)

### Deploying to Cloudflare Workers

```bash
cf auth login          # Sign in once to your Cloudflare account
npm run build          # Builds Cloudflare Worker + Static Assets & Node dist-server
npm run deploy         # Runs cf deploy
```

To configure optional server-side AI keys on Cloudflare Workers:
```bash
npx wrangler secret put GEMINI_API_KEY --name astrumoracle
```

### Scripts
- `npm run dev` — Run Vite + Cloudflare Worker (`cf dev`)
- `npm run dev:node` — Run Express API and Vite dev server concurrently
- `npm run build` — Build Cloudflare Worker bundle/assets (`cf build`) and compile Node fallback (`dist-server/`)
- `npm run deploy` — Deploy to Cloudflare Workers (`cf deploy`)
- `npm start` — Run compiled Node production server serving API + built assets
- `npm test` — Run unit tests (`tests/*.test.ts`)
- `npm run typecheck` — Generate Cloudflare Worker types and run TypeScript checks across client, server, and Worker

### API Endpoints
- `GET /api/health` — Server status & configured `.env` AI provider availability
- `GET /api/geocode?q=...&date=...&time=...` — Worldwide city & historical timezone lookup
- `GET /api/panchang?date=...&tz=...` — Live Vedic Panchang
- `POST /api/chart` — Compute full `NatalChart` from birth coordinates
- `POST /api/oracle` — Run AI or Local Celestial interpretation (`natal`, `tarot`, `synthesis`, `milan`, `daily`, `monthly`, `chat`)
