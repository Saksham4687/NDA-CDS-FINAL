import React from "react";
import { requireStudent } from "@/lib/auth";
import { StudentShell } from "@/components/layout/StudentShell";

export const dynamic = "force-dynamic";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireStudent();
  return <StudentShell profile={profile}>{children}</StudentShell>;
}
