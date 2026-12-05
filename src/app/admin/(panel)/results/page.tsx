"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { formatDateTime, formatDuration } from "@/lib/utils";

interface AdminAttemptRow {
  id: string;
  marks_obtained: number;
  max_marks: number;
  accuracy_percentage: number;
  correct_count: number;
  incorrect_count: number;
  time_taken_seconds: number;
  submitted_at: string;
  mode: string;
  profiles: { full_name: string; email: string; prn_roll_number: string | null } | null;
  tests: { title: string } | null;
}

export default function AdminResultsPage() {
  const [attempts, setAttempts] = useState<AdminAttemptRow[]>([]);
  const [tests, setTests] = useState<Array<{ id: string; title: string }>>([]);
  const [selectedTest, setSelectedTest] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/results?testId=${selectedTest}`)
      .then((r) => r.json())
      .then((d) => {
        setAttempts(d.attempts ?? []);
        setTests(d.tests ?? []);
      })
      .finally(() => setLoading(false));
  }, [selectedTest]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#44345D]">Test Results &amp; Submissions</h1>
          <p className="mt-1 text-sm text-[#77717F]">
            Monitor student marks, accuracy, and completion times across tests.
          </p>
        </div>
        <Select
          className="w-full sm:w-64"
          value={selectedTest}
          onChange={(e) => setSelectedTest(e.target.value)}
        >
          <option value="all">All Tests &amp; Practice</option>
          {tests.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </Select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Submitted Attempts ({attempts.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-44 animate-pulse rounded-xl bg-[#F7F6F8]" />
          ) : attempts.length === 0 ? (
            <div className="rounded-xl bg-[#F7F6F8] py-12 text-center text-sm text-[#77717F]">
              No test submissions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E8E3EC]">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E8E3EC] bg-[#F7F6F8] text-xs font-semibold uppercase text-[#77717F]">
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Test</th>
                    <th className="px-4 py-3">Marks</th>
                    <th className="px-4 py-3">Accuracy</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E3EC]">
                  {attempts.map((a) => (
                    <tr key={a.id} className="hover:bg-[#F7F6F8]">
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#44345D]">
                          {a.profiles?.full_name || "Student"}
                        </p>
                        <p className="text-xs text-[#77717F]">
                          {a.profiles?.prn_roll_number || a.profiles?.email}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-[#44345D]">{a.tests?.title || "Practice"}</p>
                        <Badge variant="neutral" className="capitalize mt-0.5">
                          {a.mode}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#44345D]">
                        {a.marks_obtained} / {a.max_marks}
                      </td>
                      <td className="px-4 py-3 text-[#44345D]">
                        {a.accuracy_percentage}%
                      </td>
                      <td className="px-4 py-3 text-xs text-[#77717F]">
                        {formatDuration(a.time_taken_seconds)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#77717F]">
                        {formatDateTime(a.submitted_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/student/results/${a.id}`}>
                            Inspect
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
