"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Eye, EyeOff, FileCode2, Plus, Trash2, Upload } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import {
  parseHtmlMockTest,
  type ParsedHtmlTestResult,
} from "@/lib/import/html-test-parser";
import type { Question, Subject, Test } from "@/types/database";

interface AdminTest extends Test {
  question_ids: string[];
  attempts_count: number;
  avg_marks: number;
}

export default function AdminTestsPage() {
  const [tests, setTests] = useState<AdminTest[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [approvedQuestions, setApprovedQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [htmlModalOpen, setHtmlModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // HTML Upload State
  const [htmlContent, setHtmlContent] = useState("");
  const [htmlFileName, setHtmlFileName] = useState("");
  const [htmlPreview, setHtmlPreview] = useState<ParsedHtmlTestResult | null>(null);
  const [htmlParseError, setHtmlParseError] = useState<string | null>(null);
  const [importingHtml, setImportingHtml] = useState(false);
  const [htmlSuccessMsg, setHtmlSuccessMsg] = useState<string | null>(null);
  const [htmlForm, setHtmlForm] = useState({
    title: "",
    description: "",
    subject_id: "",
    mode: "exam" as "exam" | "practice",
    difficulty: "Medium" as "Easy" | "Medium" | "Hard" | "Mixed",
    duration_minutes: 60,
    positive_marks: 2,
    negative_marks: 0.66,
    max_attempts: 0,
    is_published: true,
  });

  const [form, setForm] = useState({
    title: "",
    description: "",
    subject_id: "",
    mode: "exam" as "exam" | "practice",
    difficulty: "Mixed" as "Easy" | "Medium" | "Hard" | "Mixed",
    duration_minutes: 30,
    positive_marks: 4,
    negative_marks: 1,
    max_attempts: 1,
    starts_at: "",
    ends_at: "",
    is_published: true,
    question_ids: [] as string[],
  });

  function loadAll() {
    setLoading(true);
    Promise.all([
      fetch("/api/admin/tests").then((r) => r.json()),
      fetch("/api/admin/subjects").then((r) => r.json()),
      fetch("/api/admin/questions?status=approved").then((r) => r.json()),
    ])
      .then(([tData, sData, qData]) => {
        setTests(tData.tests ?? []);
        setSubjects(sData.subjects ?? []);
        setApprovedQuestions(qData.questions ?? []);
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadAll();
  }, []);

  const filteredApproved = form.subject_id
    ? approvedQuestions.filter((q) => q.subject_id === form.subject_id)
    : approvedQuestions;

  const categories = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number }>();
    for (const s of subjects) {
      counts.set(s.id, { id: s.id, name: s.name, count: 0 });
    }
    for (const t of tests) {
      const catId = t.subject_id || "mixed";
      const catName = t.subjects?.name || "Mixed";
      const cur = counts.get(catId) || { id: catId, name: catName, count: 0 };
      cur.count += 1;
      counts.set(catId, cur);
    }
    return Array.from(counts.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name);
    });
  }, [subjects, tests]);

  const filteredTests = useMemo(() => {
    return tests.filter((t) => {
      if (statusFilter === "published" && !t.is_published) return false;
      if (statusFilter === "draft" && t.is_published) return false;
      if (selectedCategory !== "all" && (t.subject_id || "mixed") !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [tests, statusFilter, selectedCategory]);

  function applyHtmlSource(rawHtml: string, fileName = "") {
    setHtmlContent(rawHtml);
    if (fileName) setHtmlFileName(fileName);
    setHtmlParseError(null);
    setHtmlSuccessMsg(null);
    if (!rawHtml.trim()) {
      setHtmlPreview(null);
      return;
    }
    try {
      const parsed = parseHtmlMockTest(rawHtml);
      setHtmlPreview(parsed);
      const matchedSubject =
        subjects.find((s) => s.code === parsed.suggestedSubjectHint) || subjects[0];
      setHtmlForm((prev) => ({
        ...prev,
        title: parsed.suggestedTitle,
        description: parsed.suggestedDescription,
        subject_id: matchedSubject?.id || prev.subject_id,
        duration_minutes: parsed.suggestedDurationMinutes,
        positive_marks: parsed.suggestedPositiveMarks,
        negative_marks: parsed.suggestedNegativeMarks,
      }));
    } catch (err) {
      setHtmlPreview(null);
      setHtmlParseError(
        err instanceof Error ? err.message : "Could not parse the HTML mock test."
      );
    }
  }

  async function handleHtmlFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    applyHtmlSource(text, file.name);
  }

  async function handleImportHtmlTest(e: React.FormEvent) {
    e.preventDefault();
    if (!htmlPreview || !htmlContent.trim()) {
      setHtmlParseError("Please upload or paste a valid HTML mock test file first.");
      return;
    }
    if (!htmlForm.subject_id) {
      setHtmlParseError("Please select a category / subject.");
      return;
    }
    setHtmlParseError(null);
    setImportingHtml(true);
    try {
      const res = await fetch("/api/admin/tests/import-html", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          html: htmlContent,
          ...htmlForm,
          duration_minutes: Number(htmlForm.duration_minutes),
          positive_marks: Number(htmlForm.positive_marks),
          negative_marks: Number(htmlForm.negative_marks),
          max_attempts: Number(htmlForm.max_attempts),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setHtmlParseError(json.error || "Failed to import HTML mock test.");
        return;
      }
      setHtmlModalOpen(false);
      setHtmlContent("");
      setHtmlFileName("");
      setHtmlPreview(null);
      setHtmlSuccessMsg(
        `Imported "${json.test?.title || htmlForm.title}" (${json.importedQuestions} MCQs) successfully.`
      );
      loadAll();
    } catch {
      setHtmlParseError("Network error while importing HTML mock test.");
    } finally {
      setImportingHtml(false);
    }
  }

  function toggleQuestion(id: string) {
    setForm((prev) => ({
      ...prev,
      question_ids: prev.question_ids.includes(id)
        ? prev.question_ids.filter((x) => x !== id)
        : [...prev.question_ids, id],
    }));
  }

  function autoPick(n: number) {
    const ids = filteredApproved.slice(0, n).map((q) => q.id);
    setForm((prev) => ({ ...prev, question_ids: ids }));
  }

  async function handleCreateTest(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await fetch("/api/admin/tests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        subject_id: form.subject_id || null,
        starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
        ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
        duration_minutes: Number(form.duration_minutes),
        positive_marks: Number(form.positive_marks),
        negative_marks: Number(form.negative_marks),
        max_attempts: Number(form.max_attempts),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error || "Failed to create test.");
      return;
    }
    setModalOpen(false);
    setForm((prev) => ({ ...prev, title: "", description: "", question_ids: [] }));
    loadAll();
  }

  async function togglePublish(test: AdminTest) {
    const res = await fetch("/api/admin/tests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: test.id, is_published: !test.is_published }),
    });
    if (res.ok) {
      setTests((prev) =>
        prev.map((t) =>
          t.id === test.id ? { ...t, is_published: !t.is_published } : t
        )
      );
    }
  }

  async function handleDeleteTest(id: string) {
    if (!confirm("Delete this examination and all its attempts?")) return;
    await fetch(`/api/admin/tests?id=${id}`, { method: "DELETE" });
    loadAll();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#44345D]">
            Published Mock Tests &amp; Examinations
          </h1>
          <p className="mt-1 text-sm text-[#77717F]">
            Upload HTML mock tests directly by category or build timed tests from your
            approved question bank.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            onClick={() => {
              setHtmlParseError(null);
              if (!htmlForm.subject_id && subjects.length > 0) {
                setHtmlForm((prev) => ({ ...prev, subject_id: subjects[0].id }));
              }
              setHtmlModalOpen(true);
            }}
          >
            <Upload className="h-4 w-4" />
            Upload HTML Mock Test
          </Button>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Create New Test
          </Button>
        </div>
      </div>

      {htmlSuccessMsg && (
        <div className="rounded-xl border border-[#6D9B79]/40 bg-[#6D9B79]/10 px-4 py-3 text-sm font-medium text-[#44345D]">
          {htmlSuccessMsg}
        </div>
      )}

      {/* Status + Category Filter Controls */}
      <div className="space-y-3 rounded-2xl border border-[#E8E3EC] bg-white p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-[#E8E3EC] bg-[#F7F6F8] p-1 sm:inline-flex sm:w-auto">
            {(
              [
                { key: "all", label: `All Tests (${tests.length})` },
                {
                  key: "published",
                  label: `Published (${tests.filter((t) => t.is_published).length})`,
                },
                {
                  key: "draft",
                  label: `Drafts (${tests.filter((t) => !t.is_published).length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === tab.key
                    ? "bg-white text-[#44345D] shadow-sm"
                    : "text-[#77717F] hover:text-[#44345D]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-[#77717F]">
            Showing {filteredTests.length} test{filteredTests.length === 1 ? "" : "s"}
          </span>
        </div>

        {categories.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                selectedCategory === "all"
                  ? "border-[#8064A2] bg-[#EDE4F7] text-[#44345D]"
                  : "border-[#E8E3EC] bg-white text-[#77717F] hover:border-[#8064A2]/50"
              }`}
            >
              All Categories ({tests.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  selectedCategory === cat.id
                    ? "border-[#8064A2] bg-[#EDE4F7] text-[#44345D]"
                    : "border-[#E8E3EC] bg-white text-[#77717F] hover:border-[#8064A2]/50"
                }`}
              >
                {cat.name} ({cat.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-white border border-[#E8E3EC]" />
      ) : filteredTests.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-[#77717F]">
            No tests match this filter yet. Click &ldquo;Upload HTML Mock Test&rdquo; or
            &ldquo;Create New Test&rdquo;.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredTests.map((test) => (
            <Card key={test.id}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="soft">{test.subjects?.name || "Mixed"}</Badge>
                    <Badge variant="neutral" className="capitalize">
                      {test.mode}
                    </Badge>
                    <Badge variant={test.is_published ? "success" : "warning"}>
                      {test.is_published ? "Published" : "Draft"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => togglePublish(test)}
                    >
                      {test.is_published ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          Unpublish
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Publish
                        </>
                      )}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDeleteTest(test.id)}
                    >
                      <Trash2 className="h-4 w-4 text-[#77717F]" />
                    </Button>
                  </div>
                </div>
                <CardTitle className="mt-2">{test.title}</CardTitle>
                {test.description && (
                  <CardDescription>{test.description}</CardDescription>
                )}
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-2.5 rounded-b-xl bg-[#F7F6F8] p-4 text-xs min-[420px]:grid-cols-3">
                <div>
                  <p className="text-[#77717F]">Questions / Marks</p>
                  <p className="font-semibold text-[#44345D]">
                    {test.total_questions} Qs · {test.total_marks} M
                  </p>
                </div>
                <div>
                  <p className="text-[#77717F]">Marking</p>
                  <p className="font-semibold text-[#44345D]">
                    +{test.positive_marks} / -{test.negative_marks}
                  </p>
                </div>
                <div>
                  <p className="text-[#77717F]">Submissions / Avg</p>
                  <p className="font-semibold text-[#44345D]">
                    {test.attempts_count} ({test.avg_marks})
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Test Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Examination / Mock Test"
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleCreateTest} className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-[#D9A441]/50 bg-[#D9A441]/10 px-3.5 py-2 text-sm text-[#44345D]">
              {errorMsg}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Test Title *</Label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="NDA Mathematics Mock Test 01"
              />
            </div>
            <div className="space-y-1">
              <Label>Subject (optional)</Label>
              <Select
                value={form.subject_id}
                onChange={(e) => setForm({ ...form, subject_id: e.target.value })}
              >
                <option value="">All / Multi-Subject</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label>Description</Label>
            <Textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Syllabus coverage and exam instructions..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label>Mode</Label>
              <Select
                value={form.mode}
                onChange={(e) =>
                  setForm({ ...form, mode: e.target.value as "exam" | "practice" })
                }
              >
                <option value="exam">Examination</option>
                <option value="practice">Practice</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Duration (mins)</Label>
              <Input
                type="number"
                min={1}
                value={form.duration_minutes}
                onChange={(e) =>
                  setForm({ ...form, duration_minutes: Number(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>+ Marks / Correct</Label>
              <Input
                type="number"
                step="0.25"
                min={0.25}
                value={form.positive_marks}
                onChange={(e) =>
                  setForm({ ...form, positive_marks: Number(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>- Marks / Wrong</Label>
              <Input
                type="number"
                step="0.25"
                min={0}
                value={form.negative_marks}
                onChange={(e) =>
                  setForm({ ...form, negative_marks: Number(e.target.value) })
                }
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Max Attempts (0 = Unlimited)</Label>
              <Input
                type="number"
                min={0}
                value={form.max_attempts}
                onChange={(e) =>
                  setForm({ ...form, max_attempts: Number(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Starts At (optional)</Label>
              <Input
                type="datetime-local"
                value={form.starts_at}
                onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Ends At (optional)</Label>
              <Input
                type="datetime-local"
                value={form.ends_at}
                onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-[#E8E3EC] bg-[#F7F6F8] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>
                Select Approved Questions ({form.question_ids.length} selected · Total
                Marks: {(form.question_ids.length * form.positive_marks).toFixed(2)})
              </Label>
              <div className="flex gap-1.5">
                {[10, 20, 30].map((n) => (
                  <Button
                    key={n}
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => autoPick(n)}
                  >
                    Pick {n}
                  </Button>
                ))}
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {filteredApproved.length === 0 ? (
                <p className="text-xs text-[#77717F] py-4 text-center">
                  No approved questions available for this subject yet.
                </p>
              ) : (
                filteredApproved.map((q) => {
                  const selected = form.question_ids.includes(q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => toggleQuestion(q.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg border p-2.5 text-left text-xs ${
                        selected
                          ? "border-[#8064A2] bg-[#EDE4F7]"
                          : "border-[#E8E3EC] bg-white"
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                          selected
                            ? "bg-[#8064A2] text-white border-[#8064A2]"
                            : "border-[#E8E3EC]"
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <span className="flex-1 truncate text-[#44345D]">
                        {q.question_text}
                      </span>
                      <Badge variant="neutral">{q.difficulty}</Badge>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-sm text-[#44345D]">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                className="accent-[#8064A2]"
              />
              Publish immediately to students
            </label>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Test</Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Upload HTML Mock Test Modal */}
      <Modal
        open={htmlModalOpen}
        onClose={() => setHtmlModalOpen(false)}
        title="Upload Mock Test from HTML"
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleImportHtmlTest} className="space-y-4">
          <div className="rounded-xl border border-[#E8E3EC] bg-[#F4EFFA] p-4 space-y-3">
            <div className="flex items-start gap-3">
              <FileCode2 className="mt-0.5 h-5 w-5 shrink-0 text-[#8064A2]" />
              <div className="text-xs text-[#44345D] space-y-1">
                <p className="font-semibold">
                  Supports NDACDS HTML Mock Format &amp; CBT Base64 HTML Format
                </p>
                <p className="text-[#77717F]">
                  Upload a <code>.html</code> / <code>.htm</code> mock test file
                  containing <code>const Q = [...]</code> (NDACDS format),{" "}
                  <code>var base64Data = &quot;...&quot;</code>, or embedded MCQ JSON.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#8064A2] bg-white px-3.5 py-2 text-xs font-semibold text-[#44345D] hover:bg-[#EDE4F7]">
                <Upload className="h-3.5 w-3.5 text-[#8064A2]" />
                Choose HTML File
                <input
                  type="file"
                  accept=".html,.htm,text/html"
                  onChange={handleHtmlFileChange}
                  className="hidden"
                />
              </label>
              {htmlFileName && (
                <span className="text-xs font-medium text-[#44345D]">
                  Selected: {htmlFileName}
                </span>
              )}
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Or paste raw HTML source</Label>
              <Textarea
                rows={4}
                value={htmlContent}
                onChange={(e) => applyHtmlSource(e.target.value)}
                placeholder="<!doctype html>... Paste your HTML mock test code here"
                className="font-mono text-xs"
              />
            </div>
          </div>

          {htmlParseError && (
            <div className="rounded-lg border border-[#D9A441]/50 bg-[#D9A441]/10 px-3.5 py-2.5 text-sm text-[#44345D]">
              {htmlParseError}
            </div>
          )}

          {htmlPreview && (
            <div className="rounded-xl border border-[#6D9B79]/40 bg-[#6D9B79]/10 p-3.5 text-xs text-[#44345D] space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                <span>
                  Detected {htmlPreview.questions.length} valid MCQs (Format:{" "}
                  {htmlPreview.format})
                </span>
                <Badge variant="success">Ready to Import</Badge>
              </div>
              <p className="text-[#77717F] line-clamp-2">
                Sample Q1: {htmlPreview.questions[0]?.question_text}
              </p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Category / Subject *</Label>
              <Select
                required
                value={htmlForm.subject_id}
                onChange={(e) =>
                  setHtmlForm({ ...htmlForm, subject_id: e.target.value })
                }
              >
                <option value="">Select category...</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Test Title *</Label>
              <Input
                required
                value={htmlForm.title}
                onChange={(e) =>
                  setHtmlForm({ ...htmlForm, title: e.target.value })
                }
                placeholder="e.g., CDS (I) 2026 — English Mock Test"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label>Description</Label>
            <Textarea
              rows={2}
              value={htmlForm.description}
              onChange={(e) =>
                setHtmlForm({ ...htmlForm, description: e.target.value })
              }
              placeholder="Coverage and marking instructions..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="space-y-1">
              <Label>Mode</Label>
              <Select
                value={htmlForm.mode}
                onChange={(e) =>
                  setHtmlForm({
                    ...htmlForm,
                    mode: e.target.value as "exam" | "practice",
                  })
                }
              >
                <option value="exam">Exam</option>
                <option value="practice">Practice</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Difficulty</Label>
              <Select
                value={htmlForm.difficulty}
                onChange={(e) =>
                  setHtmlForm({
                    ...htmlForm,
                    difficulty: e.target.value as "Easy" | "Medium" | "Hard" | "Mixed",
                  })
                }
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
                <option value="Mixed">Mixed</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Duration (m)</Label>
              <Input
                type="number"
                min={1}
                max={360}
                value={htmlForm.duration_minutes}
                onChange={(e) =>
                  setHtmlForm({
                    ...htmlForm,
                    duration_minutes: Number(e.target.value),
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>+ Marks</Label>
              <Input
                type="number"
                step="0.01"
                min={0.1}
                value={htmlForm.positive_marks}
                onChange={(e) =>
                  setHtmlForm({
                    ...htmlForm,
                    positive_marks: Number(e.target.value),
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>- Marks</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={htmlForm.negative_marks}
                onChange={(e) =>
                  setHtmlForm({
                    ...htmlForm,
                    negative_marks: Number(e.target.value),
                  })
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="inline-flex items-center gap-2 text-sm text-[#44345D]">
              <input
                type="checkbox"
                checked={htmlForm.is_published}
                onChange={(e) =>
                  setHtmlForm({ ...htmlForm, is_published: e.target.checked })
                }
                className="accent-[#8064A2]"
              />
              Publish immediately to students (Published Mock Tests)
            </label>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setHtmlModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!htmlPreview || importingHtml}
              >
                {importingHtml
                  ? "Importing..."
                  : `Import & Save (${htmlPreview?.questions.length ?? 0} MCQs)`}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
