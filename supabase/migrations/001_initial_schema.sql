-- ============================================================================
-- NDACDS – AI Powered Student Examination & Practice Portal
-- Complete PostgreSQL / Supabase Database Schema & Row Level Security (RLS)
-- Designed & Developed by Rivexta Technologies (https://rivexta.com)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. PROFILES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  mobile_number TEXT,
  prn_roll_number TEXT UNIQUE,
  college_department TEXT,
  academic_year TEXT,
  profile_photo_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_prn ON public.profiles(prn_roll_number);
CREATE INDEX IF NOT EXISTS idx_profiles_active ON public.profiles(is_active);

-- ============================================================================
-- 2. SUBJECTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subjects_active ON public.subjects(is_active);

-- ============================================================================
-- 3. TOPICS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  unit TEXT NOT NULL DEFAULT 'General',
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(subject_id, unit, name)
);

CREATE INDEX IF NOT EXISTS idx_topics_subject ON public.topics(subject_id);

-- ============================================================================
-- 4. QUESTIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  topic_id UUID REFERENCES public.topics(id) ON DELETE SET NULL,
  unit_name TEXT,
  topic_name TEXT,
  question_text TEXT NOT NULL,
  question_hash TEXT NOT NULL UNIQUE,
  option_a TEXT NOT NULL,
  option_b TEXT NOT NULL,
  option_c TEXT NOT NULL,
  option_d TEXT NOT NULL,
  correct_option TEXT NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
  explanation TEXT NOT NULL DEFAULT '',
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'ai_groq', 'ai_gemini', 'bulk_csv', 'bulk_json')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_questions_subject_status ON public.questions(subject_id, status);
CREATE INDEX IF NOT EXISTS idx_questions_topic_status ON public.questions(topic_id, status);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON public.questions(difficulty);
CREATE INDEX IF NOT EXISTS idx_questions_status ON public.questions(status);

-- ============================================================================
-- 5. TESTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  topic_id UUID REFERENCES public.topics(id) ON DELETE SET NULL,
  mode TEXT NOT NULL DEFAULT 'exam' CHECK (mode IN ('practice', 'exam')),
  difficulty TEXT NOT NULL DEFAULT 'Mixed' CHECK (difficulty IN ('Easy', 'Medium', 'Hard', 'Mixed')),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  total_questions INTEGER NOT NULL DEFAULT 0,
  positive_marks NUMERIC(6,2) NOT NULL DEFAULT 4.00 CHECK (positive_marks > 0),
  negative_marks NUMERIC(6,2) NOT NULL DEFAULT 1.00 CHECK (negative_marks >= 0),
  total_marks NUMERIC(8,2) NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 1 CHECK (max_attempts >= 0),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_published BOOLEAN NOT NULL DEFAULT false,
  is_ai_generated_practice BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tests_published ON public.tests(is_published);
CREATE INDEX IF NOT EXISTS idx_tests_subject ON public.tests(subject_id);
CREATE INDEX IF NOT EXISTS idx_tests_mode ON public.tests(mode);

