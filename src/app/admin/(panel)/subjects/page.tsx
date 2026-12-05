"use client";

import React, { useEffect, useState } from "react";
import { FolderPlus, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import type { Subject, Topic } from "@/types/database";

export default function AdminSubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [subForm, setSubForm] = useState({ name: "", code: "", description: "" });
  const [topicForm, setTopicForm] = useState({
    subject_id: "",
    unit: "Unit 1",
    name: "",
    description: "",
  });

  function loadData() {
    setLoading(true);
    fetch("/api/admin/subjects")
      .then((r) => r.json())
      .then((d) => {
        const subs = (d.subjects ?? []) as Subject[];
        setSubjects(subs);
        setTopics(d.topics ?? []);
        if (!topicForm.subject_id && subs.length > 0) {
          setTopicForm((prev) => ({ ...prev, subject_id: subs[0].id }));
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await fetch("/api/admin/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "subject", ...subForm }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error || "Failed to add subject.");
      return;
    }
    setSubForm({ name: "", code: "", description: "" });
    loadData();
  }

  async function handleCreateTopic(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await fetch("/api/admin/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "topic", ...topicForm }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error || "Failed to add topic.");
      return;
    }
    setTopicForm((prev) => ({ ...prev, name: "", description: "" }));
    loadData();
  }

  async function handleDelete(entity: "subject" | "topic", id: string) {
    if (!confirm(`Delete this ${entity}?`)) return;
    await fetch(`/api/admin/subjects?entity=${entity}&id=${id}`, {
      method: "DELETE",
    });
    loadData();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#44345D]">
          Manage Subjects, Units &amp; Topics
        </h1>
        <p className="mt-1 text-sm text-[#77717F]">
          Organize the NDACDS syllabus hierarchy for MCQ banks and mock tests.
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-[#D9A441]/50 bg-[#D9A441]/10 px-4 py-3 text-sm text-[#44345D]">
          {errorMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Create Subject */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#8064A2]" />
              Add Subject
            </CardTitle>
            <CardDescription>Create a new examination subject</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateSubject} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Subject Name *</Label>
                  <Input
                    required
                    value={subForm.name}
                    onChange={(e) => setSubForm({ ...subForm, name: e.target.value })}
                    placeholder="Mathematics"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Subject Code</Label>
                  <Input
                    value={subForm.code}
                    onChange={(e) => setSubForm({ ...subForm, code: e.target.value })}
                    placeholder="NDA-MATH"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Input
                  value={subForm.description}
                  onChange={(e) =>
                    setSubForm({ ...subForm, description: e.target.value })
                  }
                  placeholder="Optional syllabus overview"
                />
              </div>
              <Button type="submit">Add Subject</Button>
            </form>
          </CardContent>
        </Card>

        {/* Create Topic */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderPlus className="h-4 w-4 text-[#8064A2]" />
              Add Unit &amp; Topic
            </CardTitle>
            <CardDescription>Assign chapters/topics under a subject</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateTopic} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Subject *</Label>
                  <Select
                    required
                    value={topicForm.subject_id}
                    onChange={(e) =>
                      setTopicForm({ ...topicForm, subject_id: e.target.value })
                    }
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Unit / Chapter *</Label>
                  <Input
                    required
                    value={topicForm.unit}
                    onChange={(e) => setTopicForm({ ...topicForm, unit: e.target.value })}
                    placeholder="Algebra"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Topic Name *</Label>
                <Input
                  required
                  value={topicForm.name}
                  onChange={(e) => setTopicForm({ ...topicForm, name: e.target.value })}
                  placeholder="Matrices & Determinants"
                />
              </div>
              <Button type="submit" disabled={subjects.length === 0}>
                Add Topic
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Lists */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Subjects ({subjects.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-32 animate-pulse rounded-xl bg-[#F7F6F8]" />
            ) : subjects.length === 0 ? (
              <p className="text-sm text-[#77717F]">No subjects added yet.</p>
            ) : (
              <div className="space-y-2.5">
                {subjects.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl border border-[#E8E3EC] bg-[#F7F6F8] p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#44345D]">{s.name}</span>
                        {s.code && <Badge variant="soft">{s.code}</Badge>}
                      </div>
                      {s.description && (
                        <p className="mt-0.5 text-xs text-[#77717F]">{s.description}</p>
                      )}
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDelete("subject", s.id)}
                      aria-label="Delete subject"
                    >
                      <Trash2 className="h-4 w-4 text-[#77717F]" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Units &amp; Topics ({topics.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-32 animate-pulse rounded-xl bg-[#F7F6F8]" />
            ) : topics.length === 0 ? (
              <p className="text-sm text-[#77717F]">No topics added yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E8E3EC] text-xs text-[#77717F]">
                      <th className="py-2 pr-3">Subject</th>
                      <th className="py-2 pr-3">Unit</th>
                      <th className="py-2 pr-3">Topic</th>
                      <th className="py-2 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E3EC]">
                    {topics.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2.5 pr-3 text-xs font-medium text-[#8064A2]">
                          {t.subjects?.name || "—"}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-[#77717F]">{t.unit}</td>
                        <td className="py-2.5 pr-3 text-[#44345D]">{t.name}</td>
                        <td className="py-2.5 text-right">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDelete("topic", t.id)}
                          >
                            <Trash2 className="h-4 w-4 text-[#77717F]" />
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
    </div>
  );
}
