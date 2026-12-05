import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpenCheck,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Megaphone,
  Sparkles,
  Trophy,
} from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { NdacdsLogo } from "@/components/brand/NdacdsLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createAdminClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import type { Announcement } from "@/types/database";

export const dynamic = "force-dynamic";

const features = [
  {
    icon: BrainCircuit,
    title: "AI Generated MCQ Questions",
    description:
      "Topic-wise and difficulty-calibrated multiple-choice questions generated with structured academic validation.",
  },
  {
    icon: ClipboardCheck,
    title: "Online Mock Tests",
    description:
      "Distraction-free timed examination interface with question navigation palette, mark-for-review, and auto-submit.",
  },
  {
    icon: CheckCircle2,
    title: "Instant Results",
    description:
      "Automatic server-side evaluation with positive/negative marking rules and full answer explanations.",
  },
  {
    icon: BarChart3,
    title: "Performance Analytics",
    description:
      "Visual progress tracking across tests, accuracy trends, and correct vs incorrect breakdowns.",
  },
  {
    icon: Trophy,
    title: "Student Leaderboard",
    description:
      "Live overall, subject-wise, and weekly rankings with accuracy and completion-time tie-breakers.",
  },
  {
    icon: BookOpenCheck,
    title: "Previous Year Questions",
    description:
      "Direct one-click access to the official NDACDS archive of NDA, CDS, AFCAT, CAPF, SSB & ICG papers.",
  },
];

