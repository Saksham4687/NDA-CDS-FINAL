"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  Check,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import type { AiProvider, DifficultyLevel, OptionKey, Subject } from "@/types/database";

interface DraftQuestion {
  id: string;
  question: string;
  options: { A: string; B: string; C: string; D: string };
  correct_answer: OptionKey;
  explanation: string;
  difficulty: DifficultyLevel;
  selected: boolean;
}

export default function AdminAiGeneratorPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [unit, setUnit] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("Medium");
  const [count, setCount] = useState(5);
  const [referenceText, setReferenceText] = useState("");
  const [provider, setProvider] = useState<AiProvider>("groq");

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [drafts, setDrafts] = useState<DraftQuestion[]>([]);
  const [lastProviderUsed, setLastProviderUsed] = useState<AiProvider>("groq");
  const [errorInfo, setErrorInfo] = useState<{
    message: string;
    alternateProvider?: AiProvider;
  } | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/subjects").then((r) => r.json()),
      fetch("/api/admin/settings").then((r) => r.json()),
    ]).then(([subData, setData]) => {
      const subs = (subData.subjects ?? []) as Subject[];
      setSubjects(subs);
      if (subs.length > 0) setSubjectId(subs[0].id);
      if (setData?.settings?.ai_provider) {
        setProvider(setData.settings.ai_provider);
      }
    });
  }, []);

  async function runGeneration(overrideProvider?: AiProvider) {
    const activeProvider = overrideProvider || provider;
    setGenerating(true);
    setErrorInfo(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/admin/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId,
          unit,
          topic,
          difficulty,
          count: Number(count),
          referenceText,
          provider: activeProvider,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorInfo({
          message: json.error || "AI generation failed.",
          alternateProvider: json.alternateProvider,
        });
        return;
      }

      setLastProviderUsed(json.providerUsed);
      const list = (json.questions ?? []).map(
        (q: Omit<DraftQuestion, "id" | "selected">, idx: number) => ({
          ...q,
          id: `${Date.now()}-${idx}`,
          selected: true,
        })
      );
      setDrafts(list);
      if (json.duplicatesSkipped > 0) {
        setSuccessMsg(
          `Generated ${list.length} unique MCQs (${json.duplicatesSkipped} duplicate(s) filtered out).`
        );
      }
    } catch {
      setErrorInfo({ message: "Network error communicating with AI endpoint." });
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveApproved() {
    const selectedQuestions = drafts.filter((d) => d.selected);
    if (selectedQuestions.length === 0) {
      setErrorInfo({ message: "Select at least one question to approve and save." });
      return;
    }

    setSaving(true);
    setErrorInfo(null);
    try {
      const res = await fetch("/api/admin/ai/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId,
          unitName: unit || null,
          topicName: topic || null,
          providerUsed: lastProviderUsed,
          questions: selectedQuestions,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorInfo({ message: json.error || "Failed to save approved questions." });
        return;
      }
      setSuccessMsg(
        `Saved ${json.savedCount} approved question(s) to the NDACDS Question Bank.`
      );
      setDrafts((prev) => prev.filter((d) => !d.selected));
    } finally {
      setSaving(false);
    }
  }

  function updateDraft(id: string, patch: Partial<DraftQuestion>) {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#44345D]">AI Question Generator</h1>
        <p className="mt-1 text-sm text-[#77717F]">
          Generate syllabus-aligned MCQs via Groq or Google Gemini, review/edit them,
          and save approved items to the database.
        </p>
      </div>

      {/* Generator Form */}
      <Card>
        <CardHeader className="border-b border-[#E8E3EC] bg-[#F4EFFA] rounded-t-xl">
          <CardTitle className="flex items-center gap-2">
            <BrainCircuit className="h-5 w-5 text-[#8064A2]" />
            Generation Parameters
          </CardTitle>
          <CardDescription>
            Server-side API keys protect credentials and enforce JSON validation &amp;
            deduplication.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Subject *</Label>
              <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Unit / Chapter</Label>
              <Input
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="e.g., Algebra"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Topic</Label>
              <Input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Quadratic Equations"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Difficulty</Label>
              <Select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Number of MCQs (1–90)</Label>
              <Input
                type="number"
                min={1}
                max={90}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>AI Provider</Label>
              <Select
                value={provider}
                onChange={(e) => setProvider(e.target.value as AiProvider)}
              >
                <option value="groq">Groq API</option>
                <option value="gemini">Google Gemini API</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Optional Reference Material / Syllabus Notes</Label>
            <Textarea
              value={referenceText}
              onChange={(e) => setReferenceText(e.target.value)}
              placeholder="Paste syllabus topics, key concepts, or reference notes to guide the AI..."
            />
          </div>

          <div className="flex justify-end">
            <Button
              onClick={() => runGeneration()}
              disabled={generating || !subjectId}
              size="lg"
            >
              <RefreshCw className={`h-4 w-4 ${generating ? "animate-spin" : ""}`} />
              {generating ? "Generating MCQs..." : "Generate Questions"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Error / Rate-limit Banner with one-click Provider Switch */}
      {errorInfo && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#D9A441] bg-[#D9A441]/15 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 text-sm text-[#44345D]">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#D9A441]" />
            <span>{errorInfo.message}</span>
          </div>
          {errorInfo.alternateProvider && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const alt = errorInfo.alternateProvider!;
                setProvider(alt);
                void runGeneration(alt);
              }}
            >
              Switch to {errorInfo.alternateProvider === "gemini" ? "Google Gemini" : "Groq"}
            </Button>
          )}
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl border border-[#6D9B79]/50 bg-[#6D9B79]/10 px-4 py-3 text-sm text-[#44345D]">
          {successMsg}
        </div>
      )}

      {/* Generated Review Workspace */}
      {drafts.length > 0 && (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Review &amp; Edit Generated MCQs ({drafts.length})</CardTitle>
              <CardDescription>
                Edit text or options inline, uncheck/delete unwanted items, and save
                approved questions to the database.
              </CardDescription>
            </div>
            <Button onClick={handleSaveApproved} disabled={saving}>
              <Save className="h-4 w-4" />
              {saving
                ? "Saving..."
                : `Approve & Save Selected (${drafts.filter((d) => d.selected).length})`}
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {drafts.map((d, idx) => (
              <div
                key={d.id}
                className={`rounded-xl border p-4 space-y-3 ${
                  d.selected
                    ? "border-[#8064A2] bg-[#F4EFFA]/60"
                    : "border-[#E8E3EC] bg-[#F7F6F8] opacity-75"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateDraft(d.id, { selected: !d.selected })}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold border ${
                        d.selected
                          ? "bg-[#8064A2] text-white border-[#8064A2]"
                          : "bg-white text-[#77717F] border-[#E8E3EC]"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {d.selected ? "Approved for Save" : "Excluded"}
                    </button>
                    <Badge variant="neutral">Q{idx + 1}</Badge>
                    <Badge variant="soft">{d.difficulty}</Badge>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() =>
                      setDrafts((prev) => prev.filter((item) => item.id !== d.id))
                    }
                    aria-label="Remove generated question"
                  >
                    <Trash2 className="h-4 w-4 text-[#77717F]" />
                  </Button>
                </div>

                <Textarea
                  value={d.question}
                  onChange={(e) => updateDraft(d.id, { question: e.target.value })}
                />

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {(["A", "B", "C", "D"] as const).map((key) => (
                    <div key={key} className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#44345D] w-4">{key}</span>
                      <Input
                        value={d.options[key]}
                        onChange={(e) =>
                          updateDraft(d.id, {
                            options: { ...d.options, [key]: e.target.value },
                          })
                        }
                      />
                    </div>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="space-y-1">
                    <Label className="text-xs">Correct Answer</Label>
                    <Select
                      value={d.correct_answer}
                      onChange={(e) =>
                        updateDraft(d.id, {
                          correct_answer: e.target.value as OptionKey,
                        })
                      }
                    >
                      <option value="A">A</option>
                      <option value="B">B</option>
                      <option value="C">C</option>
                      <option value="D">D</option>
                    </Select>
                  </div>
                  <div className="space-y-1 sm:col-span-3">
                    <Label className="text-xs">Explanation</Label>
                    <Input
                      value={d.explanation}
                      onChange={(e) =>
                        updateDraft(d.id, { explanation: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
