"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  Target,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatDuration } from "@/lib/utils";
import type { Profile, TestAttempt } from "@/types/database";

interface DashboardPayload {
  profile: Profile;
  stats: {
    totalTestsAttempted: number;
    totalQuestionsAttempted: number;
    totalCorrect: number;
    totalIncorrect: number;
    overallAccuracy: number;
    averageMarks: number;
    bestScore: number;
    currentRank: number | null;
  };
  chartSeries: Array<{
    name: string;
    marks: number;
    maxMarks: number;
    accuracy: number;
    correct: number;
    incorrect: number;
  }>;
  recentAttempts: TestAttempt[];
}

export default function StudentDashboardPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/student/dashboard")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load dashboard");
        setData(json);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Error loading data"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-28 animate-pulse rounded-2xl bg-[#EDE4F7]/60" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="h-28 animate-pulse rounded-xl bg-white border border-[#E8E3EC]" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-[#77717F]">
          {error || "Unable to load dashboard."}
        </CardContent>
      </Card>
    );
  }

  const { profile, stats, chartSeries, recentAttempts } = data;

  const statCards = [
    {
      label: "Total Tests Attempted",
      value: stats.totalTestsAttempted,
      icon: ClipboardList,
      soft: true,
    },
    {
      label: "Questions Attempted",
      value: stats.totalQuestionsAttempted,
      icon: HelpCircle,
      soft: false,
    },
    {
      label: "Total Correct Answers",
      value: stats.totalCorrect,
      icon: CheckCircle2,
      soft: true,
    },
    {
      label: "Total Incorrect Answers",
      value: stats.totalIncorrect,
      icon: XCircle,
      soft: false,
    },
    {
      label: "Overall Accuracy",
      value: `${stats.overallAccuracy}%`,
      icon: Target,
      soft: true,
    },
    {
      label: "Average Marks",
      value: stats.averageMarks,
      icon: BarChart3,
      soft: false,
    },
    {
      label: "Best Score",
      value: stats.bestScore,
      icon: Award,
      soft: true,
    },
    {
      label: "Leaderboard Rank",
      value: stats.currentRank ? `#${stats.currentRank}` : "—",
      icon: Trophy,
      soft: false,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-2xl border border-[#E8E3EC] bg-[#EDE4F7] p-5 sm:p-7 lg:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5 min-w-0 sm:gap-4">
            {profile.profile_photo_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={profile.profile_photo_url}
                alt={profile.full_name}
                className="h-12 w-12 shrink-0 rounded-full border-2 border-white bg-white object-cover shadow-sm sm:h-14 sm:w-14"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-white bg-white text-base font-bold text-[#8064A2] shadow-sm sm:h-14 sm:w-14 sm:text-lg">
                {profile.full_name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#8064A2]">
                Student Dashboard
              </p>
              <h1 className="mt-0.5 truncate text-xl font-bold text-[#44345D] sm:text-2xl lg:text-3xl">
                Welcome back, {profile.full_name}
              </h1>
              <p className="mt-0.5 text-xs text-[#77717F] sm:text-sm">
                {profile.college_department || "NDACDS Aspirant"}
              </p>
            </div>
          </div>
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/student/practice">
              <BookOpenCheck className="h-4 w-4" />
              Start Practice / Mock Test
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      {/* 8 Stat Cards */}
      <div className="grid grid-cols-1 gap-3.5 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card
              key={item.label}
              className={item.soft ? "bg-[#F4EFFA]" : "bg-white"}
            >
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-[#77717F]">{item.label}</p>
                  <p className="mt-1.5 text-2xl font-bold text-[#44345D]">
                    {item.value}
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#E8E3EC]">
                  <Icon className="h-5 w-5 text-[#8064A2]" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Performance Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Test-Wise Marks</CardTitle>
            <CardDescription>Marks obtained across your recent attempts</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {chartSeries.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-xl bg-[#F7F6F8] text-sm text-[#77717F]">
                Attempt a test to view test-wise marks.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E3EC" />
                  <XAxis dataKey="name" tick={{ fill: "#77717F", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#77717F", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E8E3EC",
                      borderRadius: "8px",
                    }}
                  />
                  <Legend />
                  <Bar dataKey="marks" name="Marks Obtained" fill="#8064A2" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="maxMarks" name="Max Marks" fill="#EDE4F7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Accuracy Percentage Trend</CardTitle>
            <CardDescription>Accuracy progression over recent tests</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {chartSeries.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-xl bg-[#F7F6F8] text-sm text-[#77717F]">
                Attempt a test to track your accuracy trend.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E3EC" />
                  <XAxis dataKey="name" tick={{ fill: "#77717F", fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#77717F", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E8E3EC",
                      borderRadius: "8px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="accuracy"
                    name="Accuracy %"
                    stroke="#8064A2"
                    fill="#EDE4F7"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Correct vs Incorrect + Recent History */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Correct vs Incorrect Answers</CardTitle>
            <CardDescription>Question-level accuracy split per test</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {chartSeries.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-xl bg-[#F7F6F8] text-sm text-[#77717F]">
                No answer breakdown available yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8E3EC" />
                  <XAxis dataKey="name" tick={{ fill: "#77717F", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#77717F", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E8E3EC",
                      borderRadius: "8px",
                    }}
                  />
                  <Legend />
                  <Bar dataKey="correct" name="Correct" fill="#8064A2" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="incorrect" name="Incorrect" fill="#D9A441" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Examination History &amp; Activity</CardTitle>
              <CardDescription>Your latest submitted practice and mock tests</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/student/results">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentAttempts.length === 0 ? (
              <div className="rounded-xl bg-[#F7F6F8] p-8 text-center text-sm text-[#77717F]">
                You haven&apos;t submitted any tests yet. Click &ldquo;Start Practice / Mock
                Test&rdquo; above to begin!
              </div>
            ) : (
              <div className="space-y-3">
                {recentAttempts.map((att) => (
                  <Link
                    key={att.id}
                    href={`/student/results/${att.id}`}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-[#E8E3EC] bg-[#F7F6F8] p-4 transition-colors hover:border-[#8064A2] hover:bg-[#F4EFFA] sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#44345D]">
                          {att.tests?.title || "Practice Assessment"}
                        </span>
                        <Badge variant="soft" className="capitalize">
                          {att.mode}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-[#77717F]">
                        {formatDateTime(att.submitted_at)} · Time:{" "}
                        {formatDuration(att.time_taken_seconds)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="text-left sm:text-right">
                        <p className="text-sm font-bold text-[#44345D]">
                          {att.marks_obtained}/{att.max_marks}
                        </p>
                        <p className="text-xs text-[#77717F]">
                          {att.accuracy_percentage}% accuracy
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#8064A2]" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
