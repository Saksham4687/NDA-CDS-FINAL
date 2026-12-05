import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { hashPassword, verifyPassword } from "@/lib/local-auth";

const require = createRequire(import.meta.url);

type SqliteDb = {
  exec: (sql: string) => void;
  prepare: (sql: string) => {
    run: (...params: unknown[]) => { changes: number; lastInsertRowid: number | bigint };
    get: (...params: unknown[]) => Record<string, unknown> | undefined;
    all: (...params: unknown[]) => Array<Record<string, unknown>>;
  };
};

const BOOLEAN_COLS = new Set([
  "is_active",
  "is_published",
  "is_important",
  "is_ai_generated_practice",
  "is_marked_for_review",
  "is_correct",
  "allow_student_registration",
  "show_roll_number_on_leaderboard",
  "show_full_name_on_leaderboard",
  "maintenance_mode",
]);

const DEFAULT_UNIQUE_COLS: Record<string, string[]> = {
  profiles: ["id"],
  subjects: ["id"],
  topics: ["id"],
  questions: ["id"],
  tests: ["id"],
  test_questions: ["id"],
  test_attempts: ["id"],
  student_answers: ["id"],
  leaderboard: ["id"],
  announcements: ["id"],
  admin_settings: ["id"],
};

let dbSingleton: SqliteDb | null = null;

function getDbPath(): string {
  const dir = path.resolve(process.cwd(), "data");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return path.join(dir, "ndacds.db");
}

