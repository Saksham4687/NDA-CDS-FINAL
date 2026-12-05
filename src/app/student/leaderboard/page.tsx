"use client";

import React, { useEffect, useState } from "react";
import { Award, Medal, Trophy } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { cn, formatDuration } from "@/lib/utils";
import type { LeaderboardRow } from "@/types/database";

export default function StudentLeaderboardPage() {
  const [scope, setScope] = useState<"overall" | "subject" | "test">("overall");
  const [period, setPeriod] = useState<"all" | "weekly" | "monthly">("all");
  const [subjectId, setSubjectId] = useState("");
  const [testId, setTestId] = useState("");
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [tests, setTests] = useState<Array<{ id: string; title: string }>>([]);
  const [showRoll, setShowRoll] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ scope, period });
    if (scope === "subject" && subjectId) params.set("subjectId", subjectId);
    if (scope === "test" && testId) params.set("testId", testId);

    fetch(`/api/leaderboard?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setRows(d.leaderboard ?? []);
        setSubjects(d.subjects ?? []);
        setTests(d.tests ?? []);
        setShowRoll(Boolean(d.privacy?.showRoll ?? true));
        if (!subjectId && d.subjects?.length) setSubjectId(d.subjects[0].id);
        if (!testId && d.tests?.length) setTestId(d.tests[0].id);
      })
      .finally(() => setLoading(false));
  }, [scope, period, subjectId, testId]);

  const topThree = rows.slice(0, 3);
  const currentStudent = rows.find((r) => r.is_current_student);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-[#44345D]">Student Leaderboard</h1>
          <p className="mt-1 text-sm text-[#77717F]">
            Ranked by higher marks, higher accuracy, and faster completion time.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap">
          <Select
            className="w-full sm:w-40"
            value={scope}
            onChange={(e) => setScope(e.target.value as "overall" | "subject" | "test")}
          >
            <option value="overall">Overall</option>
            <option value="subject">Subject-wise</option>
            <option value="test">Test-wise</option>
          </Select>

          {scope === "subject" && (
            <Select
              className="w-full sm:w-48"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}

          {scope === "test" && (
            <Select
              className="w-full sm:w-56"
              value={testId}
              onChange={(e) => setTestId(e.target.value)}
            >
              {tests.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </Select>
          )}

          <Select
            className="w-full sm:w-36"
            value={period}
            onChange={(e) => setPeriod(e.target.value as "all" | "weekly" | "monthly")}
          >
            <option value="all">All Time</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </Select>
        </div>
      </div>

      {/* Current Student Highlight Banner */}
      {currentStudent && (
        <Card className="border-[#8064A2]/60 bg-[#EDE4F7]">
          <CardContent className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#8064A2] text-base font-bold text-white shadow-sm">
                #{currentStudent.rank}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8064A2]">
                  Your Current Rank
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <p className="truncate text-lg font-bold text-[#44345D]">
                    {currentStudent.student_name}
                  </p>
                  {currentStudent.department && (
                    <Badge variant="soft">{currentStudent.department}</Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              <div className="rounded-xl border border-[#E8E3EC] bg-white/90 px-2 py-2 text-center shadow-sm sm:px-4 sm:py-2.5">
                <p className="text-[11px] font-medium text-[#77717F]">Marks</p>
                <p className="mt-0.5 text-sm font-bold text-[#44345D] sm:text-base">
                  {currentStudent.total_marks}
                </p>
              </div>
              <div className="rounded-xl border border-[#E8E3EC] bg-white/90 px-2 py-2 text-center shadow-sm sm:px-4 sm:py-2.5">
                <p className="text-[11px] font-medium text-[#77717F]">Accuracy</p>
                <p className="mt-0.5 text-sm font-bold text-[#44345D] sm:text-base">
                  {currentStudent.accuracy_percentage}%
                </p>
              </div>
              <div className="rounded-xl border border-[#E8E3EC] bg-white/90 px-2 py-2 text-center shadow-sm sm:px-4 sm:py-2.5">
                <p className="text-[11px] font-medium text-[#77717F]">Tests</p>
                <p className="mt-0.5 text-sm font-bold text-[#44345D] sm:text-base">
                  {currentStudent.tests_attempted}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Top 3 Highlight Cards */}
      {topThree.length > 0 && (
        <div
          className={cn(
            "grid gap-5",
            topThree.length === 1
              ? "grid-cols-1 max-w-md"
              : topThree.length === 2
              ? "grid-cols-1 md:grid-cols-2"
              : "grid-cols-1 md:grid-cols-3"
          )}
        >
          {topThree.map((entry) => (
            <Card
              key={entry.student_id}
              className={cn(
                "border-[#8064A2]/35 bg-[#F4EFFA]",
                entry.rank === 1 && "border-[#8064A2]/60"
              )}
            >
              <CardContent className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="purple">Rank #{entry.rank}</Badge>
                    {entry.department && (
                      <Badge variant="soft">{entry.department}</Badge>
                    )}
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8E3EC] bg-white text-[#8064A2]">
                    {entry.rank === 1 ? (
                      <Trophy className="h-4 w-4" />
                    ) : entry.rank === 2 ? (
                      <Medal className="h-4 w-4" />
                    ) : (
                      <Award className="h-4 w-4" />
                    )}
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-3">
                  {entry.avatar_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={entry.avatar_url}
                      alt={entry.student_name}
                      className="h-10 w-10 shrink-0 rounded-full border border-[#E8E3EC] object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E8E3EC] bg-white text-sm font-bold text-[#8064A2]">
                      {entry.student_name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-base font-bold text-[#44345D]">
                      {entry.student_name}
                    </p>
                    {showRoll && entry.roll_number && (
                      <p className="text-xs text-[#77717F]">Roll: {entry.roll_number}</p>
                    )}
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-[#E8E3EC] bg-white p-3 text-center text-xs">
                  <div>
                    <p className="text-[11px] text-[#77717F]">Marks</p>
                    <p className="mt-0.5 font-bold text-[#44345D]">{entry.total_marks}</p>
                  </div>
                  <div className="border-x border-[#E8E3EC]">
                    <p className="text-[11px] text-[#77717F]">Accuracy</p>
                    <p className="mt-0.5 font-bold text-[#44345D]">
                      {entry.accuracy_percentage}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#77717F]">Tests</p>
                    <p className="mt-0.5 font-bold text-[#44345D]">
                      {entry.tests_attempted}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Full Ranking Table */}
      <Card>
        <CardHeader>
          <CardTitle>Rankings</CardTitle>
          <CardDescription>Live rankings computed from verified submissions</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-48 animate-pulse rounded-xl bg-[#F7F6F8]" />
          ) : rows.length === 0 ? (
            <div className="rounded-xl bg-[#F7F6F8] py-12 text-center text-sm text-[#77717F]">
              No ranked submissions found for the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E8E3EC]">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E8E3EC] bg-[#F7F6F8] text-xs font-semibold uppercase text-[#77717F]">
                    <th className="px-4 py-3 rounded-tl-lg">Rank</th>
                    <th className="px-4 py-3">Student Name</th>
                    {showRoll && <th className="px-4 py-3">Roll Number</th>}
                    <th className="px-4 py-3">Total Marks</th>
                    <th className="px-4 py-3">Accuracy</th>
                    <th className="px-4 py-3">Tests</th>
                    <th className="px-4 py-3 rounded-tr-lg">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E3EC]">
                  {rows.map((row) => (
                    <tr
                      key={row.student_id}
                      className={cn(
                        "transition-colors",
                        row.is_current_student
                          ? "bg-[#EDE4F7] font-medium"
                          : row.rank <= 3
                          ? "bg-[#F4EFFA]/60"
                          : "bg-white hover:bg-[#F7F6F8]"
                      )}
                    >
                      <td className="px-4 py-3.5 font-bold text-[#44345D]">
                        #{row.rank}
                      </td>
                      <td className="px-4 py-3.5 text-[#44345D]">
                        {row.student_name}
                        {row.is_current_student && (
                          <Badge variant="purple" className="ml-2">
                            You
                          </Badge>
                        )}
                      </td>
                      {showRoll && (
                        <td className="px-4 py-3.5 text-[#77717F]">
                          {row.roll_number || "—"}
                        </td>
                      )}
                      <td className="px-4 py-3.5 font-semibold text-[#44345D]">
                        {row.total_marks}
                      </td>
                      <td className="px-4 py-3.5 text-[#44345D]">
                        {row.accuracy_percentage}%
                      </td>
                      <td className="px-4 py-3.5 text-[#77717F]">
                        {row.tests_attempted}
                      </td>
                      <td className="px-4 py-3.5 text-[#77717F]">
                        {formatDuration(row.total_time_seconds)}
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
