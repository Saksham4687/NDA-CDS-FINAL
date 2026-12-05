# Production Deployment & Operations Guide (`exam.ndacds.com`)

**Designed & Developed by [Rivexta Technologies](https://rivexta.com)**

---

## 1. Supabase Database & Auth Setup

1. Create a production Supabase project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, execute:
   - `supabase/migrations/001_initial_schema.sql` (creates all 11 tables, indexes, triggers, `recalculate_leaderboard()` RPC, RLS policies, and the `portal-assets` storage bucket).
   - `supabase/seed.sql` (optional initial academic subjects and topics).
3. In **Authentication → URL Configuration**:
   - **Site URL:** `https://exam.ndacds.com`
   - **Redirect URLs:**
     - `https://exam.ndacds.com/reset-password`
     - `https://exam.ndacds.com/login`
4. Verify **Row Level Security (RLS)** is enabled on all 11 tables (`profiles`, `subjects`, `topics`, `questions`, `tests`, `test_questions`, `test_attempts`, `student_answers`, `leaderboard`, `announcements`, `admin_settings`).
   - Note: `questions` is strictly restricted to admins on direct client connections so `correct_option` and `explanation` are never exposed before submission.
5. Provision the administrator account securely via server CLI (never in frontend code):
   ```bash
   ADMIN_EMAIL=admin@ndacds.com ADMIN_PASSWORD="StrongPasswordHere" npm run create-admin
   ```

---

## 2. Required Environment Variables

Configure these in your hosting provider's encrypted Environment Variables panel (never commit `.env.local`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

NEXT_PUBLIC_APP_URL=https://exam.ndacds.com

GROQ_API_KEY=gsk_...
GEMINI_API_KEY=AIza...
AI_PROVIDER=groq
GROQ_MODEL=llama-3.3-70b-versatile
GEMINI_MODEL=gemini-2.0-flash
```

---

## 3. Frontend & Backend Hosting (Vercel or Self-Hosted Node.js)

### Option A: Vercel (Recommended for Next.js App Router)
1. Push the repository to a private GitHub/GitLab repository.
2. Import the project in Vercel, set Framework Preset to **Next.js**.
3. Add all environment variables from Section 2 for **Production** and **Preview**.
4. Deploy. Both frontend pages and `/api/*` backend routes deploy seamlessly.

### Option B: Self-Hosted Ubuntu VPS (Docker / PM2 + Nginx)
1. Build production bundle:
   ```bash
   npm ci
   npm run build
   ```
2. Start with PM2 on port `3000`:
   ```bash
   pm2 start npm --name "ndacds-portal" -- start
   ```
3. Reverse proxy HTTPS (`exam.ndacds.com`) to `127.0.0.1:3000` via Nginx + Certbot.

---

## 4. Domain & DNS Configuration (`exam.ndacds.com`)

Keep the main institutional website **`ndacds.com`** completely separate and untouched (`@` / `www` DNS records remain unchanged).

Add ONLY a subdomain record in your DNS manager:
- **Vercel:** Add `CNAME` record:
  - **Host / Name:** `exam`
  - **Target / Value:** `cname.vercel-dns.com`
- **Custom VPS:** Add `A` record:
  - **Host / Name:** `exam`
  - **Value:** `<VPS_PUBLIC_IP>`

Verify SSL/TLS certificate issuance for `https://exam.ndacds.com`.

---

## 5. Database Backup Strategy

1. **Supabase Automated Backups:** Enable Daily Backups (and Point-in-Time Recovery on Pro plans) in Supabase **Database → Backups**.
2. **Scheduled Logical Exports:** Run an automated nightly `pg_dump` (via GitHub Actions or cron) storing encrypted `.sql.gz` snapshots in private object storage:
   ```bash
   pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --no-acl -f ndacds_backup_$(date +%F).dump
   ```
3. **Retention:** Retain 7 daily, 4 weekly, and 3 monthly snapshots. Test restore quarterly against a staging Supabase project.