function initSchema(db: SqliteDb) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      mobile_number TEXT,
      prn_roll_number TEXT UNIQUE,
      college_department TEXT,
      academic_year TEXT,
      profile_photo_url TEXT,
      clerk_user_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS local_auth_credentials (
      user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
      password_hash TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      code TEXT UNIQUE,
      description TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS topics (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      unit TEXT NOT NULL DEFAULT 'General',
      name TEXT NOT NULL,
      description TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(subject_id, unit, name)
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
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
      source TEXT NOT NULL DEFAULT 'manual',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      approved_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tests (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
      topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
      mode TEXT NOT NULL DEFAULT 'exam' CHECK (mode IN ('practice', 'exam')),
      difficulty TEXT NOT NULL DEFAULT 'Mixed',
      duration_minutes INTEGER NOT NULL,
      total_questions INTEGER NOT NULL DEFAULT 0,
      positive_marks REAL NOT NULL DEFAULT 4.0,
      negative_marks REAL NOT NULL DEFAULT 1.0,
      total_marks REAL NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 1,
      starts_at TEXT,
      ends_at TEXT,
      is_published INTEGER NOT NULL DEFAULT 0,
      is_ai_generated_practice INTEGER NOT NULL DEFAULT 0,
      created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS test_questions (
      id TEXT PRIMARY KEY,
      test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      question_order INTEGER NOT NULL DEFAULT 1,
      marks_override REAL,
      created_at TEXT NOT NULL,
      UNIQUE(test_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS test_attempts (
      id TEXT PRIMARY KEY,
      test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      attempt_number INTEGER NOT NULL DEFAULT 1,
      mode TEXT NOT NULL DEFAULT 'exam' CHECK (mode IN ('practice', 'exam')),
      status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'auto_submitted')),
      started_at TEXT NOT NULL,
      submitted_at TEXT,
      time_taken_seconds INTEGER NOT NULL DEFAULT 0,
      total_questions INTEGER NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      incorrect_count INTEGER NOT NULL DEFAULT 0,
      unattempted_count INTEGER NOT NULL DEFAULT 0,
      marks_obtained REAL NOT NULL DEFAULT 0,
      max_marks REAL NOT NULL DEFAULT 0,
      accuracy_percentage REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(test_id, student_id, attempt_number)
    );

    CREATE TABLE IF NOT EXISTS student_answers (
      id TEXT PRIMARY KEY,
      attempt_id TEXT NOT NULL REFERENCES test_attempts(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      selected_option TEXT CHECK (selected_option IN ('A', 'B', 'C', 'D')),
      is_marked_for_review INTEGER NOT NULL DEFAULT 0,
      is_correct INTEGER,
      marks_awarded REAL NOT NULL DEFAULT 0,
      answered_at TEXT NOT NULL,
      UNIQUE(attempt_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS leaderboard (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
      total_marks REAL NOT NULL DEFAULT 0,
      total_max_marks REAL NOT NULL DEFAULT 0,
      total_correct INTEGER NOT NULL DEFAULT 0,
      total_incorrect INTEGER NOT NULL DEFAULT 0,
      total_attempted_questions INTEGER NOT NULL DEFAULT 0,
      tests_attempted INTEGER NOT NULL DEFAULT 0,
      accuracy_percentage REAL NOT NULL DEFAULT 0,
      best_score REAL NOT NULL DEFAULT 0,
      total_time_seconds INTEGER NOT NULL DEFAULT 0,
      rank INTEGER,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT,
      is_important INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      published_at TEXT NOT NULL,
      scheduled_for TEXT,
      created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      allow_student_registration INTEGER NOT NULL DEFAULT 1,
      pyq_redirect_url TEXT NOT NULL DEFAULT 'https://ndacds.com',
      pyq_title TEXT NOT NULL DEFAULT 'Previous Year Question Papers (PYQ)',
      pyq_description TEXT NOT NULL DEFAULT 'Access NDA, CDS, AFCAT, CAPF, SSB & ICG previous year question papers on ndacds.com',
      show_roll_number_on_leaderboard INTEGER NOT NULL DEFAULT 1,
      show_full_name_on_leaderboard INTEGER NOT NULL DEFAULT 1,
      default_positive_marks REAL NOT NULL DEFAULT 4.0,
      default_negative_marks REAL NOT NULL DEFAULT 1.0,
      ai_provider TEXT NOT NULL DEFAULT 'groq',
      maintenance_mode INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();
  // Safe column migration for existing SQLite databases
  const profileCols = db.prepare(`PRAGMA table_info(profiles)`).all() as Array<{ name: string }>;
  if (!profileCols.some((c) => c.name === "clerk_user_id")) {
    db.exec(`ALTER TABLE profiles ADD COLUMN clerk_user_id TEXT`);
  }
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_clerk_user_id ON profiles(clerk_user_id)`);
  db.prepare(`INSERT OR IGNORE INTO admin_settings (id, updated_at) VALUES (1, ?)`).run(now);

  // Seed initial academic subjects & topics (no fake students/results)
  const subCount = db.prepare(`SELECT COUNT(*) as cnt FROM subjects`).get()?.cnt as number;
  if (subCount === 0) {
    const subjectsSeed = [
      ["Mathematics", "NDA-MATH", "Algebra, Matrices, Trigonometry, Calculus, Vectors, and Probability for NDA & CDS"],
      ["General Ability Test (GAT) - English", "GAT-ENG", "Grammar, Vocabulary, Comprehension, Spot the Error, and Sentence Arrangement"],
      ["Physics", "GAT-PHY", "Mechanics, Optics, Electricity, Magnetism, Thermodynamics, and Modern Physics"],
      ["Chemistry", "GAT-CHEM", "Atomic Structure, Chemical Bonding, Acids & Bases, and Carbon Compounds"],
      ["Biology & Environmental Science", "GAT-BIO", "Cell Biology, Human Physiology, Nutrition, Diseases, Ecology & Biodiversity"],
      ["Geography & Climatology", "GEO-CLIM", "Physical Geography, Climatology, Pressure Belts, Cyclones, and World Climates"],
      ["Indian Polity & Constitution", "POLITY", "Constitutional Framework, Fundamental Rights, Parliament, Judiciary & Defence Administration"],
      ["Indian & Modern History", "HISTORY", "Ancient & Medieval India, 1857 Revolt, Freedom Struggle, and Art & Culture"],
      ["Indian Economy", "ECON", "Monetary Policy, RBI, Fiscal Deficit, Five-Year Plans, Budget & International Institutions"],
      ["General Knowledge & Current Affairs", "GAT-GK", "Defence Exercises, Indian Armed Forces, Awards, Summits & Static GK"],
      ["Reasoning & Military Aptitude", "AFCAT-REAS", "Verbal & Non-Verbal Reasoning, Spatial Ability, and Quantitative Aptitude"],
      ["SSB & OIR Intelligence", "SSB-OIR", "Officer Intelligence Rating (OIR) Verbal & Non-Verbal Reasoning, Cubes, Clocks & Logical Deduction"],
    ];

    const subIds: Record<string, string> = {};
    const insertSub = db.prepare(
      `INSERT OR IGNORE INTO subjects (id, name, code, description, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)`
    );
    for (const [name, code, desc] of subjectsSeed) {
      const id = crypto.randomUUID();
      subIds[code] = id;
      insertSub.run(id, name, code, desc, now, now);
    }

    const insertTopic = db.prepare(
      `INSERT OR IGNORE INTO topics (id, subject_id, unit, name, description, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    );
    const topicsSeed: Array<[string, string, string, string]> = [
      ["NDA-MATH", "Algebra", "Quadratic Equations & Complex Numbers", "Roots, discriminant, Argand plane, and De Moivre theorem"],
      ["NDA-MATH", "Algebra", "Matrices & Determinants", "Types of matrices, inverse, rank, and system of linear equations"],
      ["NDA-MATH", "Trigonometry", "Trigonometric Ratios & Identities", "Heights & distances, inverse trigonometric functions"],
      ["NDA-MATH", "Calculus", "Differential & Integral Calculus", "Limits, continuity, derivatives, maxima-minima, and definite integrals"],
      ["GAT-ENG", "Grammar", "Spotting Errors & Sentence Improvement", "Parts of speech, subject-verb agreement, tenses, and prepositions"],
      ["GAT-ENG", "Vocabulary", "Synonyms, Antonyms & Idioms", "High-frequency UPSC NDA/CDS vocabulary and phrases"],
      ["GAT-GK", "Indian Polity", "Constitution & Fundamental Rights", "Preamble, Fundamental Rights, DPSP, Parliament, and Defence structure"],
      ["GAT-GK", "History", "Modern Indian History & Freedom Struggle", "1857 revolt, INC sessions, Gandhian era, and independence"],
    ];
    for (const [code, unit, name, desc] of topicsSeed) {
      if (subIds[code]) {
        insertTopic.run(crypto.randomUUID(), subIds[code], unit, name, desc, now, now);
      }
    }
  }

  // Bootstrap admin account from server env vars if configured and not yet created
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD?.trim();
  const adminFullName = process.env.ADMIN_FULL_NAME?.trim() || "NDACDS Administrator";

  if (adminEmail && adminPassword && adminPassword.length >= 8) {
    const existingAdmin = db
      .prepare(`SELECT id FROM profiles WHERE role = 'admin' LIMIT 1`)
      .get() as { id: string } | undefined;

    if (!existingAdmin) {
      const id = crypto.randomUUID();
      db.prepare(
        `INSERT INTO profiles (id, role, full_name, email, is_active, created_at, updated_at) VALUES (?, 'admin', ?, ?, 1, ?, ?)`
      ).run(id, adminFullName, adminEmail, now, now);
      db.prepare(
        `INSERT INTO local_auth_credentials (user_id, password_hash) VALUES (?, ?)`
      ).run(id, hashPassword(adminPassword));
    }
  }
}

export function getLocalDb(): SqliteDb {
  if (!dbSingleton) {
    const { DatabaseSync } = require("node:sqlite") as {
      DatabaseSync: new (path: string) => SqliteDb;
    };
    dbSingleton = new DatabaseSync(getDbPath());
    initSchema(dbSingleton);
  }
  return dbSingleton;
}

function toDbVal(col: string, val: unknown): unknown {
  if (val === undefined) return null;
  if (BOOLEAN_COLS.has(col) && typeof val === "boolean") {
    return val ? 1 : 0;
  }
  return val;
}

function fromDbRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (BOOLEAN_COLS.has(k) && (v === 0 || v === 1)) {
      out[k] = v === 1;
    } else {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Parses nested relation selects like:
 * "*, subjects ( name, code ), tests ( id, title, subjects ( name ) )"
 */
function parseRelations(selectExpr: string): Array<{
  relation: string;
  inner: boolean;
  nested: string;
}> {
  const relations: Array<{ relation: string; inner: boolean; nested: string }> = [];
  let i = 0;
  while (i < selectExpr.length) {
    const parenOpen = selectExpr.indexOf("(", i);
    if (parenOpen === -1) break;

    // Extract relation name immediately before '('
    const before = selectExpr.slice(i, parenOpen);
    const match = before.match(/([a-zA-Z0-9_]+)(!inner)?\s*$/);
    if (!match) {
      i = parenOpen + 1;
      continue;
    }

    // Find matching closing paren
    let depth = 1;
    let j = parenOpen + 1;
    while (j < selectExpr.length && depth > 0) {
      if (selectExpr[j] === "(") depth++;
      else if (selectExpr[j] === ")") depth--;
      j++;
    }
    const innerContent = selectExpr.slice(parenOpen + 1, j - 1).trim();
    relations.push({
      relation: match[1],
      inner: Boolean(match[2]),
      nested: innerContent,
    });
    i = j;
  }
  return relations;
}

function hydrateRow(
  db: SqliteDb,
  table: string,
  row: Record<string, unknown>,
  selectExpr: string
): Record<string, unknown> | null {
  const rels = parseRelations(selectExpr);
  if (rels.length === 0) return row;

  const result = { ...row };

  for (const rel of rels) {
    if (rel.relation === "subjects" && "subject_id" in row) {
      if (!row.subject_id) {
        result.subjects = null;
        if (rel.inner) return null;
      } else {
        const sub = db
          .prepare(`SELECT * FROM subjects WHERE id = ?`)
          .get(row.subject_id);
        result.subjects = sub ? fromDbRow(sub) : null;
        if (rel.inner && !result.subjects) return null;
      }
    } else if (rel.relation === "topics" && "topic_id" in row) {
      if (!row.topic_id) {
        result.topics = null;
        if (rel.inner) return null;
      } else {
        const top = db.prepare(`SELECT * FROM topics WHERE id = ?`).get(row.topic_id);
        result.topics = top ? fromDbRow(top) : null;
        if (rel.inner && !result.topics) return null;
      }
    } else if (rel.relation === "tests" && "test_id" in row) {
      if (!row.test_id) {
        result.tests = null;
        if (rel.inner) return null;
      } else {
        const t = db.prepare(`SELECT * FROM tests WHERE id = ?`).get(row.test_id);
        const hydratedTest = t
          ? hydrateRow(db, "tests", fromDbRow(t), rel.nested)
          : null;
        result.tests = hydratedTest;
        if (rel.inner && !hydratedTest) return null;
      }
    } else if (rel.relation === "questions" && "question_id" in row) {
      if (!row.question_id) {
        result.questions = null;
        if (rel.inner) return null;
      } else {
        const q = db
          .prepare(`SELECT * FROM questions WHERE id = ?`)
          .get(row.question_id);
        const hydratedQ = q
          ? hydrateRow(db, "questions", fromDbRow(q), rel.nested)
          : null;
        result.questions = hydratedQ;
        if (rel.inner && !hydratedQ) return null;
      }
    } else if (
      rel.relation === "profiles" &&
      ("student_id" in row || "created_by" in row)
    ) {
      const fk = row.student_id ?? row.created_by;
      if (!fk) {
        result.profiles = null;
        if (rel.inner) return null;
      } else {
        const p = db.prepare(`SELECT * FROM profiles WHERE id = ?`).get(fk);
        result.profiles = p ? fromDbRow(p) : null;
        if (rel.inner && !result.profiles) return null;
      }
    } else if (rel.relation === "test_questions" && table === "tests") {
      const tqs = db
        .prepare(`SELECT * FROM test_questions WHERE test_id = ? ORDER BY question_order ASC`)
        .all(row.id)
        .map(fromDbRow);
      result.test_questions = tqs;
    }
  }

  return result;
}

type FilterOp =
  | { type: "eq"; col: string; val: unknown }
  | { type: "neq"; col: string; val: unknown }
  | { type: "in"; col: string; vals: unknown[] }
  | { type: "gte"; col: string; val: unknown }
  | { type: "lte"; col: string; val: unknown }
  | { type: "ilike"; col: string; pattern: string }
  | { type: "or"; expr: string };

function getFieldValue(row: Record<string, unknown>, col: string): unknown {
  if (!col.includes(".")) return row[col];
  const parts = col.split(".");
  let cur: unknown = row;
  for (const part of parts) {
    if (cur && typeof cur === "object" && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return cur;
}

function matchesOrClause(row: Record<string, unknown>, expr: string): boolean {
  const clauses = expr.split(",").map((c) => c.trim());
  return clauses.some((clause) => {
    const firstDot = clause.indexOf(".");
    if (firstDot === -1) return false;
    const col = clause.slice(0, firstDot);
    const rest = clause.slice(firstDot + 1);
    const secondDot = rest.indexOf(".");
    if (secondDot === -1) return false;
    const op = rest.slice(0, secondDot);
    const val = rest.slice(secondDot + 1);
    const rowVal = getFieldValue(row, col);

    if (op === "is" && val === "null") return rowVal === null || rowVal === undefined;
    if (op === "lte") return rowVal !== null && rowVal !== undefined && String(rowVal) <= val;
    if (op === "gte") return rowVal !== null && rowVal !== undefined && String(rowVal) >= val;
    if (op === "eq") return String(rowVal) === val;
    if (op === "ilike") {
      const needle = val.replace(/%/g, "").toLowerCase();
      return String(rowVal ?? "").toLowerCase().includes(needle);
    }
    return false;
  });
}

function matchesFilter(row: Record<string, unknown>, f: FilterOp): boolean {
  if (f.type === "or") return matchesOrClause(row, f.expr);
  const actual = getFieldValue(row, f.col);
  if (f.type === "eq") return actual === f.val;
  if (f.type === "neq") return actual !== f.val;
  if (f.type === "in") return f.vals.includes(actual);
  if (f.type === "gte") {
    return actual !== null && actual !== undefined && String(actual) >= String(f.val);
  }
  if (f.type === "lte") {
    return actual !== null && actual !== undefined && String(actual) <= String(f.val);
  }
  if (f.type === "ilike") {
    const needle = f.pattern.replace(/%/g, "").toLowerCase();
    return String(actual ?? "").toLowerCase().includes(needle);
  }
  return true;
}

class LocalQueryBuilder {
  private db: SqliteDb;
  private table: string;
  private mode: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private selectExpr = "*";
  private countExact = false;
  private headOnly = false;
  private filters: FilterOp[] = [];
  private orders: Array<{ col: string; ascending: boolean }> = [];
  private limitVal: number | null = null;
  private singleMode: "none" | "single" | "maybeSingle" = "none";
  private payload: unknown = null;
  private upsertOpts: { onConflict?: string; ignoreDuplicates?: boolean } = {};

  constructor(db: SqliteDb, table: string) {
    this.db = db;
    this.table = table;
  }

  select(cols = "*", opts?: { count?: "exact"; head?: boolean }) {
    if (this.mode === "select") {
      this.selectExpr = cols;
    } else {
      // chained .insert().select() or .update().select()
      this.selectExpr = cols;
    }
    if (opts?.count === "exact") this.countExact = true;
    if (opts?.head) this.headOnly = true;
    return this;
  }

  insert(rows: Record<string, unknown> | Array<Record<string, unknown>>) {
    this.mode = "insert";
    this.payload = rows;
    return this;
  }

  update(patch: Record<string, unknown>) {
    this.mode = "update";
    this.payload = patch;
    return this;
  }

  upsert(
    rows: Record<string, unknown> | Array<Record<string, unknown>>,
    opts?: { onConflict?: string; ignoreDuplicates?: boolean }
  ) {
    this.mode = "upsert";
    this.payload = rows;
    this.upsertOpts = opts || {};
    return this;
  }

  delete() {
    this.mode = "delete";
    return this;
  }

  eq(col: string, val: unknown) {
    this.filters.push({ type: "eq", col, val });
    return this;
  }

  neq(col: string, val: unknown) {
    this.filters.push({ type: "neq", col, val });
    return this;
  }

  in(col: string, vals: unknown[]) {
    this.filters.push({ type: "in", col, vals });
    return this;
  }

  gte(col: string, val: unknown) {
    this.filters.push({ type: "gte", col, val });
    return this;
  }

  lte(col: string, val: unknown) {
    this.filters.push({ type: "lte", col, val });
    return this;
  }

  ilike(col: string, pattern: string) {
    this.filters.push({ type: "ilike", col, pattern });
    return this;
  }

  or(expr: string) {
    this.filters.push({ type: "or", expr });
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, ascending: opts?.ascending ?? true });
    return this;
  }

  limit(n: number) {
    this.limitVal = n;
    return this;
  }

  single() {
    this.singleMode = "single";
    return this;
  }

  maybeSingle() {
    this.singleMode = "maybeSingle";
    return this;
  }

  private getTableColumns(): Set<string> {
    const info = this.db.prepare(`PRAGMA table_info(${this.table})`).all();
    return new Set(info.map((c) => String(c.name)));
  }

  private executeSelect(): {
    data: unknown;
    error: { message: string } | null;
    count?: number;
  } {
    const rawRows = this.db.prepare(`SELECT * FROM ${this.table}`).all().map(fromDbRow);
    const hydrated: Array<Record<string, unknown>> = [];

    for (const r of rawRows) {
      const h = hydrateRow(this.db, this.table, r, this.selectExpr);
      if (!h) continue;
      if (this.filters.every((f) => matchesFilter(h, f))) {
        hydrated.push(h);
      }
    }

    if (this.orders.length > 0) {
      hydrated.sort((a, b) => {
        for (const ord of this.orders) {
          const av = a[ord.col];
          const bv = b[ord.col];
          if (av === bv) continue;
          if (av === null || av === undefined) return 1;
          if (bv === null || bv === undefined) return -1;
          const cmp =
            typeof av === "number" && typeof bv === "number"
              ? av - bv
              : String(av).localeCompare(String(bv));
          if (cmp !== 0) return ord.ascending ? cmp : -cmp;
        }
        return 0;
      });
    }

    const totalCount = hydrated.length;
    const sliced = this.limitVal !== null ? hydrated.slice(0, this.limitVal) : hydrated;

    if (this.headOnly) {
      return { data: null, error: null, count: totalCount };
    }

    if (this.singleMode === "single") {
      if (sliced.length === 0) {
        return { data: null, error: { message: "Row not found" }, count: 0 };
      }
      return { data: sliced[0], error: null, count: totalCount };
    }

    if (this.singleMode === "maybeSingle") {
      return { data: sliced[0] ?? null, error: null, count: totalCount };
    }

    return {
      data: sliced,
      error: null,
      ...(this.countExact ? { count: totalCount } : {}),
    };
  }

  private executeInsertOrUpsert(isUpsert: boolean): {
    data: unknown;
    error: { message: string } | null;
  } {
    const items = Array.isArray(this.payload)
      ? (this.payload as Array<Record<string, unknown>>)
      : [this.payload as Record<string, unknown>];
    const validCols = this.getTableColumns();
    const now = new Date().toISOString();
    const conflictCols = this.upsertOpts.onConflict
      ? this.upsertOpts.onConflict.split(",").map((s) => s.trim())
      : DEFAULT_UNIQUE_COLS[this.table] || ["id"];

    const affectedRows: Array<Record<string, unknown>> = [];

    for (const rawItem of items) {
      const row: Record<string, unknown> = { ...rawItem };
      if (validCols.has("id") && !row.id && this.table !== "admin_settings") {
        row.id = crypto.randomUUID();
      }
      if (validCols.has("created_at") && !row.created_at) row.created_at = now;
      if (validCols.has("updated_at") && !row.updated_at) row.updated_at = now;
      if (validCols.has("started_at") && !row.started_at) row.started_at = now;
      if (validCols.has("answered_at") && !row.answered_at) row.answered_at = now;
      if (validCols.has("published_at") && !row.published_at) row.published_at = now;

      const cols = Object.keys(row).filter((c) => validCols.has(c));
      const placeholders = cols.map(() => "?").join(", ");
      const values = cols.map((c) => toDbVal(c, row[c]));

      if (!isUpsert) {
        this.db
          .prepare(`INSERT INTO ${this.table} (${cols.join(", ")}) VALUES (${placeholders})`)
          .run(...values);
      } else if (this.upsertOpts.ignoreDuplicates) {
        this.db
          .prepare(
            `INSERT OR IGNORE INTO ${this.table} (${cols.join(", ")}) VALUES (${placeholders})`
          )
          .run(...values);
      } else {
        const updateCols = cols.filter((c) => !conflictCols.includes(c) && c !== "created_at");
        if (updateCols.length > 0) {
          const setSql = updateCols.map((c) => `${c} = excluded.${c}`).join(", ");
          this.db
            .prepare(
              `INSERT INTO ${this.table} (${cols.join(", ")}) VALUES (${placeholders}) ON CONFLICT(${conflictCols.join(
                ", "
              )}) DO UPDATE SET ${setSql}`
            )
            .run(...values);
        } else {
          this.db
            .prepare(
              `INSERT OR IGNORE INTO ${this.table} (${cols.join(", ")}) VALUES (${placeholders})`
            )
            .run(...values);
        }
      }

      if (row.id !== undefined) {
        const fetched = this.db
          .prepare(`SELECT * FROM ${this.table} WHERE id = ?`)
          .get(row.id);
        if (fetched) {
          const h = hydrateRow(this.db, this.table, fromDbRow(fetched), this.selectExpr);
          if (h) affectedRows.push(h);
        }
      } else if (this.table === "student_answers" && row.attempt_id && row.question_id) {
        const fetched = this.db
          .prepare(
            `SELECT * FROM student_answers WHERE attempt_id = ? AND question_id = ?`
          )
          .get(row.attempt_id, row.question_id);
        if (fetched) affectedRows.push(fromDbRow(fetched));
      }
    }

    if (this.singleMode === "single" || this.singleMode === "maybeSingle") {
      return { data: affectedRows[0] ?? null, error: null };
    }
    return { data: affectedRows, error: null };
  }

  private executeUpdate(): { data: unknown; error: { message: string } | null } {
    const validCols = this.getTableColumns();
    const patch = { ...(this.payload as Record<string, unknown>) };
    if (validCols.has("updated_at") && !patch.updated_at) {
      patch.updated_at = new Date().toISOString();
    }

    const allRows = this.db.prepare(`SELECT * FROM ${this.table}`).all().map(fromDbRow);
    const matching = allRows.filter((r) => this.filters.every((f) => matchesFilter(r, f)));

    const updateCols = Object.keys(patch).filter((c) => validCols.has(c));
    if (updateCols.length === 0) {
      return {
        data: this.singleMode !== "none" ? matching[0] ?? null : matching,
        error: null,
      };
    }

    const setSql = updateCols.map((c) => `${c} = ?`).join(", ");
    const setVals = updateCols.map((c) => toDbVal(c, patch[c]));
    const updatedRows: Array<Record<string, unknown>> = [];

    for (const target of matching) {
      this.db
        .prepare(`UPDATE ${this.table} SET ${setSql} WHERE id = ?`)
        .run(...setVals, target.id);
      const fresh = this.db
        .prepare(`SELECT * FROM ${this.table} WHERE id = ?`)
        .get(target.id);
      if (fresh) {
        const h = hydrateRow(this.db, this.table, fromDbRow(fresh), this.selectExpr);
        if (h) updatedRows.push(h);
      }
    }

    if (this.singleMode === "single") {
      if (updatedRows.length === 0) {
        return { data: null, error: { message: "No matching row updated" } };
      }
      return { data: updatedRows[0], error: null };
    }
    if (this.singleMode === "maybeSingle") {
      return { data: updatedRows[0] ?? null, error: null };
    }
    return { data: updatedRows, error: null };
  }

  private executeDelete(): { data: null; error: { message: string } | null } {
    const allRows = this.db.prepare(`SELECT * FROM ${this.table}`).all().map(fromDbRow);
    const matching = allRows.filter((r) => this.filters.every((f) => matchesFilter(r, f)));
    const stmt = this.db.prepare(`DELETE FROM ${this.table} WHERE id = ?`);
    for (const m of matching) {
      stmt.run(m.id);
    }
    return { data: null, error: null };
  }

  private run(): { data: unknown; error: { message: string } | null; count?: number } {
    try {
      if (this.mode === "select") return this.executeSelect();
      if (this.mode === "insert") return this.executeInsertOrUpsert(false);
      if (this.mode === "upsert") return this.executeInsertOrUpsert(true);
      if (this.mode === "update") return this.executeUpdate();
      if (this.mode === "delete") return this.executeDelete();
      return { data: null, error: null };
    } catch (err) {
      return {
        data: null,
        error: {
          message: err instanceof Error ? err.message : "Local SQLite query error",
        },
      };
    }
  }

  then<TResult1 = unknown, TResult2 = never>(
    onfulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    const result = this.run();
    return Promise.resolve(result).then(onfulfilled, onrejected);
  }
}

function recalculateLocalLeaderboard(db: SqliteDb) {
  const now = new Date().toISOString();
  const rows = db
    .prepare(
      `
      SELECT
        p.id AS student_id,
        COALESCE(SUM(ta.marks_obtained), 0) AS total_marks,
        COALESCE(SUM(ta.max_marks), 0) AS total_max_marks,
        COALESCE(SUM(ta.correct_count), 0) AS total_correct,
        COALESCE(SUM(ta.incorrect_count), 0) AS total_incorrect,
        COALESCE(SUM(ta.correct_count + ta.incorrect_count), 0) AS total_attempted_questions,
        COUNT(ta.id) AS tests_attempted,
        COALESCE(MAX(ta.marks_obtained), 0) AS best_score,
        COALESCE(SUM(ta.time_taken_seconds), 0) AS total_time_seconds
      FROM profiles p
      INNER JOIN test_attempts ta
        ON ta.student_id = p.id
        AND ta.status IN ('submitted', 'auto_submitted')
      WHERE p.role = 'student' AND p.is_active = 1
      GROUP BY p.id
    `
    )
    .all() as Array<{
    student_id: string;
    total_marks: number;
    total_max_marks: number;
    total_correct: number;
    total_incorrect: number;
    total_attempted_questions: number;
    tests_attempted: number;
    best_score: number;
    total_time_seconds: number;
  }>;

  db.prepare(`DELETE FROM leaderboard`).run();

  const sorted = rows
    .map((r) => {
      const attempted = r.total_correct + r.total_incorrect;
      const accuracy =
        attempted > 0 ? Number(((r.total_correct / attempted) * 100).toFixed(2)) : 0;
      return { ...r, accuracy_percentage: accuracy };
    })
    .sort((a, b) => {
      if (b.total_marks !== a.total_marks) return b.total_marks - a.total_marks;
      if (b.accuracy_percentage !== a.accuracy_percentage) {
        return b.accuracy_percentage - a.accuracy_percentage;
      }
      return a.total_time_seconds - b.total_time_seconds;
    });

  const insert = db.prepare(
    `INSERT INTO leaderboard (id, student_id, total_marks, total_max_marks, total_correct, total_incorrect, total_attempted_questions, tests_attempted, accuracy_percentage, best_score, total_time_seconds, rank, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  sorted.forEach((item, idx) => {
    insert.run(
      crypto.randomUUID(),
      item.student_id,
      Number(item.total_marks.toFixed(2)),
      Number(item.total_max_marks.toFixed(2)),
      item.total_correct,
      item.total_incorrect,
      item.total_attempted_questions,
      item.tests_attempted,
      item.accuracy_percentage,
      Number(item.best_score.toFixed(2)),
      item.total_time_seconds,
      idx + 1,
      now
    );
  });
}

export function verifyLocalUserCredentials(
  email: string,
  password: string
): {
  user: {
    id: string;
    role: "student" | "admin";
    is_active: boolean;
    full_name: string;
    email: string;
  } | null;
  error: string | null;
} {
  const db = getLocalDb();
  const cleanEmail = email.trim().toLowerCase();
  const profile = db
    .prepare(`SELECT id, role, is_active, full_name, email FROM profiles WHERE lower(email) = ?`)
    .get(cleanEmail) as
    | {
        id: string;
        role: "student" | "admin";
        is_active: number;
        full_name: string;
        email: string;
      }
    | undefined;

  if (!profile) {
    return { user: null, error: "Invalid email or password." };
  }

  const cred = db
    .prepare(`SELECT password_hash FROM local_auth_credentials WHERE user_id = ?`)
    .get(profile.id) as { password_hash: string } | undefined;

  if (!cred || !verifyPassword(password, cred.password_hash)) {
    return { user: null, error: "Invalid email or password." };
  }

  return {
    user: {
      id: profile.id,
      role: profile.role,
      is_active: profile.is_active === 1,
      full_name: profile.full_name,
      email: profile.email,
    },
    error: null,
  };
}

export function updateLocalAdminCredentials(params: {
  adminId: string;
  currentPassword: string;
  newEmail?: string;
  newFullName?: string;
  newPassword?: string;
}): { ok: boolean; error?: string; email?: string; full_name?: string } {
  const db = getLocalDb();
  const profile = db
    .prepare(`SELECT id, role, full_name, email FROM profiles WHERE id = ?`)
    .get(params.adminId) as
    | { id: string; role: string; full_name: string; email: string }
    | undefined;

  if (!profile || profile.role !== "admin") {
    return { ok: false, error: "Administrator account not found." };
  }

  const cred = db
    .prepare(`SELECT password_hash FROM local_auth_credentials WHERE user_id = ?`)
    .get(params.adminId) as { password_hash: string } | undefined;

  if (!cred || !verifyPassword(params.currentPassword, cred.password_hash)) {
    return { ok: false, error: "Current password is incorrect." };
  }

  const targetEmail = (params.newEmail || profile.email).trim().toLowerCase();
  const targetName = (params.newFullName || profile.full_name).trim();

  if (targetEmail !== profile.email.toLowerCase()) {
    const conflict = db
      .prepare(`SELECT id FROM profiles WHERE lower(email) = ? AND id != ?`)
      .get(targetEmail, params.adminId) as { id: string } | undefined;
    if (conflict) {
      return { ok: false, error: "Another account already uses this email address." };
    }
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE profiles SET email = ?, full_name = ?, updated_at = ? WHERE id = ?`
  ).run(targetEmail, targetName, now, params.adminId);

  if (params.newPassword) {
    db.prepare(
      `UPDATE local_auth_credentials SET password_hash = ? WHERE user_id = ?`
    ).run(hashPassword(params.newPassword), params.adminId);
  }

  return { ok: true, email: targetEmail, full_name: targetName };
}

export function createLocalAdminClient() {
  const db = getLocalDb();

  return {
    from(table: string) {
      return new LocalQueryBuilder(db, table);
    },
    async rpc(fnName: string) {
      if (fnName === "recalculate_leaderboard") {
        recalculateLocalLeaderboard(db);
        return { data: null, error: null };
      }
      return { data: null, error: { message: `Unknown RPC: ${fnName}` } };
    },
    auth: {
      admin: {
        async createUser(params: {
          email: string;
          password: string;
          user_metadata?: Record<string, unknown>;
        }) {
          const cleanEmail = params.email.trim().toLowerCase();
          const existing = db
            .prepare(`SELECT id FROM profiles WHERE lower(email) = ?`)
            .get(cleanEmail);
          if (existing) {
            return {
              data: { user: null },
              error: { message: "A user with this email address already exists." },
            };
          }
          const userId = crypto.randomUUID();
          const now = new Date().toISOString();
          const meta = params.user_metadata || {};

          db.prepare(
            `INSERT INTO profiles (id, role, full_name, email, mobile_number, prn_roll_number, college_department, academic_year, profile_photo_url, is_active, created_at, updated_at)
             VALUES (?, 'student', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
          ).run(
            userId,
            String(meta.full_name || cleanEmail.split("@")[0]),
            cleanEmail,
            meta.mobile_number ? String(meta.mobile_number) : null,
            meta.prn_roll_number ? String(meta.prn_roll_number) : null,
            meta.college_department ? String(meta.college_department) : null,
            meta.academic_year ? String(meta.academic_year) : null,
            meta.profile_photo_url ? String(meta.profile_photo_url) : null,
            now,
            now
          );

          db.prepare(
            `INSERT INTO local_auth_credentials (user_id, password_hash) VALUES (?, ?)`
          ).run(userId, hashPassword(params.password));

          return {
            data: { user: { id: userId, email: cleanEmail } },
            error: null,
          };
        },
      },
    },
    storage: {
      from() {
        return {
          async upload(filePath: string, buffer: Buffer) {
            const safeRelative = filePath.replace(/\.\./g, "").replace(/^\/+/, "");
            const targetPath = path.resolve(
              process.cwd(),
              "public",
              "uploads",
              safeRelative
            );
            const dir = path.dirname(targetPath);
            if (!fs.existsSync(dir)) {
              fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(targetPath, buffer);
            return { error: null };
          },
          getPublicUrl(filePath: string) {
            const safeRelative = filePath.replace(/\.\./g, "").replace(/^\/+/, "");
            return { data: { publicUrl: `/uploads/${safeRelative}` } };
          },
        };
      },
    },
  };
}
