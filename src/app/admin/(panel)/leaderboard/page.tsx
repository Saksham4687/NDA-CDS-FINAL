"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Settings, Trophy } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { formatDuration } from "@/lib/utils";
import type { LeaderboardRow } from "@/types/database";

export default function AdminLeaderboardPage() {
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [period, setPeriod] = useState<"all" | "weekly" | "monthly">("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/leaderboard?scope=overall&period=${period}`)
      .then((r) => r.json())
      .then((d) => setRows(d.leaderboard ?? []))
      .finally(() => setLoading(false));
  }, [period]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#44345D]">Leaderboard Overview</h1>
          <p className="mt-1 text-sm text-[#77717F]">
            Live server-verified student rankings across all examinations.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
          <Select
            className="w-full min-[420px]:w-36"
            value={period}
            onChange={(e) => setPeriod(e.target.value as "all" | "weekly" | "monthly")}
          >
            <option value="all">All Time</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </Select>
          <Button asChild variant="outline" className="w-full min-[420px]:w-auto">
            <Link href="/admin/settings">
              <Settings className="h-4 w-4 text-[#8064A2]" />
              Privacy Settings
            </Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#8064A2]" />
            Rankings ({rows.length})
          </CardTitle>
          <CardDescription>
            Tie-breaking order: Total Marks → Accuracy % → Lowest Completion Time
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-48 animate-pulse rounded-xl bg-[#F7F6F8]" />
          ) : rows.length === 0 ? (
            <div className="rounded-xl bg-[#F7F6F8] py-12 text-center text-sm text-[#77717F]">
              No ranked submissions available yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E8E3EC]">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E8E3EC] bg-[#F7F6F8] text-xs font-semibold uppercase text-[#77717F]">
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Roll / PRN</th>
                    <th className="px-4 py-3">Total Marks</th>
                    <th className="px-4 py-3">Accuracy</th>
                    <th className="px-4 py-3">Tests</th>
                    <th className="px-4 py-3">Total Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E3EC]">
                  {rows.map((row) => (
                    <tr
                      key={row.student_id}
                      className={row.rank <= 3 ? "bg-[#F4EFFA]" : "bg-white"}
                    >
                      <td className="px-4 py-3 font-bold text-[#44345D]">
                        {row.rank <= 3 ? (
                          <Badge variant="purple">#{row.rank}</Badge>
                        ) : (
                          `#${row.rank}`
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#44345D]">
                        {row.student_name}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#77717F]">
                        {row.roll_number || "—"}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#44345D]">
                        {row.total_marks}
                      </td>
                      <td className="px-4 py-3 text-[#44345D]">
                        {row.accuracy_percentage}%
                      </td>
                      <td className="px-4 py-3 text-[#77717F]">
                        {row.tests_attempted}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#77717F]">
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
