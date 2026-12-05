"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  BrainCircuit,
  ClipboardCheck,
  FileQuestion,
  UserCheck,
  Users,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";

interface OverviewData {
  stats: {
    totalStudents: number;
    activeStudents: number;
    totalTests: number;
    totalQuestions: number;
    pendingQuestions: number;
    totalAttempts: number;
    averageStudentMarks: number;
  };
  recentRegistrations: Array<{
    id: string;
    full_name: string;
    email: string;
    prn_roll_number: string | null;
    college_department: string | null;
    is_active: boolean;
    created_at: string;
  }>;
  recentAttempts: Array<{
    id: string;
    marks_obtained: number;
    max_marks: number;
    accuracy_percentage: number;
    submitted_at: string;
    profiles: { full_name: string; prn_roll_number: string | null } | null;
    tests: { title: string } | null;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/overview")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-24 animate-pulse rounded-2xl bg-[#EDE4F7]/60" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-28 animate-pulse rounded-xl bg-white border border-[#E8E3EC]" />
          ))}
        </div>
      </div>
    );
  }

  const { stats, recentRegistrations, recentAttempts } = data;

  const cards = [
    { label: "Total Registered Students", value: stats.totalStudents, icon: Users, soft: true },
    { label: "Active Students", value: stats.activeStudents, icon: UserCheck, soft: false },
    { label: "Total Published / Draft Tests", value: stats.totalTests, icon: ClipboardCheck, soft: true },
    {
      label: "Total Questions",
      value: `${stats.totalQuestions} (${stats.pendingQuestions} pending)`,
      icon: FileQuestion,
      soft: false,
    },
    { label: "Total Test Attempts", value: stats.totalAttempts, icon: Activity, soft: true },
    { label: "Average Student Marks", value: stats.averageStudentMarks, icon: BarChart3, soft: false },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E8E3EC] bg-[#EDE4F7] p-6">
        <div>
          <h1 className="text-2xl font-bold text-[#44345D]">Admin Control Panel</h1>
          <p className="mt-1 text-sm text-[#77717F]">
            Manage NDACDS students, AI question bank, examinations, and announcements.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button asChild variant="outline" className="bg-white">
            <Link href="/admin/ai-generator">
              <BrainCircuit className="h-4 w-4 text-[#8064A2]" />
              AI Question Generator
            </Link>
          </Button>
          <Button asChild>
            <Link href="/admin/tests">Create Examination</Link>
          </Button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className={c.soft ? "bg-[#F4EFFA]" : "bg-white"}>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-[#77717F]">{c.label}</p>
                  <p className="mt-1.5 text-2xl font-bold text-[#44345D]">{c.value}</p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E8E3EC] bg-white">
                  <Icon className="h-5 w-5 text-[#8064A2]" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Registrations</CardTitle>
              <CardDescription>Newest student accounts</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/students">Manage All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentRegistrations.length === 0 ? (
              <p className="rounded-xl bg-[#F7F6F8] p-6 text-center text-sm text-[#77717F]">
                No students registered yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E8E3EC] text-xs text-[#77717F]">
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">PRN / Roll</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E3EC]">
                    {recentRegistrations.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-medium text-[#44345D]">{s.full_name}</p>
                          <p className="text-xs text-[#77717F]">{s.email}</p>
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-[#77717F]">
                          {s.prn_roll_number || "—"}
                        </td>
                        <td className="py-2.5">
                          <Badge variant={s.is_active ? "soft" : "warning"}>
                            {s.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Test Submissions</CardTitle>
              <CardDescription>Latest evaluated attempts</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/results">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentAttempts.length === 0 ? (
              <p className="rounded-xl bg-[#F7F6F8] p-6 text-center text-sm text-[#77717F]">
                No test attempts submitted yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E8E3EC] text-xs text-[#77717F]">
                      <th className="py-2 pr-3">Student</th>
                      <th className="py-2 pr-3">Test</th>
                      <th className="py-2">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E3EC]">
                    {recentAttempts.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-medium text-[#44345D]">
                            {a.profiles?.full_name || "Student"}
                          </p>
                          <p className="text-xs text-[#77717F]">
                            {formatDateTime(a.submitted_at)}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-[#77717F]">
                          {a.tests?.title || "Practice"}
                        </td>
                        <td className="py-2.5 font-semibold text-[#44345D]">
                          {a.marks_obtained}/{a.max_marks}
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
    </div>
  );
}
