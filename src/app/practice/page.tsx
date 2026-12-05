import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BrainCircuit } from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import {
  PublicPracticeCatalog,
  type PublicSubjectItem,
  type PublicTestItem,
} from "@/components/practice/PublicPracticeCatalog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PublicPracticePage() {
  const profile = await getCurrentProfile();
  if (profile && profile.role === "student") {
    redirect("/student/practice");
  }

  let tests: PublicTestItem[] = [];
  let subjects: PublicSubjectItem[] = [];

  try {
    const admin = createAdminClient();
    const [{ data: testRows }, { data: subjectRows }] = await Promise.all([
      admin
        .from("tests")
        .select(
          "id, title, description, subject_id, mode, difficulty, duration_minutes, total_questions, total_marks, subjects ( name )"
        )
        .eq("is_published", true)
        .eq("is_ai_generated_practice", false)
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("subjects")
        .select("id, name")
        .eq("is_active", true)
        .order("name"),
    ]);
    tests = (testRows ?? []) as unknown as PublicTestItem[];
    subjects = (subjectRows ?? []) as unknown as PublicSubjectItem[];
  } catch {
    tests = [];
    subjects = [];
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F6F8]">
      <PublicNavbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#E8E3EC] bg-[#EDE4F7] p-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <Badge className="bg-white">
                <BrainCircuit className="h-3.5 w-3.5 text-[#8064A2]" />
                AI-Powered MCQ Practice &amp; Mock Tests
              </Badge>
              <h1 className="mt-3 text-3xl font-bold text-[#44345D]">
                Practice Tests &amp; Mock Examinations
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-[#77717F]">
                Log in to your NDACDS Student account to launch custom AI-generated
                practice sessions or attempt official published mock tests.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link
                  href={`/login?next=${encodeURIComponent("/student/practice?tab=official")}`}
                >
                  Student Login to Start
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="bg-white">
                <Link href="/register">Register</Link>
              </Button>
            </div>
          </div>
        </div>

        <h2 className="mt-10 text-xl font-bold text-[#44345D]">
          Published Mock &amp; Practice Tests
        </h2>

        <PublicPracticeCatalog tests={tests} subjects={subjects} />
      </main>

      <PublicFooter />
    </div>
  );
}
