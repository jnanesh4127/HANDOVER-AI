# Handover AI — Universal Digital Handover & Organizational Knowledge Continuity Platform

**Never Lose Knowledge. Never Interrupt Progress.**

Handover AI is a full-stack enterprise continuity platform designed for companies, colleges, technical clubs, NGOs, startups, and government departments. It captures operational responsibilities, extracts structured knowledge from documents with Gemini AI, detects missing information and dependency bottlenecks, assesses successor readiness, and enforces human-in-the-loop approvals.

## Architecture

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router, Recharts, React Flow (`@xyflow/react`), Lucide Icons, Sonner
- **Backend:** Express.js + TypeScript (`server.ts`, `src/server/*`), Multer + Mammoth document parsing, Firebase Admin ID token verification, `@google/genai` (`gemini-4-hydrogen`)
- **Database & Auth:** Firebase Authentication (Google Sign-In, Email/Password, Password Reset, Email Verification), Cloud Firestore (`firestore.rules`), Firebase Storage (`storage.rules`)

## Environment Setup

1. Configure secrets in AI Studio **Settings > Secrets** (or `.env` for local runs based on `.env.example`):
   - `GEMINI_API_KEY`: Required for server-side Gemini AI extraction, gap analysis, quiz generation, dependency risk intelligence, and the English/Kannada assistant.
   - `APP_URL`: Service URL.
2. Firebase client configuration lives in `firebase-applet-config.json`.
3. Deploy Firestore rules (`firestore.rules`) and optionally Storage rules (`storage.rules`).

## Scripts

- `npm run dev`: Starts Express + Vite dev server on port `3000`.
- `npm run lint`: Runs TypeScript type checking (`tsc --noEmit`).
- `npm run build`: Builds the production frontend bundle into `dist/`.
- `npm start`: Serves the full-stack app via `tsx server.ts`.
