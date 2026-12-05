"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search, UserCheck, UserX } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";
import type { Profile } from "@/types/database";

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadStudents = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ status });
    if (search.trim()) params.set("search", search.trim());
    fetch(`/api/admin/students?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setStudents(d.students ?? []))
      .finally(() => setLoading(false));
  }, [search, status]);

  useEffect(() => {
    const timer = setTimeout(loadStudents, 250);
    return () => clearTimeout(timer);
  }, [loadStudents]);

  async function toggleStatus(student: Profile) {
    setUpdatingId(student.id);
    try {
      const res = await fetch("/api/admin/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: student.id, is_active: !student.is_active }),
      });
      if (res.ok) {
        const json = await res.json();
        setStudents((prev) =>
          prev.map((s) => (s.id === student.id ? json.student : s))
        );
      }
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#44345D]">Manage Students</h1>
        <p className="mt-1 text-sm text-[#77717F]">
          Search registered NDACDS students and manage account status.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Student Directory ({students.length})</CardTitle>
          <div className="grid w-full grid-cols-1 gap-2 min-[440px]:grid-cols-2 sm:flex sm:w-auto sm:flex-wrap">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#77717F]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, PRN..."
                className="pl-9"
              />
            </div>
            <Select
              className="w-full sm:w-36"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-40 animate-pulse rounded-xl bg-[#F7F6F8]" />
          ) : students.length === 0 ? (
            <div className="rounded-xl bg-[#F7F6F8] py-12 text-center text-sm text-[#77717F]">
              No matching students found.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E8E3EC]">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E8E3EC] bg-[#F7F6F8] text-xs font-semibold uppercase text-[#77717F]">
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">PRN / Roll</th>
                    <th className="px-4 py-3">Department &amp; Year</th>
                    <th className="px-4 py-3">Mobile</th>
                    <th className="px-4 py-3">Joined</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E3EC]">
                  {students.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F7F6F8]">
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#44345D]">{s.full_name}</p>
                        <p className="text-xs text-[#77717F]">{s.email}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#44345D]">
                        {s.prn_roll_number || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#77717F]">
                        <p>{s.college_department || "—"}</p>
                        <p>{s.academic_year || ""}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#77717F]">
                        {s.mobile_number || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#77717F]">
                        {formatDate(s.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={s.is_active ? "soft" : "warning"}>
                          {s.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant={s.is_active ? "outline" : "secondary"}
                          disabled={updatingId === s.id}
                          onClick={() => toggleStatus(s)}
                        >
                          {s.is_active ? (
                            <>
                              <UserX className="h-3.5 w-3.5" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              Activate
                            </>
                          )}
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
