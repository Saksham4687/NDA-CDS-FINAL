"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MinusCircle,
  Trophy,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatDateTime, formatDuration } from "@/lib/utils";
import type { OptionKey, StudentAnswerReview, TestAttempt } from "@/types/database";

interface ResultPayload {
  attempt: TestAttempt;
  testRank: number;
  totalParticipants: number;
  review: StudentAnswerReview[];
}

export default function ResultDetailPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [data, setData] = useState<ResultPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/attempts/${attemptId}/result`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || "Unable to load result.");
        setData(json);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Error loading result"))
      .finally(() => setLoading(false));
  }, [attemptId]);

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-white border border-[#E8E3EC]" />;
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-sm text-[#77717F]">{error || "Result unavailable."}</p>
          <Button asChild className="mt-4">
            <Link href="/student/results">Back to Results</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { attempt, testRank, totalParticipants, review } = data;

  const summaryItems = [
    { label: "Total Questions", value: attempt.total_questions, soft: true },
    { label: "Correct Answers", value: attempt.correct_count, soft: false },
    { label: "Incorrect Answers", value: attempt.incorrect_count, soft: true },
    { label: "Unattempted", value: attempt.unattempted_count, soft: false },
    {
      label: "Marks Obtained",
      value: `${attempt.marks_obtained} / ${attempt.max_marks}`,
      soft: true,
    },
    { label: "Accuracy", value: `${attempt.accuracy_percentage}%`, soft: false },
    {
      label: "Time Taken",
      value: formatDuration(attempt.time_taken_seconds),
      soft: true,
    },
    {
      label: "Test Rank",
      value: `#${testRank} of ${totalParticipants}`,
      soft: false,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-3 mb-1">
            <Link href="/student/results">
              <ArrowLeft className="h-4 w-4" />
              All Results
            </Link>
          </Button>
          <h1 className="text-2xl font-bold text-[#44345D]">
            {attempt.tests?.title || "Test Result Analysis"}
          </h1>
          <p className="mt-1 text-xs text-[#77717F] inline-flex items-center gap-3">
            <span>Submitted {formatDateTime(attempt.submitted_at)}</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-[#8064A2]" />
              {formatDuration(attempt.time_taken_seconds)}
            </span>
          </p>
        </div>

        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/student/leaderboard">
              <Trophy className="h-4 w-4 text-[#8064A2]" />
              Leaderboard
            </Link>
          </Button>
          <Button asChild>
            <Link href="/student/practice">Practice Again</Link>
          </Button>
        </div>
      </div>

      {/* Score Summary Grid */}
      <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-4">
        {summaryItems.map((item) => (
          <Card key={item.label} className={item.soft ? "bg-[#F4EFFA]" : "bg-white"}>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-[#77717F]">{item.label}</p>
              <p className="mt-1.5 text-2xl font-bold text-[#44345D]">{item.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Detailed Answer Review */}
      <Card>
        <CardHeader className="border-b border-[#E8E3EC] bg-[#F4EFFA] rounded-t-xl">
          <CardTitle>Detailed Question-by-Question Review</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-[#E8E3EC] p-0">
          {review.map((q, idx) => {
            const options: Array<{ key: OptionKey; text: string }> = [
              { key: "A", text: q.option_a },
              { key: "B", text: q.option_b },
              { key: "C", text: q.option_c },
              { key: "D", text: q.option_d },
            ];

            const isUnattempted = q.selected_option === null;
            const isCorrect = q.is_correct === true;

            return (
              <div key={q.question_id} className="space-y-4 p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="default">Question {idx + 1}</Badge>
                    <Badge variant="neutral">{q.difficulty}</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    {isUnattempted ? (
                      <Badge variant="neutral">
                        <MinusCircle className="h-3.5 w-3.5" />
                        Unattempted (0)
                      </Badge>
                    ) : isCorrect ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#6D9B79]" />
                        Correct (+{q.marks_awarded})
                      </Badge>
                    ) : (
                      <Badge variant="warning">
                        <XCircle className="h-3.5 w-3.5 text-[#D9A441]" />
                        Incorrect ({q.marks_awarded})
                      </Badge>
                    )}
                  </div>
                </div>

                <p className="text-sm font-medium text-[#44345D] sm:text-base whitespace-pre-line">
                  {q.question_text}
                </p>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {options.map((opt) => {
                    const isCorrectOption = opt.key === q.correct_option;
                    const isSelectedOption = opt.key === q.selected_option;

                    return (
                      <div
                        key={opt.key}
                        className={cn(
                          "flex items-start gap-2.5 rounded-xl border p-3 text-sm",
                          isCorrectOption
                            ? "border-[#6D9B79] bg-[#6D9B79]/10"
                            : isSelectedOption && !isCorrectOption
                            ? "border-[#D9A441] bg-[#D9A441]/10"
                            : "border-[#E8E3EC] bg-[#F7F6F8]"
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold",
                            isCorrectOption
                              ? "bg-[#6D9B79] text-white"
                              : isSelectedOption
                              ? "bg-[#D9A441] text-white"
                              : "bg-white text-[#44345D] border border-[#E8E3EC]"
                          )}
                        >
                          {opt.key}
                        </span>
                        <div className="flex-1 text-[#44345D]">
                          <span>{opt.text}</span>
                          {isCorrectOption && (
                            <span className="ml-2 text-xs font-semibold text-[#6D9B79]">
                              (Correct Answer)
                            </span>
                          )}
                          {isSelectedOption && !isCorrectOption && (
                            <span className="ml-2 text-xs font-semibold text-[#D9A441]">
                              (Your Answer)
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div className="rounded-xl border border-[#E8E3EC] bg-[#F4EFFA] p-4 text-sm text-[#44345D]">
                    <span className="font-semibold text-[#8064A2]">Explanation: </span>
                    {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
