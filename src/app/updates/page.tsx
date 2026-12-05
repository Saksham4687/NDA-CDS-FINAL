import React from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, Megaphone } from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createAdminClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import type { Announcement } from "@/types/database";

export const dynamic = "force-dynamic";

async function getAllAnnouncements(): Promise<Announcement[]> {
  try {
    const admin = createAdminClient();
    const nowIso = new Date().toISOString();
    const { data } = await admin
      .from("announcements")
      .select("*")
      .eq("is_published", true)
      .or(`scheduled_for.is.null,scheduled_for.lte.${nowIso}`)
      .order("is_important", { ascending: false })
      .order("published_at", { ascending: false });
    return (data ?? []) as Announcement[];
  } catch {
    return [];
  }
}

export default async function UpdatesPage() {
  const announcements = await getAllAnnouncements();

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F6F8]">
      <PublicNavbar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Button asChild variant="ghost" size="sm" className="mb-2 -ml-3">
              <Link href="/">
                <ArrowLeft className="h-4 w-4" />
                Back to Home
              </Link>
            </Button>
            <h1 className="text-3xl font-bold text-[#44345D]">
              All News &amp; Updates
            </h1>
            <p className="mt-1 text-sm text-[#77717F]">
              Latest notices, exam schedules, and circulars from NDACDS.
            </p>
          </div>
        </div>

        {announcements.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EDE4F7]">
                <Megaphone className="h-6 w-6 text-[#8064A2]" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-[#44345D]">
                No published announcements
              </h2>
              <p className="mt-1 text-sm text-[#77717F]">
                Check back later for updates from the NDACDS administration.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-5">
            {announcements.map((item) => (
              <Card
                key={item.id}
                className={
                  item.is_important ? "border-[#8064A2] bg-[#F4EFFA]" : "bg-white"
                }
              >
                {item.image_url && (
                  <div className="overflow-hidden rounded-t-xl border-b border-[#E8E3EC]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="max-h-72 w-full object-cover"
                    />
                  </div>
                )}
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#77717F]">
                      <Calendar className="h-3.5 w-3.5 text-[#8064A2]" />
                      {formatDate(item.published_at)}
                    </span>
                    {item.is_important && <Badge variant="purple">Important</Badge>}
                  </div>
                  <CardTitle className="mt-1 text-xl">{item.title}</CardTitle>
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
      </main>

      <PublicFooter />
    </div>
  );
}
