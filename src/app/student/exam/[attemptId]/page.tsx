"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Send,
} from "lucide-react";
import { NdacdsLogo } from "@/components/brand/NdacdsLogo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { cn, formatClock } from "@/lib/utils";
import type { OptionKey, SanitizedExamQuestion } from "@/types/database";

interface ExamPayload {
  attempt: {
    id: string;
    test_id: string;
    status: string;
    mode: string;
    remaining_seconds: number;
  };
  test: {
    id: string;
    title: string;
    duration_minutes: number;
    positive_marks: number;
    negative_marks: number;
  };
  questions: SanitizedExamQuestion[];
  redirectToResult?: boolean;
}

export default function ExamInterfacePage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const router = useRouter();

  const [exam, setExam] = useState<ExamPayload | null>(null);
  const [questions, setQuestions] = useState<SanitizedExamQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingIndicator, setSavingIndicator] = useState(false);

  const autoSubmitTriggered = useRef(false);

  const submitExam = useCallback(
    async (isAuto: boolean) => {
      if (submitting || autoSubmitTriggered.current) return;
      autoSubmitTriggered.current = true;
      setSubmitting(true);

      try {
        const res = await fetch(`/api/attempts/${attemptId}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ autoSubmit: isAuto }),
        });
        if (res.ok) {
          router.replace(`/student/results/${attemptId}`);
          return;
        }
        const json = await res.json().catch(() => ({}));
        setErrorMsg(json.error || "Failed to submit test.");
        autoSubmitTriggered.current = false;
        setSubmitting(false);
      } catch {
        setErrorMsg("Network error submitting test.");
        autoSubmitTriggered.current = false;
        setSubmitting(false);
      }
    },
    [attemptId, router, submitting]
  );

  useEffect(() => {
    fetch(`/api/attempts/${attemptId}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Unable to load examination.");
        if (json.redirectToResult) {
          router.replace(`/student/results/${attemptId}`);
          return;
        }
        setExam(json);
        setQuestions(json.questions || []);
        setRemainingSeconds(json.attempt?.remaining_seconds ?? 0);
      })
      .catch((err) => setErrorMsg(err instanceof Error ? err.message : "Error loading exam."))
      .finally(() => setLoading(false));
  }, [attemptId, router]);

  // Countdown timer with auto-submit when expired
  useEffect(() => {
    if (!exam || loading || exam.redirectToResult) return;
    if (remainingSeconds <= 0) {
      submitExam(true);
      return;
    }

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          submitExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [exam, loading, remainingSeconds, submitExam]);

  async function saveQuestionState(
    questionId: string,
    selectedOption: OptionKey | null,
    isMarkedForReview: boolean
  ) {
    setSavingIndicator(true);
    try {
      await fetch(`/api/attempts/${attemptId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId,
          selectedOption,
          isMarkedForReview,
        }),
      });
    } finally {
      setSavingIndicator(false);
    }
  }

  function handleSelectOption(opt: OptionKey) {
    const q = questions[currentIndex];
    if (!q) return;
    const nextOpt = q.selected_option === opt ? null : opt;
    setQuestions((prev) =>
      prev.map((item, idx) =>
        idx === currentIndex ? { ...item, selected_option: nextOpt } : item
      )
    );
    void saveQuestionState(q.id, nextOpt, q.is_marked_for_review);
  }

  function handleToggleReview() {
    const q = questions[currentIndex];
    if (!q) return;
    const nextReview = !q.is_marked_for_review;
    setQuestions((prev) =>
      prev.map((item, idx) =>
        idx === currentIndex ? { ...item, is_marked_for_review: nextReview } : item
      )
    );
    void saveQuestionState(q.id, q.selected_option, nextReview);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F6F8]">
        <p className="text-sm font-medium text-[#44345D]">
          Loading distraction-free examination environment...
        </p>
      </div>
    );
  }

  if (errorMsg || !exam || questions.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F6F8] p-6 text-center">
        <p className="text-base font-semibold text-[#44345D]">
          {errorMsg || "No questions found in this test."}
        </p>
        <Button className="mt-4" onClick={() => router.push("/student/practice")}>
          Back to Practice Tests
        </Button>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const answeredCount = questions.filter((q) => q.selected_option !== null).length;
  const reviewCount = questions.filter((q) => q.is_marked_for_review).length;
  const unansweredCount = questions.length - answeredCount;
  const isLowTime = remainingSeconds <= 120;

  const optionsList: Array<{ key: OptionKey; text: string }> = [
    { key: "A", text: currentQuestion.option_a },
    { key: "B", text: currentQuestion.option_b },
    { key: "C", text: currentQuestion.option_c },
    { key: "D", text: currentQuestion.option_d },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F6F8]">
      {/* Top Exam Header */}
      <header className="sticky top-0 z-30 border-b border-[#E8E3EC] bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <NdacdsLogo compact />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-[#44345D] sm:text-base">
                {exam.test.title}
              </h1>
              <p className="text-xs text-[#77717F]">
                +{exam.test.positive_marks} / -{exam.test.negative_marks} marking ·{" "}
                {savingIndicator ? "Saving..." : "All responses saved"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={cn(
                "inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-bold tabular-nums",
                isLowTime
                  ? "border-[#D9A441] bg-[#D9A441]/15 text-[#44345D]"
                  : "border-[#E8E3EC] bg-[#F7F6F8] text-[#44345D]"
              )}
            >
              <Clock className="h-4 w-4 text-[#8064A2]" />
              {formatClock(remainingSeconds)}
            </div>

            <Button
              onClick={() => setConfirmOpen(true)}
              disabled={submitting}
            >
              <Send className="h-4 w-4" />
              Submit Test
            </Button>
          </div>
        </div>
      </header>

      {/* Main Split Area: White Question Area + Lavender Question Palette */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 items-start gap-4 p-3 sm:gap-6 sm:p-6 lg:grid-cols-12">
        {/* White Question Area */}
        <section className="flex h-fit flex-col rounded-2xl border border-[#E8E3EC] bg-white p-4 shadow-card sm:p-6 lg:col-span-8">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E3EC] pb-4">
              <div className="flex items-center gap-2">
                <Badge variant="default">
                  Question {currentIndex + 1} of {questions.length}
                </Badge>
                <Badge variant="neutral">{currentQuestion.difficulty}</Badge>
              </div>
              <Button
                type="button"
                variant={currentQuestion.is_marked_for_review ? "warning" : "outline"}
                size="sm"
                onClick={handleToggleReview}
              >
                <Flag className="h-3.5 w-3.5" />
                {currentQuestion.is_marked_for_review
                  ? "Marked for Review"
                  : "Mark for Review"}
              </Button>
            </div>

            <div className="mt-6">
              <p className="text-base font-medium leading-relaxed text-[#44345D] sm:text-lg whitespace-pre-line">
                {currentQuestion.question_text}
              </p>

              <div className="mt-6 space-y-3">
                {optionsList.map((opt) => {
                  const isSelected = currentQuestion.selected_option === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleSelectOption(opt.key)}
                      className={cn(
                        "flex w-full items-start gap-3.5 rounded-xl border-2 p-4 text-left transition-colors",
                        isSelected
                          ? "border-[#8064A2] bg-[#F4EFFA]"
                          : "border-[#E8E3EC] bg-white hover:border-[#8064A2]/50 hover:bg-[#F7F6F8]"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
                          isSelected
                            ? "bg-[#8064A2] text-white"
                            : "bg-[#F7F6F8] text-[#44345D] border border-[#E8E3EC]"
                        )}
                      >
                        {opt.key}
                      </span>
                      <span className="pt-0.5 text-sm text-[#44345D] sm:text-base">
                        {opt.text}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E3EC] pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>

            <div className="order-last w-full text-center text-xs text-[#77717F] sm:order-none sm:w-auto">
              Click a selected option again to clear response
            </div>

            {currentIndex < questions.length - 1 ? (
              <Button
                type="button"
                onClick={() =>
                  setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))
                }
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button type="button" onClick={() => setConfirmOpen(true)}>
                Review &amp; Submit
              </Button>
            )}
          </div>
        </section>

        {/* Lavender Question Navigation Panel */}
        <aside className="rounded-2xl border border-[#E8E3EC] bg-[#EDE4F7] p-4 shadow-card sm:p-5 lg:col-span-4 lg:sticky lg:top-20 h-fit">
          <h2 className="text-sm font-bold text-[#44345D]">Question Palette</h2>
          <p className="mt-0.5 text-xs text-[#77717F]">
            Jump directly to any question
          </p>

          <div className="mt-4 grid max-h-[360px] grid-cols-5 gap-2 overflow-y-auto p-0.5 min-[440px]:grid-cols-6 sm:grid-cols-8 lg:grid-cols-5">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIndex;
              const isAnswered = q.selected_option !== null;
              const isReview = q.is_marked_for_review;

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={cn(
                    "relative flex h-10 items-center justify-center rounded-lg text-xs font-semibold transition-all border",
                    isCurrent && "ring-2 ring-[#44345D] ring-offset-1",
                    isReview
                      ? "bg-[#D9A441]/25 border-[#D9A441] text-[#44345D]"
                      : isAnswered
                      ? "bg-[#8064A2] border-[#8064A2] text-white"
                      : "bg-white border-[#E8E3EC] text-[#44345D] hover:bg-[#F4EFFA]"
                  )}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="mt-6 space-y-2 rounded-xl border border-[#E8E3EC] bg-white p-4 text-xs text-[#44345D]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-[#8064A2]" />
                Answered
              </span>
              <span className="font-semibold">{answeredCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-[#E8E3EC] bg-white" />
                Unanswered
              </span>
              <span className="font-semibold">{unansweredCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-[#D9A441]" />
                Marked for Review
              </span>
              <span className="font-semibold">{reviewCount}</span>
            </div>
          </div>

          <Button
            className="mt-5 w-full"
            onClick={() => setConfirmOpen(true)}
            disabled={submitting}
          >
            Submit Examination
          </Button>
        </aside>
      </main>

      {/* Submission Confirmation Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => !submitting && setConfirmOpen(false)}
        title="Confirm Test Submission"
        description="Once submitted, you cannot change your answers."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-[#F4EFFA] p-3 border border-[#E8E3EC]">
              <p className="text-xs text-[#77717F]">Answered</p>
              <p className="mt-1 text-lg font-bold text-[#44345D]">{answeredCount}</p>
            </div>
            <div className="rounded-xl bg-[#F7F6F8] p-3 border border-[#E8E3EC]">
              <p className="text-xs text-[#77717F]">Unanswered</p>
              <p className="mt-1 text-lg font-bold text-[#44345D]">{unansweredCount}</p>
            </div>
            <div className="rounded-xl bg-[#D9A441]/10 p-3 border border-[#D9A441]/40">
              <p className="text-xs text-[#77717F]">For Review</p>
              <p className="mt-1 text-lg font-bold text-[#44345D]">{reviewCount}</p>
            </div>
          </div>

          {unansweredCount > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl bg-[#F7F6F8] p-3 text-xs text-[#77717F]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#D9A441]" />
              <span>
                You still have {unansweredCount} unanswered question(s). Unattempted
                questions carry zero marks.
              </span>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setConfirmOpen(false)}
            >
              Continue Test
            </Button>
            <Button
              type="button"
              disabled={submitting}
              onClick={() => submitExam(false)}
            >
              {submitting ? "Submitting..." : "Confirm & Submit"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
