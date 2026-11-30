# VoiceEco — Team EcoNova

**Your Voice. Your Community. A Cleaner Tomorrow.**

VoiceEco is a mobile-first civic sanitation and environmental reporting web application that enables citizens to report illegal garbage dumping, overflowing municipal bins, and plastic waste in **Telugu (`తెలుగు`)**, **Hindi (`हिन्दी`)**, and **English** using browser voice recognition or text, paired with pixel-level AI image waste verification, OpenStreetMap hotspot mapping, and a sanitation officer dispatch dashboard.

## Architecture Overview

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Leaflet + OpenStreetMap
- **Backend:** Express (`server.ts`) serving both `/api/*` endpoints and the Vite SPA
- **Database:** Persistent SQLite (`better-sqlite3` at `data/voiceeco.db`) with atomic sequential ticket IDs (`EG-2026-0001`, etc.) and clearly flagged sample reference records (`DEMO-2026-0001`–`DEMO-2026-0004`)
- **AI Waste Detection:** Server-side `@google/genai` vision analysis (`gemini-4-hydrogen`) inspecting actual uploaded image pixels — never exposing `GEMINI_API_KEY` to the browser and never fabricating AI results when unconfigured

## Prerequisites

- Node.js `>= 20` (recommended `22.x`) and npm
- A `GEMINI_API_KEY` in environment variables / `.env` for live AI photograph verification
- Optional: Docker & Docker Compose for containerized deployment

## Local Setup & Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set your server-side API key:
   ```bash
   cp .env.example .env
   ```
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   APP_URL=http://localhost:3000
   PORT=3000
   SQLITE_DB_PATH=./data/voiceeco.db
   ```

3. **Run in development mode (Express API + Vite middleware on port 3000):**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Type-check & build for production:**
   ```bash
   npm run lint
   npm run build
   npm run start
   ```

## Running with Docker Compose

1. Export or place `GEMINI_API_KEY` in `.env` in the project root.
2. Build and start the container:
   ```bash
   docker compose up --build -d
   ```
3. Visit [http://localhost:3000](http://localhost:3000). Complaint records persist across container restarts in the `voiceeco_data` volume (`/app/data/voiceeco.db`).
4. Stop containers:
   ```bash
   docker compose down
   ```

## API Endpoints

- `GET /api/health` — Returns backend status, SQLite storage mode, and whether `GEMINI_API_KEY` is configured
- `POST /api/analyze-waste` — Analyzes uploaded base64 photograph pixels via Gemini Vision and returns structured `{ classification, headlineMessage, visibleEvidence, explanation, confidence, isRealAI }`
- `GET /api/complaints` — Lists complaints with optional `status`, `category`, `q`, and `includeDemo` filters
- `GET /api/complaints/:id` — Looks up a single complaint by ID (e.g., `EG-2026-0001`)
- `POST /api/complaints` — Validates and persists a new citizen complaint with sequential ID generation
- `PATCH /api/complaints/:id` — Updates officer status (`Submitted`, `Assigned`, `In Progress`, `Resolved`), assigned unit, and notes
- `GET /api/stats` — Returns separate impact metrics for real citizen submissions vs. sample reference records

## Hackathon Verification & Testing Checklist

1. **AI Image Waste Detection (Report Tab):**
   - Click **Clean Park & Road** in the quick verification strip and click **Analyze Photo with AI** -> Verify result is `CLEAN` with *"No visible waste detected. The location appears clean."* (confirm clean roads, green gardens, and natural dry leaves are not misclassified as waste).
   - Click **Plastic Bottles & Wrappers** -> Verify result is `WASTE` with visible evidence of discarded bottles and wrappers.
   - Click **Overflowing Bin** -> Verify result is `WASTE` with visible evidence of overflowing bin and spilled bags.
   - Click **Blurry / Dark Scene** -> Verify result is `UNCERTAIN` with *"Unable to determine waste presence. Please upload a clearer image."*
   - Upload your own photos of garbage piles, green gardens, or clean roads to verify real pixel analysis.
2. **Multilingual Voice & Text Submission:**
   - Switch between **English**, **తెలుగు**, and **हिन्दी**, test microphone dictation (where supported by browser) or manual text entry, click **Detect GPS** (or enter an address), and submit to receive `EG-2026-0001`.
3. **Complaint Tracking & Officer Updates:**
   - Click **Track Complaint** on the confirmation banner (or search `EG-2026-0001` in **Track**).
   - Open **Officer**, select `EG-2026-0001`, change status to **In Progress**, add an assigned unit and officer notes, and save.
   - Return to **Track** and **Map & Impact** to verify the updated status, timestamps, map pin color, and separated **Real Submitted** vs **Sample Reference** counts.
