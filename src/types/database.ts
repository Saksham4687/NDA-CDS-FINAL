export type UserRole = "student" | "admin";
export type DifficultyLevel = "Easy" | "Medium" | "Hard";
export type TestDifficulty = DifficultyLevel | "Mixed";
export type QuestionSource = "manual" | "ai_groq" | "ai_gemini" | "bulk_csv" | "bulk_json";
export type QuestionStatus = "pending" | "approved" | "rejected";
export type TestMode = "practice" | "exam";
export type AttemptStatus = "in_progress" | "submitted" | "auto_submitted";
export type AiProvider = "groq" | "gemini";
export type OptionKey = "A" | "B" | "C" | "D";

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  mobile_number: string | null;
  prn_roll_number: string | null;
  college_department: string | null;
  academic_year: string | null;
  profile_photo_url: string | null;
  clerk_user_id?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Topic {
  id: string;
  subject_id: string;
  unit: string;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  subjects?: { name: string; code: string | null } | null;
}

export interface Question {
  id: string;
  subject_id: string;
  topic_id: string | null;
  unit_name: string | null;
  topic_name: string | null;
  question_text: string;
  question_hash: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: OptionKey;
  explanation: string;
  difficulty: DifficultyLevel;
  source: QuestionSource;
  status: QuestionStatus;
  created_by: string | null;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
  subjects?: { name: string; code: string | null } | null;
  topics?: { name: string; unit: string } | null;
}

/**
 * Sanitized question sent to students during an active exam/practice session.
 * Never includes `correct_option` or `explanation`.
 */
export interface SanitizedExamQuestion {
  id: string;
  question_order: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  difficulty: DifficultyLevel;
  subject_name?: string;
  topic_name?: string;
  selected_option: OptionKey | null;
  is_marked_for_review: boolean;
}

export interface Test {
  id: string;
  title: string;
  description: string | null;
  subject_id: string | null;
  topic_id: string | null;
  mode: TestMode;
  difficulty: TestDifficulty;
  duration_minutes: number;
  total_questions: number;
  positive_marks: number;
  negative_marks: number;
  total_marks: number;
  max_attempts: number;
  starts_at: string | null;
  ends_at: string | null;
  is_published: boolean;
  is_ai_generated_practice: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  subjects?: { name: string; code: string | null } | null;
  topics?: { name: string; unit: string } | null;
}

export interface TestAttempt {
  id: string;
  test_id: string;
  student_id: string;
  attempt_number: number;
  mode: TestMode;
  status: AttemptStatus;
  started_at: string;
  submitted_at: string | null;
  time_taken_seconds: number;
  total_questions: number;
  correct_count: number;
  incorrect_count: number;
  unattempted_count: number;
  marks_obtained: number;
  max_marks: number;
  accuracy_percentage: number;
  created_at: string;
  updated_at: string;
  tests?: {
    id: string;
    title: string;
    mode: TestMode;
    duration_minutes: number;
    positive_marks: number;
    negative_marks: number;
    subject_id: string | null;
    subjects?: { name: string } | null;
  } | null;
}

export interface StudentAnswerReview {
  question_id: string;
  question_order: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  selected_option: OptionKey | null;
  correct_option: OptionKey;
  explanation: string;
  difficulty: DifficultyLevel;
  is_correct: boolean | null;
  marks_awarded: number;
}

export interface LeaderboardRow {
  rank: number;
  student_id: string;
  student_name: string;
  roll_number: string | null;
  department?: string | null;
  avatar_url?: string | null;
  total_marks: number;
  total_max_marks: number;
  accuracy_percentage: number;
  tests_attempted: number;
  total_time_seconds: number;
  best_score?: number;
  is_current_student?: boolean;
}

export interface Announcement {
  id: string;
  title: string;
  description: string;
  image_url: string | null;
  is_important: boolean;
  is_published: boolean;
  published_at: string;
  scheduled_for: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminSettings {
  id: number;
  allow_student_registration: boolean;
  pyq_redirect_url: string;
  pyq_title: string;
  pyq_description: string;
  show_roll_number_on_leaderboard: boolean;
  show_full_name_on_leaderboard: boolean;
  default_positive_marks: number;
  default_negative_marks: number;
  ai_provider: AiProvider;
  maintenance_mode: boolean;
  updated_at: string;
}
