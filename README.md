# Teks Academy — Real-Time Proctored Online Exam Portal

A production-ready, real-time online examination and multi-assessment portal built with **React (Vite), TypeScript, Tailwind CSS, Framer Motion, Lucide React, and Firebase (Firestore + Authentication)**, pre-loaded with **10 realistic AWS Solutions Architect / Cloud Practitioner questions** and ready for free deployment on **Vercel**.

---

## Key Features

- **Institute Multi-Faculty & Super Admin Role Architecture:**
  - **Super Admin:** Creates and manages **Shared Exam Events** (`exams` collection: exam title, schedule window, and student registration options) and controls Super Admin role assignments via `VITE_SUPER_ADMIN_EMAIL` or the **Lock Me as Super Admin** button inside the dashboard (`instituteConfig/roles`).
  - **Faculties:** Log into `/admin` (or `/faculty`) with their own email accounts, pick a Shared Exam Event, create their **Subject Paper** (`examSubjects` collection), upload CSV/JSON questions, toggle their subject Live/Inactive to conduct the exam, view **only their own students' results & marks**, and export **Excel (`.xlsx`)** marks sheets.
  - **Students:** Open the shared portal link, select the shared exam and **their enrolled subject**, fill in Name/Roll No/Department/Batch, and see **only their selected subject's questions**.
- **Multi-Assessment & Section-Based Question Papers:** Conduct multiple exams simultaneously. Organize each paper into **multiple sections with independent section timers** (e.g., 3 minutes for Section 1, 4 minutes for Section 2), per-section question limits, overall paper question limits, and optional question shuffling.
- **Bulk Upload Questions & Answers (CSV / JSON):** Import full question banks—including options, correct answers, sections, section timers, and per-question timers—directly from `.csv` or `.json` files inside the Admin Assessment Builder, with downloadable templates.
- **Strict Browser Lockdown (Anti-Cheat):**
  - Mandatory fullscreen mode enforced on exam start.
  - Real-time monitoring of `fullscreenchange`, `visibilitychange`, and `window.blur`.
  - Any fullscreen exit, tab switch, minimize, or focus loss **immediately terminates and auto-submits** the attempt with the exact violation reason logged.
  - Right-click context menus, copy/cut/paste/DevTools shortcuts, and browser back-navigation are disabled during an active exam.
- **Per-Question Countdown Timer (60s Default):**
  - Independent countdown timer per question (configurable per question/assessment).
  - Visual progress bar transitions to a pulsing **red warning state** below 10 seconds.
  - Auto-advances to the next question when time expires; forward-only navigation prevents returning to previous questions.
- **Real-Time Admin Dashboard (`/admin`):**
  - Protected by **Firebase Authentication** (Email/Password).
  - Live `onSnapshot` listeners update metrics, attempts, and violation logs instantaneously.
  - Track candidate attempt counts by Email/ID, filter by assessment or status, search, sort by score/time/timestamp, and inspect question-by-question breakdowns.
- **Local Demo Mode Fallback:** If `VITE_FIREBASE_*` variables in `.env` are empty, the portal automatically runs in Local Demo Mode using `localStorage` + `BroadcastChannel` for real-time cross-tab testing.

- **Built for 600+ Simultaneous Candidates:**
  - Candidate Lobby & Active Exam use lightweight one-time `getDocs`/`getDoc` reads with in-memory caching instead of 600+ open `onSnapshot` listeners.
  - Submissions include automatic jittered exponential-backoff retries plus local `sessionStorage` backup & manual retry recovery so burst traffic never drops an attempt.
  - Route-level code splitting keeps the candidate bundle lightweight over Vercel's Edge CDN, and Admin Dashboard includes paginated tables, deferred search, and 1-click CSV export.
  - **Firebase Quota Estimate (600 candidates):** ~600 exam reads + ~600 attempt writes = well inside Firebase Spark free tier daily limits (50,000 reads / 20,000 writes per day). For multi-cohort production events (>1,000 students/day), Firebase Blaze pay-as-you-go is recommended.

---

## Project Structure

```text
├── .env.example
├── firestore.rules
├── vercel.json
└── src/
    ├── components/
    │   ├── AttemptsTable.tsx
    │   ├── CandidateBreakdownModal.tsx
    │   ├── ExamCompletionScreen.tsx
    │   ├── ExamManagerModal.tsx
    │   ├── MetricCard.tsx
    │   ├── Navbar.tsx
    │   ├── QuestionCard.tsx
    │   └── QuestionTimerBar.tsx
    ├── data/
    │   └── sampleExams.ts          # 10 pre-loaded AWS MCQs (60s default timer)
    ├── firebase/
    │   ├── auth.ts                 # Firebase Auth + Demo Mode auth
    │   ├── config.ts               # Reads VITE_FIREBASE_* env vars
    │   └── examService.ts          # Firestore onSnapshot + Demo Mode sync
    ├── hooks/
    │   └── useExamLockdown.ts      # Fullscreen, blur, tab-switch, anti-cheat hook
    ├── pages/
    │   ├── ActiveExamPage.tsx
    │   ├── AdminDashboardPage.tsx
    │   └── ExamLobbyPage.tsx
    ├── types/
    │   └── exam.ts
    └── utils/
        └── formatters.ts
```

---

## Deployment & Setup Guide

### 1. Set Up Free Firebase Project (Firestore + Email/Password Auth)

1. Go to the [Firebase Console](https://console.firebase.google.com/) and click **Add project** (Spark / Free tier).
2. **Enable Authentication:**
   - Open **Build → Authentication → Get started**.
   - Under **Sign-in method**, enable **Email/Password** and save.
   - Go to the **Users** tab and click **Add user** to create your Admin email and password.
3. **Create Firestore Database:**
   - Open **Build → Firestore Database → Create database**.
   - Choose **Start in production mode** and select your nearest region.
4. **Apply Firestore Security Rules:**
   - Open the **Rules** tab in Firestore Database and paste the contents of [`firestore.rules`](./firestore.rules), then click **Publish**.
   - These rules allow candidates to submit attempts (`create` on `attempts`) and read active exams (`read` on `exams`), while restricting all attempt analytics reads and exam management writes strictly to the authenticated Admin (`request.auth != null`).
5. **Register Web App & Copy Credentials:**
   - Go to **Project Settings (gear icon) → General → Your apps → Web (`</>`)**.
   - Register the app and copy the `firebaseConfig` values (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).

---

### 2. Run the App Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Paste your Firebase credentials into `.env` (`VITE_FIREBASE_*`).
   - *(Optional)* Leave `.env` empty to test immediately in **Local Demo Mode** (Super Admin login: `TeksacademyD@gmail.com` / `TeksacademY@2026`).
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Once logged into `/admin` with your Super Admin account, click **Load TCRA Exam & Papers** (if Firestore `exams` is empty) or create your own assessments.

---

### 3. Deploy for Free to Vercel

1. Push this project to a GitHub, GitLab, or Bitbucket repository.
2. Go to [Vercel](https://vercel.com/new) and import your repository.
3. Keep the detected framework preset as **Vite** (`npm run build`, output directory `dist`).
4. Expand **Environment Variables** and add all 6 keys from `.env.example`:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
5. Click **Deploy**.
   - The included [`vercel.json`](./vercel.json) configures SPA rewrites (`/(.*) -> /index.html`) so direct routes like `/admin` and `/exam/:examId` work seamlessly on refresh.
6. *(Important)* In Firebase Console → **Authentication → Settings → Authorized domains**, add your deployed `*.vercel.app` domain if not already listed.
