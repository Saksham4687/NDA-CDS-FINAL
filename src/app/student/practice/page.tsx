"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BrainCircuit,
  Calendar,
  Clock,
  FileCheck2,
  Play,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select } from "@/components/ui/input";
import { formatDateTime } from "@/lib/utils";
import type { Subject, Test, Topic } from "@/types/database";

interface EnrichedTest extends Test {
  completed_attempts: number;
  in_progress_attempt_id: string | null;
  is_upcoming: boolean;
  is_expired: boolean;
}

export default function StudentPracticePage() {
  const router = useRouter();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [tests, setTests] = useState<EnrichedTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"ai" | "official">("ai");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [startingId, setStartingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Custom AI Practice Builder State
  const [subjectId, setSubjectId] = useState("");
  const [unitName, setUnitName] = useState("");
  const [topicId, setTopicId] = useState("");
  const [difficulty, setDifficulty] = useState<"Easy" | "Medium" | "Hard">("Medium");
  const [questionCount, setQuestionCount] = useState<10 | 20 | 30 | 50>(10);
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [mode, setMode] = useState<"practice" | "exam">("practice");
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    const requestedTestId = params.get("testId");
    if (requestedTab === "official" || requestedTestId) {
      setActiveTab("official");
    }

    fetch("/api/student/practice-catalog")
      .then((r) => r.json())
      .then((d) => {
        const subjs = (d.subjects ?? []) as Subject[];
        const loadedTests = (d.tests ?? []) as EnrichedTest[];
        setSubjects(subjs);
        setTopics(d.topics ?? []);
        setTests(loadedTests);
        if (subjs.length > 0) setSubjectId(subjs[0].id);

        if (requestedTestId) {
          const targetTest = loadedTests.find((t) => t.id === requestedTestId);
          if (targetTest) {
            if (targetTest.subject_id) {
              setSelectedCategory(targetTest.subject_id);
            }
            const limitReached =
              targetTest.max_attempts > 0 &&
              targetTest.completed_attempts >= targetTest.max_attempts &&
              !targetTest.in_progress_attempt_id;
            if (!targetTest.is_upcoming && !targetTest.is_expired && !limitReached) {
              if (targetTest.in_progress_attempt_id) {
                router.push(`/student/exam/${targetTest.in_progress_attempt_id}`);
                return;
              }
              setStartingId(targetTest.id);
              fetch("/api/attempts/start", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ testId: targetTest.id }),
              })
                .then((res) => res.json().then((j) => ({ ok: res.ok, j })))
                .then(({ ok, j }) => {
                  if (ok && j.attemptId) {
                    router.push(`/student/exam/${j.attemptId}`);
                  } else {
                    setErrorMsg(j.error || "Could not start selected test.");
                    setStartingId(null);
                  }
                })
                .catch(() => {
                  setErrorMsg("Network error while starting selected test.");
                  setStartingId(null);
                });
            }
          }
        }
      })
      .catch(() => setErrorMsg("Failed to load practice catalog."))
      .finally(() => setLoading(false));
  }, [router]);

  const subjectTopics = useMemo(
    () => topics.filter((t) => t.subject_id === subjectId),
    [topics, subjectId]
  );

  const uniqueUnits = useMemo(() => {
    const set = new Set(subjectTopics.map((t) => t.unit));
    return Array.from(set);
  }, [subjectTopics]);

  const filteredTopics = useMemo(() => {
    if (!unitName) return subjectTopics;
    return subjectTopics.filter((t) => t.unit === unitName);
  }, [subjectTopics, unitName]);

  const testCategories = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number }>();
    for (const s of subjects) {
      counts.set(s.id, { id: s.id, name: s.name, count: 0 });
    }
    for (const t of tests) {
      const catId = t.subject_id || "general";
      const catName = t.subjects?.name || "General";
      const current = counts.get(catId) || { id: catId, name: catName, count: 0 };
      current.count += 1;
      counts.set(catId, current);
    }
    return Array.from(counts.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name);
    });
  }, [subjects, tests]);

  const filteredTests = useMemo(() => {
    if (selectedCategory === "all") return tests;
    return tests.filter((t) => (t.subject_id || "general") === selectedCategory);
  }, [tests, selectedCategory]);

  async function handleGeneratePractice(e: React.FormEvent) {
    e.preventDefault();
    if (!subjectId) {
      setErrorMsg("Please select a subject first.");
      return;
    }
    setErrorMsg(null);
    setGenerating(true);

    try {
      const selectedTopic = topics.find((t) => t.id === topicId);
      const res = await fetch("/api/student/practice-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId,
          topicId: topicId || null,
          unitName: unitName || selectedTopic?.unit || null,
          topicName: selectedTopic?.name || null,
          difficulty,
          questionCount,
          durationMinutes: Number(durationMinutes),
          mode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Could not start practice session.");
        setGenerating(false);
        return;
      }
      router.push(`/student/exam/${json.attemptId}`);
    } catch {
      setErrorMsg("Network error while preparing your test.");
      setGenerating(false);
    }
  }

  async function handleStartOfficialTest(test: EnrichedTest) {
    setErrorMsg(null);
    if (test.in_progress_attempt_id) {
      router.push(`/student/exam/${test.in_progress_attempt_id}`);
      return;
    }
    setStartingId(test.id);
    try {
      const res = await fetch("/api/attempts/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ testId: test.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Could not start test.");
        setStartingId(null);
        return;
      }
      router.push(`/student/exam/${json.attemptId}`);
    } catch {
      setErrorMsg("Network error while starting test.");
      setStartingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#44345D]">
          Practice &amp; Mock Examinations
        </h1>
        <p className="mt-1 text-sm text-[#77717F]">
          Generate a tailored MCQ practice session or attempt scheduled NDACDS tests.
        </p>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="grid w-full grid-cols-1 gap-1 rounded-xl border border-[#E8E3EC] bg-white p-1 sm:inline-flex sm:w-auto">
        <button
          type="button"
          onClick={() => setActiveTab("ai")}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors sm:py-2 ${
            activeTab === "ai"
              ? "bg-[#EDE4F7] text-[#44345D]"
              : "text-[#77717F] hover:text-[#44345D]"
          }`}
        >
          <BrainCircuit className="h-4 w-4 shrink-0 text-[#8064A2]" />
          AI Custom Practice Builder
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("official")}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors sm:py-2 ${
            activeTab === "official"
              ? "bg-[#EDE4F7] text-[#44345D]"
              : "text-[#77717F] hover:text-[#44345D]"
          }`}
        >
          <FileCheck2 className="h-4 w-4 shrink-0 text-[#8064A2]" />
          Published Mock Tests ({tests.length})
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#D9A441]/50 bg-[#D9A441]/10 px-4 py-3 text-sm text-[#44345D]">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-white border border-[#E8E3EC]" />
      ) : activeTab === "ai" ? (
        <Card className="bg-white">
          <CardHeader className="border-b border-[#E8E3EC] bg-[#F4EFFA] rounded-t-xl">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#8064A2]" />
              <CardTitle>Configure Practice / Mock Session</CardTitle>
            </div>
            <CardDescription>
              Reuses approved NDACDS questions first and supplements with AI-generated
              MCQs when needed.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            {subjects.length === 0 ? (
              <div className="rounded-xl bg-[#F7F6F8] p-8 text-center text-sm text-[#77717F]">
                No active subjects are available yet. Ask your administrator to add
                subjects in the Admin Panel.
              </div>
            ) : (
              <form onSubmit={handleGeneratePractice} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="subject">Subject *</Label>
                    <Select
                      id="subject"
                      value={subjectId}
                      onChange={(e) => {
                        setSubjectId(e.target.value);
                        setUnitName("");
                        setTopicId("");
                      }}
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="unit">Unit / Chapter</Label>
                    <Select
                      id="unit"
                      value={unitName}
                      onChange={(e) => {
                        setUnitName(e.target.value);
                        setTopicId("");
                      }}
                    >
                      <option value="">All Units</option>
                      {uniqueUnits.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="topic">Topic</Label>
                    <Select
                      id="topic"
                      value={topicId}
                      onChange={(e) => setTopicId(e.target.value)}
                    >
                      <option value="">All Topics (Mixed)</option>
                      {filteredTopics.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="difficulty">Difficulty Level</Label>
                    <Select
                      id="difficulty"
                      value={difficulty}
                      onChange={(e) =>
                        setDifficulty(e.target.value as "Easy" | "Medium" | "Hard")
                      }
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="count">Number of Questions</Label>
                    <Select
                      id="count"
                      value={questionCount}
                      onChange={(e) =>
                        setQuestionCount(Number(e.target.value) as 10 | 20 | 30 | 50)
                      }
                    >
                      <option value={10}>10 Questions</option>
                      <option value={20}>20 Questions</option>
                      <option value={30}>30 Questions</option>
                      <option value={50}>50 Questions</option>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="duration">Test Duration (Minutes)</Label>
                    <Input
                      id="duration"
                      type="number"
                      min={5}
                      max={180}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Examination Mode</Label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setMode("practice")}
                      className={`rounded-xl border p-4 text-left transition-colors ${
                        mode === "practice"
                          ? "border-[#8064A2] bg-[#EDE4F7]"
                          : "border-[#E8E3EC] bg-[#F7F6F8] hover:bg-[#F4EFFA]"
                      }`}
                    >
                      <p className="font-semibold text-[#44345D]">Practice Mode</p>
                      <p className="mt-1 text-xs text-[#77717F]">
                        No negative marking. Focused learning with post-submit explanations.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("exam")}
                      className={`rounded-xl border p-4 text-left transition-colors ${
                        mode === "exam"
                          ? "border-[#8064A2] bg-[#EDE4F7]"
                          : "border-[#E8E3EC] bg-[#F7F6F8] hover:bg-[#F4EFFA]"
                      }`}
                    >
                      <p className="font-semibold text-[#44345D]">Examination Mode</p>
                      <p className="mt-1 text-xs text-[#77717F]">
                        Applies official NDACDS positive &amp; negative marking rules.
                      </p>
                    </button>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" size="lg" disabled={generating}>
                    <Play className="h-4 w-4" />
                    {generating ? "Preparing Questions..." : "Start Test Session"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      ) : tests.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-[#77717F]">
            No published mock tests are available right now. Try the AI Custom Practice
            Builder!
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {testCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  selectedCategory === "all"
                    ? "border-[#8064A2] bg-[#EDE4F7] text-[#44345D]"
                    : "border-[#E8E3EC] bg-white text-[#77717F] hover:border-[#8064A2]/50 hover:text-[#44345D]"
                }`}
              >
                All Categories ({tests.length})
              </button>
              {testCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    selectedCategory === cat.id
                      ? "border-[#8064A2] bg-[#EDE4F7] text-[#44345D]"
                      : "border-[#E8E3EC] bg-white text-[#77717F] hover:border-[#8064A2]/50 hover:text-[#44345D]"
                  }`}
                >
                  {cat.name} ({cat.count})
                </button>
              ))}
            </div>
          )}

          {filteredTests.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center space-y-3">
                <p className="text-sm text-[#77717F]">
                  No published mock tests in this category yet.
                </p>
                {selectedCategory !== "all" &&
                  subjects.some((s) => s.id === selectedCategory) && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setSubjectId(selectedCategory);
                        setUnitName("");
                        setTopicId("");
                        setActiveTab("ai");
                      }}
                    >
                      <BrainCircuit className="h-4 w-4 text-[#8064A2]" />
                      Generate AI Practice Test in This Category
                    </Button>
                  )}
              </CardContent>
            </Card>
          ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {filteredTests.map((test) => {
              const limitReached =
                test.max_attempts > 0 &&
                test.completed_attempts >= test.max_attempts &&
                !test.in_progress_attempt_id;
              const disabled =
                test.is_upcoming ||
                test.is_expired ||
                limitReached ||
                startingId === test.id;

              return (
                <Card key={test.id} className="flex flex-col justify-between bg-white">
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="soft">
                        {test.subjects?.name || "General"}
                      </Badge>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="default" className="capitalize">
                          {test.difficulty}
                        </Badge>
                        <Badge variant="default" className="capitalize">
                          {test.mode}
                        </Badge>
                      </div>
                    </div>
                  <CardTitle className="mt-2">{test.title}</CardTitle>
                  {test.description && (
                    <CardDescription className="line-clamp-2">
                      {test.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-xl bg-[#F7F6F8] p-3 text-xs text-[#77717F] space-y-1.5">
                    <div className="flex justify-between">
                      <span className="inline-flex items-center gap-1">
                        <FileCheck2 className="h-3.5 w-3.5 text-[#8064A2]" />
                        {test.total_questions} Questions
                      </span>
                      <span className="font-medium text-[#44345D]">
                        +{test.positive_marks} / -{test.negative_marks}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-[#8064A2]" />
                        {test.duration_minutes} mins
                      </span>
                      <span>
                        Attempts: {test.completed_attempts}
                        {test.max_attempts > 0 ? ` / ${test.max_attempts}` : " (Unlimited)"}
                      </span>
                    </div>
                    {(test.starts_at || test.ends_at) && (
                      <div className="flex items-center gap-1 pt-1 border-t border-[#E8E3EC]">
                        <Calendar className="h-3.5 w-3.5 text-[#8064A2]" />
                        <span>
                          {test.ends_at
                            ? `Closes ${formatDateTime(test.ends_at)}`
                            : `Starts ${formatDateTime(test.starts_at)}`}
                        </span>
                      </div>
                    )}
                  </div>

                  <Button
                    className="w-full"
                    disabled={disabled}
                    onClick={() => handleStartOfficialTest(test)}
                  >
                    {startingId === test.id
                      ? "Starting..."
                      : test.in_progress_attempt_id
                      ? "Resume Attempt"
                      : test.is_upcoming
                      ? "Not Started Yet"
                      : test.is_expired
                      ? "Test Closed"
                      : limitReached
                      ? "Max Attempts Reached"
                      : "Start Examination"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
          </div>
          )}
        </div>
      )}
    </div>
  );
}