-- ============================================================================
-- 6. TEST_QUESTIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.test_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id UUID NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  question_order INTEGER NOT NULL DEFAULT 1,
  marks_override NUMERIC(6,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(test_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_test_questions_test ON public.test_questions(test_id, question_order);

-- ============================================================================
-- 7. TEST_ATTEMPTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.test_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id UUID NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  mode TEXT NOT NULL DEFAULT 'exam' CHECK (mode IN ('practice', 'exam')),
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'auto_submitted')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  time_taken_seconds INTEGER NOT NULL DEFAULT 0,
  total_questions INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  unattempted_count INTEGER NOT NULL DEFAULT 0,
  marks_obtained NUMERIC(8,2) NOT NULL DEFAULT 0,
  max_marks NUMERIC(8,2) NOT NULL DEFAULT 0,
  accuracy_percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(test_id, student_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_attempts_student ON public.test_attempts(student_id, status);
CREATE INDEX IF NOT EXISTS idx_attempts_test ON public.test_attempts(test_id, status);
CREATE INDEX IF NOT EXISTS idx_attempts_submitted ON public.test_attempts(submitted_at DESC);

-- ============================================================================
-- 8. STUDENT_ANSWERS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.student_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.test_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  selected_option TEXT CHECK (selected_option IN ('A', 'B', 'C', 'D')),
  is_marked_for_review BOOLEAN NOT NULL DEFAULT false,
  is_correct BOOLEAN,
  marks_awarded NUMERIC(6,2) NOT NULL DEFAULT 0,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(attempt_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_student_answers_attempt ON public.student_answers(attempt_id);

-- ============================================================================
-- 9. LEADERBOARD TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.leaderboard (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  total_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_max_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_correct INTEGER NOT NULL DEFAULT 0,
  total_incorrect INTEGER NOT NULL DEFAULT 0,
  total_attempted_questions INTEGER NOT NULL DEFAULT 0,
  tests_attempted INTEGER NOT NULL DEFAULT 0,
  accuracy_percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  best_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  total_time_seconds INTEGER NOT NULL DEFAULT 0,
  rank INTEGER,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_rank ON public.leaderboard(rank ASC);
CREATE INDEX IF NOT EXISTS idx_leaderboard_score ON public.leaderboard(total_marks DESC, accuracy_percentage DESC, total_time_seconds ASC);

-- ============================================================================
-- 10. ANNOUNCEMENTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  image_url TEXT,
  is_important BOOLEAN NOT NULL DEFAULT false,
  is_published BOOLEAN NOT NULL DEFAULT true,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  scheduled_for TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_published ON public.announcements(is_published, published_at DESC);

-- ============================================================================
-- 11. ADMIN_SETTINGS TABLE (Singleton Row id = 1)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.admin_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  allow_student_registration BOOLEAN NOT NULL DEFAULT true,
  pyq_redirect_url TEXT NOT NULL DEFAULT 'https://ndacds.com',
  pyq_title TEXT NOT NULL DEFAULT 'Previous Year Question Papers (PYQ)',
  pyq_description TEXT NOT NULL DEFAULT 'Access NDA, CDS, AFCAT, CAPF, SSB & ICG previous year question papers on ndacds.com',
  show_roll_number_on_leaderboard BOOLEAN NOT NULL DEFAULT true,
  show_full_name_on_leaderboard BOOLEAN NOT NULL DEFAULT true,
  default_positive_marks NUMERIC(6,2) NOT NULL DEFAULT 4.00,
  default_negative_marks NUMERIC(6,2) NOT NULL DEFAULT 1.00,
  ai_provider TEXT NOT NULL DEFAULT 'groq' CHECK (ai_provider IN ('groq', 'gemini')),
  maintenance_mode BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.admin_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- TRIGGERS & HELPER FUNCTIONS
-- ============================================================================

-- Generic updated_at trigger
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_subjects_updated_at ON public.subjects;
CREATE TRIGGER trg_subjects_updated_at BEFORE UPDATE ON public.subjects FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_topics_updated_at ON public.topics;
CREATE TRIGGER trg_topics_updated_at BEFORE UPDATE ON public.topics FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_questions_updated_at ON public.questions;
CREATE TRIGGER trg_questions_updated_at BEFORE UPDATE ON public.questions FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_tests_updated_at ON public.tests;
CREATE TRIGGER trg_tests_updated_at BEFORE UPDATE ON public.tests FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_attempts_updated_at ON public.test_attempts;
CREATE TRIGGER trg_attempts_updated_at BEFORE UPDATE ON public.test_attempts FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_announcements_updated_at ON public.announcements;
CREATE TRIGGER trg_announcements_updated_at BEFORE UPDATE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_admin_settings_updated_at ON public.admin_settings;
CREATE TRIGGER trg_admin_settings_updated_at BEFORE UPDATE ON public.admin_settings FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Helper function to check admin role safely without RLS recursion
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_active = true
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Auto-create student profile on auth.users signup (never trusts client role)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    role,
    full_name,
    email,
    mobile_number,
    prn_roll_number,
    college_department,
    academic_year,
    profile_photo_url
  )
  VALUES (
    NEW.id,
    'student',
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'mobile_number',
    NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'prn_roll_number', '')), ''),
    NEW.raw_user_meta_data->>'college_department',
    NEW.raw_user_meta_data->>'academic_year',
    NEW.raw_user_meta_data->>'profile_photo_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Recalculate global leaderboard ranks from submitted attempts
CREATE OR REPLACE FUNCTION public.recalculate_leaderboard()
RETURNS VOID AS $$
BEGIN
  INSERT INTO public.leaderboard (
    student_id,
    total_marks,
    total_max_marks,
    total_correct,
    total_incorrect,
    total_attempted_questions,
    tests_attempted,
    accuracy_percentage,
    best_score,
    total_time_seconds,
    updated_at
  )
  SELECT
    p.id AS student_id,
    COALESCE(SUM(ta.marks_obtained), 0) AS total_marks,
    COALESCE(SUM(ta.max_marks), 0) AS total_max_marks,
    COALESCE(SUM(ta.correct_count), 0)::INTEGER AS total_correct,
    COALESCE(SUM(ta.incorrect_count), 0)::INTEGER AS total_incorrect,
    COALESCE(SUM(ta.correct_count + ta.incorrect_count), 0)::INTEGER AS total_attempted_questions,
    COUNT(ta.id)::INTEGER AS tests_attempted,
    CASE
      WHEN COALESCE(SUM(ta.correct_count + ta.incorrect_count), 0) > 0
      THEN ROUND((COALESCE(SUM(ta.correct_count), 0)::NUMERIC / SUM(ta.correct_count + ta.incorrect_count)::NUMERIC) * 100, 2)
      ELSE 0
    END AS accuracy_percentage,
    COALESCE(MAX(ta.marks_obtained), 0) AS best_score,
    COALESCE(SUM(ta.time_taken_seconds), 0)::INTEGER AS total_time_seconds,
    now() AS updated_at
  FROM public.profiles p
  INNER JOIN public.test_attempts ta
    ON ta.student_id = p.id
    AND ta.status IN ('submitted', 'auto_submitted')
  WHERE p.role = 'student' AND p.is_active = true
  GROUP BY p.id
  ON CONFLICT (student_id) DO UPDATE SET
    total_marks = EXCLUDED.total_marks,
    total_max_marks = EXCLUDED.total_max_marks,
    total_correct = EXCLUDED.total_correct,
    total_incorrect = EXCLUDED.total_incorrect,
    total_attempted_questions = EXCLUDED.total_attempted_questions,
    tests_attempted = EXCLUDED.tests_attempted,
    accuracy_percentage = EXCLUDED.accuracy_percentage,
    best_score = EXCLUDED.best_score,
    total_time_seconds = EXCLUDED.total_time_seconds,
    updated_at = now();

  -- Remove entries with zero submitted attempts
  DELETE FROM public.leaderboard l
  WHERE NOT EXISTS (
    SELECT 1 FROM public.test_attempts ta
    WHERE ta.student_id = l.student_id AND ta.status IN ('submitted', 'auto_submitted')
  );

  -- Update dense ranks: 1. Higher marks, 2. Higher accuracy, 3. Lower time
  WITH ranked AS (
    SELECT
      id,
      ROW_NUMBER() OVER (
        ORDER BY total_marks DESC, accuracy_percentage DESC, total_time_seconds ASC
      ) AS computed_rank
    FROM public.leaderboard
  )
  UPDATE public.leaderboard l
  SET rank = r.computed_rank
  FROM ranked r
  WHERE l.id = r.id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "Students view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Students update own safe profile fields" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (
    public.is_admin() OR (
      auth.uid() = id
      AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
      AND is_active = (SELECT is_active FROM public.profiles WHERE id = auth.uid())
    )
  );

CREATE POLICY "Admins insert profiles" ON public.profiles
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete profiles" ON public.profiles
  FOR DELETE USING (public.is_admin());

-- SUBJECTS
CREATE POLICY "Read active subjects" ON public.subjects
  FOR SELECT USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins manage subjects" ON public.subjects
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- TOPICS
CREATE POLICY "Read active topics" ON public.topics
  FOR SELECT USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins manage topics" ON public.topics
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- QUESTIONS (Strictly admin-only via direct client; students receive sanitized questions via Next.js API routes)
CREATE POLICY "Only admins can access questions directly" ON public.questions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- TESTS
CREATE POLICY "Students view published tests" ON public.tests
  FOR SELECT USING (is_published = true OR public.is_admin());

CREATE POLICY "Admins manage tests" ON public.tests
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- TEST_QUESTIONS
CREATE POLICY "Only admins manage test_questions directly" ON public.test_questions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- TEST_ATTEMPTS
CREATE POLICY "Students view own attempts" ON public.test_attempts
  FOR SELECT USING (student_id = auth.uid() OR public.is_admin());

CREATE POLICY "Admins manage all attempts" ON public.test_attempts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- STUDENT_ANSWERS
CREATE POLICY "Students view own answers" ON public.student_answers
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.test_attempts ta
      WHERE ta.id = attempt_id AND ta.student_id = auth.uid()
    ) OR public.is_admin()
  );

