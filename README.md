# NutriMind — AI-Powered Campus Nutrition & Mess Intelligence

NutriMind is a full-stack campus nutrition planning and meal-tracking application designed for university students. It combines prepaid hostel mess menus, paid canteen / Fresh & Green store add-ons, scientific **Mifflin–St Jeor** energy calculations, hydration tracking, cost expenditure analytics, and **Google Gemini AI** intelligence grounded in Indian food composition standards (**ICMR-NIN / IFCT 2017**).

---

## Table of Contents

1. [Core Features](#core-features)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Authentication & Data Persistence](#authentication--data-persistence)
5. [Firestore Schema & Security Rules](#firestore-schema--security-rules)
6. [Backend API Endpoints](#backend-api-endpoints)
7. [Gemini AI Resiliency Engine](#gemini-ai-resiliency-engine)
8. [Getting Started & Scripts](#getting-started--scripts)

---

## Core Features

### 1. Student Authentication (`src/components/auth/AuthView.tsx`)
- **Continue with Gmail (Google Sign-In)**: Uses Firebase Authentication (`GoogleAuthProvider` + `signInWithPopup`) with automatic Cloud Firestore profile, meal log, and hydration synchronization.
- **Email & Password Registration / Sign-In**: Backed by real Express server endpoints (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`, `/api/auth/profile`) using per-user salted `crypto.scrypt` password hashing, timing-safe comparison, and signed HMAC-SHA256 `HttpOnly` session cookies.
- **Authoritative Name Consistency**: The student's entered full name or Google display name is consistently synchronized across the dashboard greeting, sidebar, navigation dropdown, profile view, and PDF exports.

### 2. Onboarding & Profile Management (`OnboardingView.tsx`, `ProfileView.tsx`)
- **2-Step Profile Setup & Editing**:
  - **Step 1 — Basic Information**: Editable **Full Name**, **Age**, **Sex**, **Height (cm)**, **Weight (kg)**, **Activity Level** (`Sedentary`, `Lightly Active`, `Moderately Active`, `Very Active`), and natural-language **Primary Goal**.
  - **Step 2 — Preferences & Budget**: Dietary preference (`Vegetarian`, `Non-vegetarian`, `Eggetarian`), standard and custom allergen exclusions, food likes/dislikes, and per-meal canteen add-on budget (in INR `₹`).
- **Mifflin–St Jeor Target Calculation**: Computes Basal Metabolic Rate (BMR), Total Daily Energy Expenditure (TDEE), and macro/fibre targets dynamically, with optional Gemini AI goal analysis (`/api/gemini/calculate-targets`).

### 3. Student Dashboard (`DashboardView.tsx`, `WaterTracker.tsx`)
- Personalized daily overview showing progress meters for **Calories**, **Protein**, **Carbohydrates**, **Total Fat**, and **Dietary Fibre** against daily targets.
- Interactive **Daily Water Tracker** (`250 ml` glass increments) with target progress bar.
- Today's scheduled campus mess menu preview with quick navigation to meal logging and notifications (`NotificationModal.tsx`) powered by `/api/gemini/notification-advice`.

### 4. Daily Plan — Meal Builder & Portion Controls (`MealBuilderView.tsx`)
- **Flexible Meal Categories**: Supports standard categories (**Breakfast**, **Lunch**, **Snacks**, **Dinner**) plus user-created custom meal slots (e.g., **Pre-Workout**, **Post-Workout**, **Late Night**, **Brunch**, or custom names).
- **Interactive Portion Sliders & Serving Formatter**: Adjust serving multipliers (`0x` to `3x+`) for both prepaid mess dishes (`₹0`) and canteen / Fresh & Green add-ons, with customizable serving sizes in `gm` or `ml` (`servingSizeFormatter.ts`).
- **Live Nutritional Totals vs. Suggested Mealwise Nutrition**: Compares current meal intake side-by-side against Gemini-computed suggested mealwise calorie and macro targets (`/api/gemini/mealwise-nutrition`).
- **Deterministic Recommendation Engine (`recommendationEngine.ts`)**: Generates ranked meal + add-on combinations strictly enforcing dietary preferences, allergen exclusions, item availability, and budget limits.
- **AI Nutrition Advisor**: Interactive meal-context Q&A (`/api/gemini/advisor`) that recommends budget-safe and allergy-safe adjustments.

### 5. Meal History, Hydration & Cost Analytics (`MealHistoryView.tsx`)
- Filterable **Today**, **Last 7 Days**, and **Last 30 Days** analytics powered by `recharts` (calorie trend bar charts, macronutrient breakdown pie charts, hydration line charts, and daily canteen add-on spend tracking).
- Full CRUD log management (edit meal portions or delete records) and timestamped water container logging (`Glass`, `Bottle`, `Shaker`, `Flask`, `Custom`).
- **AI History & Cost Coach**: Conversational assistant (`/api/gemini/history-chatbot`) analyzing actual calorie/macro trends and `₹` spending.
- **PDF Reports (`pdfExport.ts`)**: Generates downloadable **Meal Plan PDF**, **Daily Intake Report PDF**, and **Date-Range Nutrition Report PDF** via `jspdf`.

### 6. Campus Menu Upload & Food Mapping (`UploadMenuView.tsx`, `menuParser.ts`)
- **Multi-Format Mess Menu Ingestion**: Upload `.xlsx`, `.xls`, `.csv`, `.txt`, pasted menu text, or menu images. Combines deterministic table/block parsing (`xlsx`) with Gemini multimodal extraction (`/api/gemini/extract-menu`).
- **Canteen & Fresh & Green Store Catalog**: Add, edit, filter, and toggle availability of paid campus store items.
- **Food Verification & Mapping**: Maps raw mess dish names to verified nutritional entries using `/api/gemini/map-foods`.

### 7. Settings (`SettingsView.tsx`)
- Manual nutrition target overrides (Calories, Protein, Carbs, Fat) with one-click reset to Mifflin–St Jeor defaults.
- Connected account & persistence status view, PDF meal plan download, and default campus catalog restoration.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, `lucide-react`, `recharts`, `jspdf`, `canvas-confetti`, `xlsx`
- **Backend**: Node.js, Express 4 (`tsx server.ts`), `@google/genai` (`gemini-3.8-flash`)
- **Authentication & Database**: Firebase (`firebase/auth` Google Sign-In, Cloud Firestore) + Express server-side password authentication (`.data/users.json`)
- **Security & Validation**: `@firebase/eslint-plugin-security-rules`, ESLint 10 flat config

---

## Project Structure

```text
.
├── server.ts                          # Express server, Auth APIs, Gemini proxy + Resiliency Engine, Vite SSR dev middleware
├── firebase-applet-config.json        # Provisioned Firebase project & Firestore database config
├── firebase-blueprint.json            # Canonical entity schemas & Firestore path definitions
├── firestore.rules                    # Hardened production Firestore security rules
├── DRAFT_firestore.rules              # Iterative rules draft validated by ESLint
├── firestore.rules.test.ts            # Adversarial "Dirty Dozen" security rule test matrix
├── security_spec.md                   # Security invariants & Red Team audit specification
├── eslint.config.mjs                  # ESLint configuration for Firestore security rules
├── package.json                       # Dependencies and npm scripts
├── index.html                         # App HTML entry point and font imports
├── metadata.json                      # App manifest & capabilities
└── src/
    ├── main.tsx                       # React entry point wrapped in ErrorBoundary
    ├── App.tsx                        # Auth readiness gate, Firestore/server sync, and view router
    ├── firebase.ts                    # Firebase App, Firestore (with firestoreDatabaseId), Auth, testConnection, handleFirestoreError
    ├── index.css                      # Tailwind CSS global styles
    ├── types/
    │   └── nutrition.ts               # Core TypeScript domain models
    ├── data/
    │   └── mockData.ts                # IFCT/NIN food catalog, 7-day sample mess menu, neutral profile template
    ├── services/
    │   ├── storageService.ts          # Reactive state & local caching synchronized with auth session
    │   └── firestoreSyncService.ts    # Cloud Firestore CRUD with blueprint clamping & error wrapping
    ├── utils/
    │   ├── apiClient.ts               # Client fetch wrapper with automatic 429/503 retry & backoff
    │   ├── menuParser.ts              # Excel/CSV/Text menu parser & dish nutrition estimator
    │   ├── nutritionCalculator.ts     # Mifflin-St Jeor BMR/TDEE, meal totals, and progress math
    │   ├── pdfExport.ts               # jsPDF meal plan & intake report generators
    │   ├── recommendationEngine.ts    # Allergy/diet/budget-safe meal + add-on optimizer
    │   └── servingSizeFormatter.ts    # Standardized gm/ml serving parser & formatter
    └── components/
        ├── auth/AuthView.tsx          # Gmail Sign-In + Email/Password Sign-In & Registration
        ├── common/ErrorBoundary.tsx   # Global React & Firestore error boundary
        ├── onboarding/OnboardingView.tsx # 2-step Create/Edit Profile with Basic Information & Name input
        ├── dashboard/                 # DashboardView, WaterTracker
        ├── dailyplan/                 # MealBuilderView & mealwise nutrition suggestions
        ├── history/                   # MealHistoryView, charts, water logs, AI coach
        ├── upload/                    # UploadMenuView (mess schedules, store items, mappings)
        ├── profile/                   # ProfileView & Mifflin-St Jeor AI target projector
        ├── settings/                  # SettingsView (macro overrides, PDF export, catalog reset)
        └── layout/                    # Navbar, Sidebar, NotificationModal
```

---

## Authentication & Data Persistence

NutriMind supports two real authentication flows (no mock or demo bypasses):

1. **Gmail (Google Sign-In)**:
   - Initiates Firebase Authentication via `signInWithPopup(auth, googleProvider)`.
   - Reads and writes user profile (`/users/{uid}`), logged meals (`/users/{uid}/meals/{mealId}`), and hydration logs (`/users/{uid}/waterLogs/{logId}`) directly to Cloud Firestore.
2. **Student Email & Password**:
   - Registers and verifies credentials against `server.ts` (`/api/auth/register`, `/api/auth/login`), persisting salted `scrypt` password hashes and user profiles in gitignored `.data/users.json`.
   - Authenticates requests via signed HMAC-SHA256 `HttpOnly; SameSite=None; Partitioned` session cookies and in-memory Bearer tokens (`GET /api/auth/me`, `PUT /api/auth/profile`, `POST /api/auth/logout`).

---

## Firestore Schema & Security Rules

All Cloud Firestore collections follow `/firebase-blueprint.json` and are protected by `/firestore.rules`:

- **`/users/{userId}`**: Private student profile (PII such as `email` and `name` strictly isolated to `request.auth.uid == userId`, with `allow list: if false` to prevent scraping).
- **`/users/{userId}/meals/{mealId}`**: Logged meals protected by a parent-existence Master Gate, immutable ownership/timestamp checks (`request.time`), strict key allowlists (`hasAll`/`hasOnly`), and bounded array/string sizes.
- **`/users/{userId}/waterLogs/{logId}`**: Hydration events protected by the same Master Gate, strict schema validation (`isValidWaterLog`), and `email_verified == true` write gate.

---

## Backend API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/status` | Server health and Gemini API configuration status |
| `POST` | `/api/auth/register` | Create a student account (`scrypt` hash + signed session) |
| `POST` | `/api/auth/login` | Authenticate student email & password |
| `GET` | `/api/auth/me` | Restore active student session from cookie/bearer token |
| `POST` | `/api/auth/logout` | Clear active student session cookie |
| `PUT` | `/api/auth/profile` | Persist profile updates for email/password students |
| `POST` | `/api/gemini/extract-menu` | Parse raw text or menu images into structured weekly meal schedules |
| `POST` | `/api/gemini/map-foods` | Suggest verified catalog matches for unmapped mess dishes |
| `POST` | `/api/gemini/advisor` | Context-aware meal adjustment advisor respecting allergies & budget |
| `POST` | `/api/gemini/calculate-targets` | Mifflin–St Jeor macro & calorie target projection from natural-language goals |
| `POST` | `/api/gemini/mealwise-nutrition` | Suggested calorie & macro breakdown per meal category |
| `POST` | `/api/gemini/notification-advice` | Actionable food recommendations & items to avoid for nutrition alerts |
| `POST` | `/api/gemini/history-chatbot` | Conversational analysis of intake history, trends, and `₹` add-on spend |

---

## Gemini AI Resiliency Engine

Both `server.ts` and `src/utils/apiClient.ts` guard against transient upstream throttling (`HTTP 429` / `503`):
- **Concurrency Limiter**: Throttles simultaneous server-side Gemini calls (`MAX_CONCURRENT_CALLS = 2`) with a FIFO queue.
- **Exponential Backoff Retries**: Automatically retries `429` and `503` responses with jittered delays and 9s per-call timeouts.
- **In-Memory Caching**: Caches target and mealwise nutrition projections (`10–30 min` TTL) to eliminate redundant API calls.
- **Deterministic Fallbacks**: Every AI route falls back cleanly to scientific Mifflin–St Jeor / regex / heuristic logic if the upstream model is temporarily unavailable or no API key is configured.

---

## Getting Started & Scripts

### Prerequisites
- Node.js 20+ (or Bun)
- Optional: `GEMINI_API_KEY` environment variable for live Gemini AI responses (see `.env.example`)

### Installation & Running

```bash
# Install dependencies
npm install

# Start full-stack Express + Vite dev server on port 3000
npm run dev
```

### Available npm Scripts

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `npm run dev` | `tsx server.ts` | Start Express backend + Vite middleware on port `3000` |
| `npm run build` | `vite build` | Build production frontend bundle into `dist/` |
| `npm run start` | `tsx server.ts` | Serve the application via Express |
| `npm run lint` | `tsc --noEmit` | Run strict TypeScript type checking |
| `npx eslint firestore.rules` | `eslint` | Validate Firestore security rules syntax & security checks |
