"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Award, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatDuration } from "@/lib/utils";
import type { TestAttempt } from "@/types/database";

export default function StudentResultsListPage() {
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/student/dashboard")
      .then((r) => r.json())
      .then((d) => setAttempts(d.recentAttempts ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#44345D]">My Examination Results</h1>
          <p className="mt-1 text-sm text-[#77717F]">
            Review scores, accuracy, and question-by-question explanations.
          </p>
        </div>
        <Button asChild>
          <Link href="/student/practice">Attempt New Test</Link>
        </Button>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-white border border-[#E8E3EC]" />
      ) : attempts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Award className="mx-auto h-10 w-10 text-[#8064A2]" />
            <p className="mt-3 font-semibold text-[#44345D]">No submitted tests yet</p>
            <p className="mt-1 text-sm text-[#77717F]">
              Complete a practice or mock test to view detailed performance analytics.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {attempts.map((att) => (
            <Card key={att.id} className="hover:border-[#8064A2] transition-colors">
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-[#44345D]">
                      {att.tests?.title || "Practice Assessment"}
                    </h2>
                    <Badge variant="soft" className="capitalize">
                      {att.mode}
                    </Badge>
                    {att.status === "auto_submitted" && (
                      <Badge variant="warning">Auto-submitted</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#77717F] inline-flex items-center gap-3">
                    <span>{formatDateTime(att.submitted_at)}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-[#8064A2]" />
                      {formatDuration(att.time_taken_seconds)}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-5">
                  <div className="text-left sm:text-right">
                    <p className="text-base font-bold text-[#44345D]">
                      {att.marks_obtained} / {att.max_marks} Marks
                    </p>
                    <p className="text-xs text-[#77717F]">
                      {att.correct_count} Correct · {att.incorrect_count} Incorrect ·{" "}
                      {att.accuracy_percentage}% Accuracy
                    </p>
                  </div>
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/student/results/${att.id}`}>
                      Detailed Review
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
