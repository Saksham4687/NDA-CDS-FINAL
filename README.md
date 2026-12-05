# NDACDS – AI Powered Student Examination & Practice Portal

> **Learn. Practice. Test. Improve.**  
> **Designed & Developed by [Rivexta Technologies](https://rivexta.com)**

Production-ready online MCQ examination and AI-powered practice portal built for NDACDS aspirants (NDA, CDS, AFCAT, CAPF, SSB, ICG), designed to run on `exam.ndacds.com` while keeping the main institutional site `https://ndacds.com` separate and untouched.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, TypeScript)
- **Styling & UI:** Tailwind CSS, Radix UI primitives, Lucide React icons
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth + Row Level Security (RLS)
- **AI MCQ Engine:** Groq API & Google Gemini API (server-side only, Zod-validated JSON, rate-limit handling, provider switching)
- **Charts:** Recharts

## Official Colour System

Strictly White + Lavender + Light Grey:
- Primary Background: `#FFFFFF`
- Secondary Background: `#F7F6F8`
- Primary Accent: `#8064A2`
- Light Lavender: `#EDE4F7`
- Soft Lavender: `#F4EFFA`
- Dark Purple: `#44345D`
- Secondary Text: `#77717F`
- Border: `#E8E3EC`
- Success / Warning indicators: `#6D9B79` / `#D9A441`

---

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your credentials:
   ```bash
   cp .env.example .env.local
   ```

3. **Set up Supabase Database**
   - Open your Supabase project's **SQL Editor**
   - Run `supabase/migrations/001_initial_schema.sql`
   - Optionally run `supabase/seed.sql` to populate initial NDA/CDS/GAT subjects and topics (no fake students, rankings, or exam results are seeded).

4. **Create the Initial Admin Account**
   Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env.local` and run:
   ```bash
   npm run create-admin
   ```

5. **Run Development Server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## Scripts

- `npm run dev` – Start local development server
- `npm run build` – Create production build
- `npm run start` – Start production Node server
- `npm run typecheck` – Run TypeScript compiler check
- `npm run lint` – Run ESLint
- `npm run create-admin` – Securely create/update an administrator account in Supabase

---

For full production deployment, DNS (`exam.ndacds.com`), and database backup instructions, see [DEPLOYMENT.md](./DEPLOYMENT.md).
