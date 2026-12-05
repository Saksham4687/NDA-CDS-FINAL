"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Clock, FileCheck2, Lock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface PublicTestItem {
  id: string;
  title: string;
  description: string | null;
  subject_id: string | null;
  mode: string;
  difficulty: string;
  duration_minutes: number;
  total_questions: number;
  total_marks: number;
  subjects?: { name: string } | null;
}

export interface PublicSubjectItem {
  id: string;
  name: string;
}

export function PublicPracticeCatalog({
  tests,
  subjects,
}: {
  tests: PublicTestItem[];
  subjects: PublicSubjectItem[];
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const categories = useMemo(() => {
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

  if (tests.length === 0) {
    return (
      <Card className="mt-4 bg-white">
        <CardContent className="py-12 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-[#8064A2]" />
          <p className="mt-3 text-base font-semibold text-[#44345D]">
            No published tests yet
          </p>
          <p className="mt-1 text-sm text-[#77717F]">
            Once logged in, students can also generate custom AI practice sets by
            subject, topic, and difficulty.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mt-4 space-y-5">
      <div className="flex items-center gap-2 rounded-xl border border-[#E8E3EC] bg-white px-4 py-2.5 text-xs text-[#44345D]">
        <Lock className="h-3.5 w-3.5 shrink-0 text-[#8064A2]" />
        <span>
          <strong>Student login is required</strong> to attempt any mock test, record
          answers, and receive your scorecard &amp; leaderboard rank.
        </span>
      </div>

      {categories.length > 0 && (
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
          {categories.map((cat) => (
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
        <Card className="bg-white">
          <CardContent className="py-10 text-center text-sm text-[#77717F]">
            No published mock tests in this category yet. Log in to generate an AI
            practice set in this subject!
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filteredTests.map((test) => (
            <Card key={test.id} className="flex flex-col justify-between bg-white">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="soft">{test.subjects?.name || "General"}</Badge>
                  <Badge variant="neutral">{test.difficulty}</Badge>
                </div>
                <CardTitle className="mt-2">{test.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {test.description && (
                  <p className="text-sm text-[#77717F] line-clamp-2">
                    {test.description}
                  </p>
                )}
                <div className="flex items-center justify-between text-xs text-[#77717F]">
                  <span className="inline-flex items-center gap-1">
                    <FileCheck2 className="h-3.5 w-3.5 text-[#8064A2]" />
                    {test.total_questions} MCQs · {test.total_marks} Marks
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#8064A2]" />
                    {test.duration_minutes} mins
                  </span>
                </div>
                <Button asChild variant="outline" className="w-full">
                  <Link
                    href={`/login?next=${encodeURIComponent(
                      `/student/practice?tab=official&testId=${test.id}`
                    )}`}
                  >
                    <Lock className="h-3.5 w-3.5 text-[#8064A2]" />
                    Login to Attempt
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