CREATE POLICY "Admins manage all student answers" ON public.student_answers
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- LEADERBOARD
CREATE POLICY "Authenticated users view leaderboard" ON public.leaderboard
  FOR SELECT USING (auth.role() = 'authenticated' OR public.is_admin());

CREATE POLICY "Admins manage leaderboard" ON public.leaderboard
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ANNOUNCEMENTS
CREATE POLICY "Public read published announcements" ON public.announcements
  FOR SELECT USING (
    (is_published = true AND (scheduled_for IS NULL OR scheduled_for <= now()))
    OR public.is_admin()
  );

CREATE POLICY "Admins manage announcements" ON public.announcements
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ADMIN_SETTINGS
CREATE POLICY "Public read non-sensitive portal settings" ON public.admin_settings
  FOR SELECT USING (true);

CREATE POLICY "Admins update portal settings" ON public.admin_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- STORAGE BUCKET (Announcement images & profile photos)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('portal-assets', 'portal-assets', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read portal assets" ON storage.objects
  FOR SELECT USING (bucket_id = 'portal-assets');

CREATE POLICY "Authenticated users upload own avatar or admins upload assets" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'portal-assets' AND (
      public.is_admin() OR (
        auth.role() = 'authenticated' AND (storage.foldername(name))[1] = 'avatars'
      )
    )
  );

CREATE POLICY "Admins manage portal assets" ON storage.objects
  FOR DELETE USING (bucket_id = 'portal-assets' AND public.is_admin());