async function getHomeData(): Promise<Announcement[]> {
  try {
    const admin = createAdminClient();
    const nowIso = new Date().toISOString();
    const { data } = await admin
      .from("announcements")
      .select("*")
      .eq("is_published", true)
      .or(`scheduled_for.is.null,scheduled_for.lte.${nowIso}`)
      .order("is_important", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(4);

    return (data ?? []) as Announcement[];
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const announcements = await getHomeData();

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="px-3 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
          <div className="mx-auto max-w-7xl 2xl:max-w-[1400px] rounded-2xl border border-[#E8E3EC] bg-[#EDE4F7] p-5 sm:rounded-3xl sm:p-10 lg:p-14">
            <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-7">
                <Badge className="mb-4 max-w-full whitespace-normal bg-white text-[#44345D] py-1">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#8064A2]" />
                  <span>NDACDS Student Portal · Learn. Practice. Test. Improve.</span>
                </Badge>

                <h1 className="text-3xl font-bold tracking-tight text-[#44345D] sm:text-4xl lg:text-5xl">
                  Learn. Practice. Achieve.
                </h1>

                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#77717F] sm:text-base lg:text-lg">
                  Your digital examination and practice platform. Practice MCQs,
                  attempt tests, analyse your performance and improve your rank.
                </p>

                <div className="mt-6 flex flex-col gap-3 min-[400px]:flex-row min-[400px]:flex-wrap min-[400px]:items-center sm:mt-8 sm:gap-3.5">
                  <Button asChild size="lg" className="w-full min-[400px]:w-auto">
                    <Link href="/practice">
                      Start Practicing
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="lg"
                    className="w-full bg-white min-[400px]:w-auto"
                  >
                    <Link href="/login">Student Login</Link>
                  </Button>
                  <Button
                    asChild
                    variant="secondary"
                    size="lg"
                    className="w-full min-[400px]:w-auto"
                  >
                    <Link href="/register">Register</Link>
                  </Button>
                </div>

                <div className="mt-6 flex flex-wrap gap-2 text-xs font-medium text-[#44345D] sm:mt-8">
                  {["NDA", "CDS", "AFCAT", "CAPF", "SSB", "ICG"].map((track) => (
                    <span
                      key={track}
                      className="rounded-full border border-[#E8E3EC] bg-[#F4EFFA] px-3 py-1"
                    >
                      {track}
                    </span>
                  ))}
                </div>
              </div>

              {/* Clean minimal UI preview with official NDACDS Logo */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-[#E8E3EC] bg-white p-4 shadow-elevated sm:p-6">
                  <div className="mb-4 flex flex-col items-center justify-center rounded-xl border border-[#E8E3EC] bg-white px-3 py-3 sm:py-4">
                    <NdacdsLogo fullLockup />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E3EC] pb-3">
                    <div>
                      <p className="text-xs font-medium text-[#77717F]">
                        Examination Interface
                      </p>
                      <p className="text-sm font-semibold text-[#44345D]">
                        Structured MCQ Assessment
                      </p>
                    </div>
                    <span className="rounded-full bg-[#F4EFFA] px-3 py-1 text-xs font-semibold text-[#8064A2]">
                      Timed Mode
                    </span>
                  </div>

                  <div className="mt-4 space-y-3">
                    <div className="rounded-xl border border-[#E8E3EC] bg-[#F7F6F8] p-3.5">
                      <p className="text-xs font-medium text-[#8064A2]">
                        Sample Practice Flow
                      </p>
                      <p className="mt-1 text-sm font-medium text-[#44345D]">
                        Select Subject, Topic &amp; Difficulty to generate or attempt tests
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
                      <div className="rounded-xl border border-[#E8E3EC] bg-[#F4EFFA] p-3.5">
                        <Award className="h-5 w-5 text-[#8064A2]" />
                        <p className="mt-2 text-xs font-medium text-[#77717F]">
                          Instant Grading
                        </p>
                        <p className="text-sm font-semibold text-[#44345D]">
                          Detailed Solutions
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E8E3EC] bg-[#F7F6F8] p-3.5">
                        <Trophy className="h-5 w-5 text-[#8064A2]" />
                        <p className="mt-2 text-xs font-medium text-[#77717F]">
                          Live Ranking
                        </p>
                        <p className="text-sm font-semibold text-[#44345D]">
                          Peer Leaderboard
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Latest News and Updates Section */}
        <section id="updates" className="bg-[#F7F6F8] py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#8064A2]">
                  <Megaphone className="h-3.5 w-3.5" />
                  Announcements
                </div>
                <h2 className="mt-1 text-2xl font-bold text-[#44345D] sm:text-3xl">
                  Latest News and Updates
                </h2>
                <p className="mt-1 text-sm text-[#77717F]">
                  Official schedules, exam notices, and updates published by NDACDS.
                </p>
              </div>

              <Button asChild variant="outline" className="bg-white self-start">
                <Link href="/updates">
                  View All Updates
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>

            {announcements.length === 0 ? (
              <Card className="mt-8 bg-white">
                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EDE4F7]">
                    <Megaphone className="h-6 w-6 text-[#8064A2]" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#44345D]">
                    No updates published yet
                  </h3>
                  <p className="mt-1 max-w-md text-sm text-[#77717F]">
                    Announcements published by the NDACDS administrator will appear here
                    automatically.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="mt-8 grid gap-6 md:grid-cols-2">
                {announcements.map((item) => (
                  <Card
                    key={item.id}
                    className={
                      item.is_important
                        ? "border-[#8064A2] bg-[#F4EFFA]"
                        : "bg-white"
                    }
                  >
                    {item.image_url && (
                      <div className="overflow-hidden rounded-t-xl border-b border-[#E8E3EC] bg-[#F7F6F8]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.image_url}
                          alt={item.title}
                          className="h-48 w-full object-cover"
                        />
                      </div>
                    )}
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#77717F]">
                          <Calendar className="h-3.5 w-3.5 text-[#8064A2]" />
                          {formatDate(item.published_at)}
                        </span>
                        {item.is_important && (
                          <Badge variant="purple">Important</Badge>
                        )}
                      </div>
                      <CardTitle className="mt-2">{item.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-[#77717F] whitespace-pre-line">
                        {item.description}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Features Section */}
        <section className="bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#8064A2]">
                Platform Capabilities
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#44345D] sm:text-3xl">
                Built for Focused Exam Preparation
              </h2>
              <p className="mt-2 text-sm text-[#77717F]">
                Everything NDACDS aspirants need for disciplined MCQ practice, timed mock
                tests, and continuous rank improvement.
              </p>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feat) => {
                const Icon = feat.icon;
                return (
                  <Card
                    key={feat.title}
                    className="transition-colors hover:border-[#8064A2]/60"
                  >
                    <CardHeader>
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EDE4F7]">
                        <Icon className="h-5 w-5 text-[#8064A2]" />
                      </div>
                      <CardTitle className="mt-3 text-base">{feat.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-[#77717F]">
                        {feat.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* About & Developer Partner Section */}
        <section id="about" className="border-t border-[#E8E3EC] bg-[#F4EFFA] py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#8064A2]">
                  About NDACDS Portal
                </p>
                <h2 className="mt-1 text-2xl font-bold text-[#44345D] sm:text-3xl">
                  Learn Today. Lead Tomorrow.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#77717F] sm:text-base">
                  NDACDS empowers aspirants preparing for NDA, CDS, AFCAT, CAPF, SSB, and
                  ICG examinations. This dedicated assessment portal complements our main
                  institutional website with AI-assisted MCQ generation, structured mock
                  examinations, and data-driven analytics.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button asChild variant="secondary" className="bg-white">
                    <a
                      href="https://ndacds.com"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Visit ndacds.com
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </Button>
                  <Button asChild>
                    <Link href="/register">Create Student Account</Link>
                  </Button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <Card className="bg-white">
                  <CardHeader>
                    <Badge variant="soft" className="w-fit">
                      Technology Partner
                    </Badge>
                    <CardTitle className="mt-2">Rivexta Technologies</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm leading-relaxed text-[#77717F]">
                      Designed &amp; Developed by{" "}
                      <span className="font-semibold text-[#44345D]">
                        Rivexta Technologies
                      </span>
                      , engineered for high reliability, secure server-side evaluation,
                      and distraction-free student assessments.
                    </p>
                    <a
                      href="https://rivexta.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8064A2] hover:text-[#44345D]"
                    >
                      https://rivexta.com
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
