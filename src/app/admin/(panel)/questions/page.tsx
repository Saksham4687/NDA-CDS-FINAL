"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { DifficultyLevel, OptionKey, Question, Subject, Topic } from "@/types/database";

export default function AdminQuestionsPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [filterSubject, setFilterSubject] = useState("all");
  const [filterDifficulty, setFilterDifficulty] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [search, setSearch] = useState("");

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [qForm, setQForm] = useState({
    subject_id: "",
    topic_id: "",
    question_text: "",
    option_a: "",
    option_b: "",
    option_c: "",
    option_d: "",
    correct_option: "A" as OptionKey,
    explanation: "",
    difficulty: "Medium" as DifficultyLevel,
    status: "approved" as "pending" | "approved" | "rejected",
  });

  // Bulk Upload Modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkFormat, setBulkFormat] = useState<"csv" | "json">("csv");
  const [bulkSubjectId, setBulkSubjectId] = useState("");
  const [bulkContent, setBulkContent] = useState("");
  const [bulkImporting, setBulkImporting] = useState(false);

  const loadQuestions = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({
      subjectId: filterSubject,
      difficulty: filterDifficulty,
      status: filterStatus,
    });
    if (search.trim()) params.set("search", search.trim());

    fetch(`/api/admin/questions?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setQuestions(d.questions ?? []))
      .finally(() => setLoading(false));
  }, [filterSubject, filterDifficulty, filterStatus, search]);

  useEffect(() => {
    fetch("/api/admin/subjects")
      .then((r) => r.json())
      .then((d) => {
        const subs = (d.subjects ?? []) as Subject[];
        setSubjects(subs);
        setTopics(d.topics ?? []);
        if (subs.length > 0) {
          setQForm((prev) => ({ ...prev, subject_id: subs[0].id }));
          setBulkSubjectId(subs[0].id);
        }
      });
  }, []);

  useEffect(() => {
    const t = setTimeout(loadQuestions, 250);
    return () => clearTimeout(t);
  }, [loadQuestions]);

  function openNewModal() {
    setEditingId(null);
    setQForm({
      subject_id: subjects[0]?.id || "",
      topic_id: "",
      question_text: "",
      option_a: "",
      option_b: "",
      option_c: "",
      option_d: "",
      correct_option: "A",
      explanation: "",
      difficulty: "Medium",
      status: "approved",
    });
    setModalOpen(true);
  }

  function openEditModal(q: Question) {
    setEditingId(q.id);
    setQForm({
      subject_id: q.subject_id,
      topic_id: q.topic_id || "",
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_option: q.correct_option,
      explanation: q.explanation,
      difficulty: q.difficulty,
      status: q.status,
    });
    setModalOpen(true);
  }

  async function handleSaveQuestion(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const endpoint = "/api/admin/questions";
    const method = editingId ? "PATCH" : "POST";
    const payload = editingId
      ? { id: editingId, ...qForm, topic_id: qForm.topic_id || null }
      : { ...qForm, topic_id: qForm.topic_id || null };

    const res = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error || "Failed to save question.");
      return;
    }
    setModalOpen(false);
    setSuccessMsg(editingId ? "Question updated." : "Question added to bank.");
    loadQuestions();
  }

  async function handleStatusChange(id: string, status: "approved" | "rejected") {
    const res = await fetch("/api/admin/questions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setQuestions((prev) =>
        prev.map((q) => (q.id === id ? { ...q, status } : q))
      );
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this question permanently?")) return;
    const res = await fetch(`/api/admin/questions?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setQuestions((prev) => prev.filter((q) => q.id !== id));
    }
  }

  async function handleBulkUpload(e: React.FormEvent) {
    e.preventDefault();
    setBulkImporting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/admin/questions/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject_id: bulkSubjectId,
          format: bulkFormat,
          content: bulkContent,
          autoApprove: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Bulk upload failed.");
      } else {
        setSuccessMsg(
          `Imported ${json.importedCount} question(s) out of ${json.submittedRows} valid rows.`
        );
        setBulkOpen(false);
        setBulkContent("");
        loadQuestions();
      }
    } finally {
      setBulkImporting(false);
    }
  }

  function handleFileRead(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setBulkContent(String(reader.result || ""));
    reader.readAsText(file);
  }

  const subjectTopics = topics.filter((t) => t.subject_id === qForm.subject_id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#44345D]">Question Bank Management</h1>
          <p className="mt-1 text-sm text-[#77717F]">
            Review AI-generated MCQs, add manual questions, or bulk import CSV/JSON.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="outline" onClick={() => setBulkOpen(true)}>
            <Upload className="h-4 w-4 text-[#8064A2]" />
            Bulk CSV / JSON Upload
          </Button>
          <Button onClick={openNewModal} disabled={subjects.length === 0}>
            <Plus className="h-4 w-4" />
            Add Question
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#D9A441]/50 bg-[#D9A441]/10 px-4 py-3 text-sm text-[#44345D]">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl border border-[#6D9B79]/50 bg-[#6D9B79]/10 px-4 py-3 text-sm text-[#44345D]">
          {successMsg}
        </div>
      )}

      {/* Filter Bar */}
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#77717F]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search question text..."
              className="pl-9"
            />
          </div>
          <Select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Select
            value={filterDifficulty}
            onChange={(e) => setFilterDifficulty(e.target.value)}
          >
            <option value="all">All Difficulties</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </Select>
          <Select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </Select>
        </CardContent>
      </Card>

      {/* Questions List */}
      <Card>
        <CardHeader>
          <CardTitle>Questions ({questions.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-48 animate-pulse rounded-xl bg-[#F7F6F8]" />
          ) : questions.length === 0 ? (
            <div className="rounded-xl bg-[#F7F6F8] py-12 text-center text-sm text-[#77717F]">
              No questions match your filters.
            </div>
          ) : (
            <div className="space-y-3">
              {questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-[#E8E3EC] bg-[#F7F6F8] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="soft">{q.subjects?.name || "Subject"}</Badge>
                      <Badge variant="neutral">{q.difficulty}</Badge>
                      <Badge
                        variant={
                          q.status === "approved"
                            ? "success"
                            : q.status === "pending"
                            ? "warning"
                            : "neutral"
                        }
                        className="capitalize"
                      >
                        {q.status}
                      </Badge>
                      <span className="text-xs text-[#77717F]">{q.source}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {q.status !== "approved" && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleStatusChange(q.id, "approved")}
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                      )}
                      {q.status !== "rejected" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStatusChange(q.id, "rejected")}
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEditModal(q)}
                        aria-label="Edit question"
                      >
                        <Edit3 className="h-4 w-4 text-[#8064A2]" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleDelete(q.id)}
                        aria-label="Delete question"
                      >
                        <Trash2 className="h-4 w-4 text-[#77717F]" />
                      </Button>
                    </div>
                  </div>

                  <p className="text-sm font-medium text-[#44345D]">{q.question_text}</p>

                  <div className="grid gap-1.5 text-xs text-[#77717F] sm:grid-cols-2">
                    {(["A", "B", "C", "D"] as const).map((key) => {
                      const val =
                        key === "A"
                          ? q.option_a
                          : key === "B"
                          ? q.option_b
                          : key === "C"
                          ? q.option_c
                          : q.option_d;
                      const isAns = q.correct_option === key;
                      return (
                        <div
                          key={key}
                          className={
                            isAns
                              ? "rounded-lg border border-[#6D9B79]/50 bg-white px-2.5 py-1.5 font-semibold text-[#44345D]"
                              : "rounded-lg bg-white px-2.5 py-1.5"
                          }
                        >
                          <strong>{key}:</strong> {val}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Manual Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Question" : "Add Question"}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveQuestion} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Subject *</Label>
              <Select
                required
                value={qForm.subject_id}
                onChange={(e) =>
                  setQForm({ ...qForm, subject_id: e.target.value, topic_id: "" })
                }
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Topic</Label>
              <Select
                value={qForm.topic_id}
                onChange={(e) => setQForm({ ...qForm, topic_id: e.target.value })}
              >
                <option value="">General</option>
                {subjectTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.unit} – {t.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Difficulty</Label>
              <Select
                value={qForm.difficulty}
                onChange={(e) =>
                  setQForm({ ...qForm, difficulty: e.target.value as DifficultyLevel })
                }
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label>Question Text *</Label>
            <Textarea
              required
              value={qForm.question_text}
              onChange={(e) => setQForm({ ...qForm, question_text: e.target.value })}
              placeholder="Enter clear MCQ question..."
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Option A *</Label>
              <Input
                required
                value={qForm.option_a}
                onChange={(e) => setQForm({ ...qForm, option_a: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Option B *</Label>
              <Input
                required
                value={qForm.option_b}
                onChange={(e) => setQForm({ ...qForm, option_b: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Option C *</Label>
              <Input
                required
                value={qForm.option_c}
                onChange={(e) => setQForm({ ...qForm, option_c: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Option D *</Label>
              <Input
                required
                value={qForm.option_d}
                onChange={(e) => setQForm({ ...qForm, option_d: e.target.value })}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Correct Answer *</Label>
              <Select
                value={qForm.correct_option}
                onChange={(e) =>
                  setQForm({ ...qForm, correct_option: e.target.value as OptionKey })
                }
              >
                <option value="A">Option A</option>
                <option value="B">Option B</option>
                <option value="C">Option C</option>
                <option value="D">Option D</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Status</Label>
              <Select
                value={qForm.status}
                onChange={(e) =>
                  setQForm({
                    ...qForm,
                    status: e.target.value as "pending" | "approved" | "rejected",
                  })
                }
              >
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label>Explanation</Label>
            <Textarea
              value={qForm.explanation}
              onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })}
              placeholder="Explain why the correct answer is right..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Question</Button>
          </div>
        </form>
      </Modal>

      {/* Bulk Upload Modal */}
      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Bulk Upload Questions (CSV / JSON)"
        description="CSV headers: question,option_a,option_b,option_c,option_d,correct_option,explanation,difficulty"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleBulkUpload} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Target Subject *</Label>
              <Select
                value={bulkSubjectId}
                onChange={(e) => setBulkSubjectId(e.target.value)}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Format</Label>
              <Select
                value={bulkFormat}
                onChange={(e) => setBulkFormat(e.target.value as "csv" | "json")}
              >
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label>Upload File (optional)</Label>
            <Input
              type="file"
              accept=".csv,.json,.txt"
              onChange={handleFileRead}
            />
          </div>

          <div className="space-y-1">
            <Label>Or Paste {bulkFormat.toUpperCase()} Content *</Label>
            <Textarea
              required
              rows={8}
              value={bulkContent}
              onChange={(e) => setBulkContent(e.target.value)}
              placeholder={
                bulkFormat === "csv"
                  ? 'question,option_a,option_b,option_c,option_d,correct_option,explanation,difficulty\n"Which is a DBMS?",Python,MySQL,HTML,CSS,B,"MySQL is an RDBMS",Easy'
                  : '[{"question":"Which is a DBMS?","options":{"A":"Python","B":"MySQL","C":"HTML","D":"CSS"},"correct_answer":"B","explanation":"MySQL is an RDBMS","difficulty":"Easy"}]'
              }
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setBulkOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={bulkImporting}>
              {bulkImporting ? "Importing..." : "Import Questions"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
