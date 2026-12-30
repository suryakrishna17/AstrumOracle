# Astrum Oracle

[![CI](https://github.com/suryakrishna17/AstrumOracle/actions/workflows/ci.yml/badge.svg)](https://github.com/suryakrishna17/AstrumOracle/actions/workflows/ci.yml)

- **Live Observatory**: https://astrumoracle.sk17.workers.dev
- **Repository**: https://github.com/suryakrishna17/AstrumOracle

**Astrum Oracle** is an AI-powered **Vedic & Western Astrology, Numerology, and Tarot Observatory** built with React 19, TypeScript, Tailwind CSS v4, Cloudflare Workers + Workers AI, and `astronomy-engine`.

It pairs astronomical ephemeris precision (VSOP87, nutation, topocentric lunar parallax, Lahiri/KP/Raman ayanamsas) with Parashari & Tajika Jyotish, Chaldean & Lo Shu Numerology, a bespoke 78-card Tarot suite, plain-English life deductions, and conversational AI Q&A—all in an ad-free, responsive OLED obsidian interface.

---

## Key Features

### 1. Live Cosmic Life Pulse & Vedic-Default Natal Observatory
- **Vedic (Sidereal) Default + Western (Tropical) Toggle**: Opens directly in **Vedic** mode with **True Lahiri (Chitra)**, **KP (Krishnamurti)**, and **B.V. Raman** Ayanamsa options, **Mean/True Node**, **Topocentric Moon parallax toggle**, and **Sripati Bhava Chalit** house-shift badges.
- **Live Cosmic Life Pulse HUD**: Real-time radial alignment gauges (`0–100%`) across **Career & Drive**, **Love & Harmony**, **Money & Gains**, and **Focus & Study**, paired with **Abhijit Muhurta** peak hours and **Rahu Kaal** caution timing.
- **Interactive Bi-Wheel Scrubber**: Slide transit dates from `-30` to `+90` days directly around your natal chart wheel, inspect **Key Natal Aspects** and **90-Day Exact Peaks** with plain-English explanations, and switch cleanly between **Quick** (plain-English) and **Pro Telemetry** views.
- **Worldwide Location Search**: `/api/geocode` searches any city, town, or village globally (Open-Meteo + offline preset fallback) with date-aware historical DST/UTC offset resolution.

### 2. Full Vedic Jyotish, Dasha & Kundli Milan Studio
- **Divisional Charts & Varshaphal**: North Indian (Diamond) & South Indian (Square) Kundli charts across **D1 (Rashi)**, **D4 (Property & Home)**, **D7 (Creativity & Children)**, **D9 (Navamsa / Marriage)**, **D10 (Dashamsa / Career)**, **D12 (Parents & Heritage)**, and **SR (Tajika Varshaphal / Solar Return)**.
- **4-Level Vimshottari + 36-Year Yogini Dasha**: Interactive **Mahadasha → Antardasha → Pratyantardasha → Sookshma Dasha** drill-down with plain-English event forecasts, pitfalls, and recommended moves—cross-checked against **Yogini Dasha**.
- **Classical Parashari Shadbala & Ashtakavarga 337**: Full 6-fold strength (`Uchcha`, `Saptavargaja` across D1–D30, `Oja-Yugma`, `Kendra`, `Drekkana`, sunrise-anchored `Natonnata/Kala`, `Dig`, `Chesta`, `Naisargika`, and Parashari `Drishti`) plus 337-bindu **Sarvashtakavarga** tables.
- **Drik Panchang & Muhurta**: Daily Vara, Tithi, Nakshatra, Yoga, Karana with **exact local transition end times**, Sunrise/Sunset, **Abhijit Muhurta**, **Rahu Kaal / Yamaganda / Gulika Kaal**, and daytime **Choghadiya** slots.
- **30-Day Opportunity Heatmap & Birth-Time Verification**: Color-coded 30-day **Golden / Balanced / Mindful** calendar matrix plus milestone-based Dasha birth-time verification.
- **Kundli Milan Compatibility Studio**: Full-width 36-point Ashtakoota comparison with **Bhakoot friendship cancellation** and **Mangal Dosha Parihara** checks (from both Lagna & Moon, sign/house exceptions, Jupiter aspect, and mutual cancellation) plus AI compatibility readings.

### 3. Vedic (Chaldean & Lo Shu) + Pythagorean Numerology
- **Core Birth & Name Numbers**: Computes **Driver / Mulank**, **Life Path / Bhagyank** (preserving Master Numbers `11`, `22`, `33`), **Chaldean Name Number**, and Pythagorean **Expression / Soul Urge / Personality**.
- **Interactive 3×3 Lo Shu Grid**: Clickable grid highlighting active planes/arrows (*Mental*, *Emotional*, *Practical*, *Thought*, *Willpower*, *Action*, *Raj Yoga*, *Silver*) and missing digits with practical remedies.
- **Name Vibration Tester & 12-Month Cycle**: Live spelling/business-name compatibility tester plus **Personal Year / Month / Day** and 12-month forecast roadmap.

### 4. Ask Oracle Q&A, Tarot Sanctum & Astro-Tarot Synthesis
- **Ask Astrum Oracle Anything**: Conversational Q&A available inside **Natal Chart** and **Vedic Jyotish** with one-click prompts (*Career & Job Switch*, *Love & Marriage*, *Money & Finances*, *Education & Exams*) backed by your chart, Dashas, D9/D10, and Numerology.
- **78-Card Tarot Deck & Deck Fan**: Bespoke geometric Major Arcana art, **Daily (1)**, **Triad Horizon (3)**, and **Celtic Cross (10)** spreads, touch-swipeable **Hand-Pick Deck Fan**, Golden Dawn planetary resonances, and multi-turn Synthesis chat.
- **Sharing, Export & Journal**: URL-hash shareable charts (`#chart=...`), downloadable **1200×675 Cosmic Card PNG**, printable PDF observatory report, and local **Reading Journal** with reflection notes and JSON export.

---

## Tech Stack & AI Providers
- **Frontend**: React 19, Vite 7, TypeScript, Tailwind CSS v4, Lucide Icons (responsive across mobile, tablet, and desktop)
- **Edge & Backend**: Cloudflare Workers + Workers Static Assets (`cf` CLI / `@cloudflare/vite-plugin`), plus optional Express 5 Node server (`server/index.ts`)
- **Astronomy**: `astronomy-engine`
- **AI Providers**:
  - **Groq** (`gsk_...` auto-routed to `https://api.groq.com/openai/v1` with `openai/gpt-oss-120b` default & automatic model fallback)
  - **Cloudflare Workers AI** (`@cf/google/gemma-4-26b-a4b-it` edge binding fallback)
  - **Google Gemini** & any **OpenAI-compatible** endpoint (OpenAI, OpenRouter, local Ollama)
  - **Local Celestial Engine**: Deterministic plain-English fallback running offline with zero API keys

---

## Security Guardrails
- **SSRF Protection**: Client-supplied OpenAI-compatible `baseUrl` values are validated via `validateExternalAiBaseUrl` (`https://` required, blocking private/RFC1918/loopback/cloud-metadata IPs and embedded credentials; localhost permitted only in local dev).
- **Origin-Locked CORS & Rate Limiting**: Cross-origin `POST /api/oracle` calls from unknown origins return `403`, paired with per-IP sliding-window rate limiting (`429`) and strict payload/history role sanitization.
- **Security Headers & Secret Redaction**: `Content-Security-Policy` (`public/_headers` + Worker), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `x-goog-api-key` header auth for Gemini, and automatic redaction of API keys/bearer tokens in error logs.

---

## Getting Started

```bash
npm install
cp .env.example .env   # Optional: configure GEMINI_API_KEY or OPENAI_API_KEY (gsk_... for Groq)
npm run dev            # Runs locally in Cloudflare Workers runtime (cf dev)
```

- Local Cloudflare Dev Server: `http://localhost:5173`
- Node/Express Dev Server: `npm run dev:node` (`http://localhost:5173` + `http://localhost:3001`)

### Deploying to Cloudflare Workers

```bash
cf auth login          # Sign in once to your Cloudflare account
npm run build          # Builds Cloudflare Worker + Static Assets & Node dist-server
npm run deploy         # Runs cf deploy
```

Configure server-side AI secrets on Cloudflare Workers (or in **Workers & Pages → Settings → Variables and Secrets**):
```bash
npx wrangler secret put OPENAI_API_KEY --name astrumoracle   # Supports Groq gsk_... or OpenAI keys
# Optional: GEMINI_API_KEY, AI_BASE_URL, OPENAI_MODEL
```

### Scripts
- `npm run dev` — Run Vite + Cloudflare Worker (`cf dev`)
- `npm run dev:node` — Run Express API and Vite dev server concurrently
- `npm run build` — Build Cloudflare Worker bundle/assets (`cf build`) and compile Node fallback (`dist-server/`)
- `npm run deploy` — Deploy to Cloudflare Workers (`cf deploy`)
- `npm start` — Run compiled Node production server serving API + built assets
- `npm test` — Run all unit tests (`tests/*.test.ts` — 21 tests across 4 suites)
- `npm run typecheck` — Generate Cloudflare Worker types and run TypeScript checks across client, server, and Worker

### API Endpoints
- `GET /api/health` — Server status & configured AI provider availability
- `GET /api/geocode?q=...&date=...&time=...` — Worldwide city & historical timezone lookup
- `GET /api/panchang?date=...&tz=...&lat=...&lon=...` — Live Vedic Panchang (with transition end times) & daily Muhurta
- `POST /api/chart` — Compute full `NatalChart` from birth coordinates
- `POST /api/oracle` — Run streaming or JSON AI / Local Celestial readings (`natal`, `tarot`, `synthesis`, `milan`, `daily`, `monthly`, `numerology`, `chat`)
