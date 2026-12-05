"use client";

import React, { useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, Save, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import type { AiProvider } from "@/types/database";

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [aiKeys, setAiKeys] = useState({
    groqConfigured: false,
    geminiConfigured: false,
  });

  const [form, setForm] = useState({
    allow_student_registration: true,
    show_roll_number_on_leaderboard: true,
    show_full_name_on_leaderboard: true,
    default_positive_marks: 4,
    default_negative_marks: 1,
    ai_provider: "groq" as AiProvider,
    maintenance_mode: false,
  });

  const [credForm, setCredForm] = useState({
    full_name: "",
    email: "",
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [savingCred, setSavingCred] = useState(false);
  const [credError, setCredError] = useState<string | null>(null);
  const [credSuccess, setCredSuccess] = useState<string | null>(null);
  const [showPasswords, setShowPasswords] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/settings").then((r) => r.json()),
      fetch("/api/admin/credentials").then((r) => r.json()),
    ])
      .then(([d, cred]) => {
        if (d.settings) {
          setForm({
            allow_student_registration: Boolean(d.settings.allow_student_registration),
            show_roll_number_on_leaderboard: Boolean(
              d.settings.show_roll_number_on_leaderboard
            ),
            show_full_name_on_leaderboard: Boolean(
              d.settings.show_full_name_on_leaderboard
            ),
            default_positive_marks: Number(d.settings.default_positive_marks ?? 4),
            default_negative_marks: Number(d.settings.default_negative_marks ?? 1),
            ai_provider: (d.settings.ai_provider as AiProvider) || "groq",
            maintenance_mode: Boolean(d.settings.maintenance_mode),
          });
        }
        if (d.aiKeys) setAiKeys(d.aiKeys);
        if (cred?.email) {
          setCredForm((prev) => ({
            ...prev,
            email: cred.email || "",
            full_name: cred.full_name || "",
          }));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleUpdateCredentials(e: React.FormEvent) {
    e.preventDefault();
    setSavingCred(true);
    setCredError(null);
    setCredSuccess(null);
    try {
      const res = await fetch("/api/admin/credentials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credForm),
      });
      const json = await res.json();
      if (!res.ok) {
        setCredError(json.error || "Could not update administrator credentials.");
        return;
      }
      setCredSuccess(
        json.message || "Administrator credentials updated. Use them on your next login."
      );
      setCredForm((prev) => ({
        ...prev,
        email: json.email || prev.email,
        full_name: json.full_name || prev.full_name,
        current_password: "",
        new_password: "",
        confirm_password: "",
      }));
    } catch {
      setCredError("Network error updating administrator credentials.");
    } finally {
      setSavingCred(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          default_positive_marks: Number(form.default_positive_marks),
          default_negative_marks: Number(form.default_negative_marks),
        }),
      });
      if (res.ok) {
        setMessage("Portal settings saved.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#44345D]">Portal &amp; Security Settings</h1>
        <p className="mt-1 text-sm text-[#77717F]">
          Configure registration access, leaderboard privacy, marking rules, and AI
          provider defaults.
        </p>
      </div>

      {/* Server Environment Key Status */}
      <Card className="bg-[#F4EFFA]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-5 w-5 text-[#8064A2]" />
            Server AI API Key Status
          </CardTitle>
          <CardDescription>
            API keys are stored securely in server-side environment variables and never
            exposed to browsers.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Badge variant={aiKeys.groqConfigured ? "success" : "warning"}>
            GROQ_API_KEY: {aiKeys.groqConfigured ? "Configured" : "Not Set"}
          </Badge>
          <Badge variant={aiKeys.geminiConfigured ? "success" : "warning"}>
            GEMINI_API_KEY: {aiKeys.geminiConfigured ? "Configured" : "Not Set"}
          </Badge>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>General Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-48 animate-pulse rounded-xl bg-[#F7F6F8]" />
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              {message && (
                <div className="rounded-lg border border-[#6D9B79]/50 bg-[#6D9B79]/10 px-4 py-2.5 text-sm text-[#44345D]">
                  {message}
                </div>
              )}

              <div className="space-y-3 rounded-xl border border-[#E8E3EC] bg-[#F7F6F8] p-4">
                <label className="flex items-center justify-between gap-4 text-sm text-[#44345D]">
                  <span>
                    <strong>Allow Public Student Registration</strong>
                    <span className="block text-xs text-[#77717F]">
                      Enable or disable self-signup on /register
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={form.allow_student_registration}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        allow_student_registration: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#8064A2]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 border-t border-[#E8E3EC] pt-3 text-sm text-[#44345D]">
                  <span>
                    <strong>Show Student Full Names on Leaderboard</strong>
                    <span className="block text-xs text-[#77717F]">
                      When disabled, other students appear anonymized
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={form.show_full_name_on_leaderboard}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        show_full_name_on_leaderboard: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#8064A2]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 border-t border-[#E8E3EC] pt-3 text-sm text-[#44345D]">
                  <span>
                    <strong>Show PRN / Roll Number on Leaderboard</strong>
                    <span className="block text-xs text-[#77717F]">
                      Privacy toggle for candidate roll numbers
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={form.show_roll_number_on_leaderboard}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        show_roll_number_on_leaderboard: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#8064A2]"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Default + Marks</Label>
                  <Input
                    type="number"
                    step="0.25"
                    min={0.25}
                    value={form.default_positive_marks}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        default_positive_marks: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Default - Marks</Label>
                  <Input
                    type="number"
                    step="0.25"
                    min={0}
                    value={form.default_negative_marks}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        default_negative_marks: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Active AI Provider</Label>
                  <Select
                    value={form.ai_provider}
                    onChange={(e) =>
                      setForm({ ...form, ai_provider: e.target.value as AiProvider })
                    }
                  >
                    <option value="groq">Groq API</option>
                    <option value="gemini">Google Gemini API</option>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={saving}>
                  <Save className="h-4 w-4" />
                  {saving ? "Saving..." : "Save Portal Settings"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Admin-Only Credential Change */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#8064A2]" />
              Administrator Credentials
            </CardTitle>
            <CardDescription>
              Only the authenticated administrator can change the Admin ID (email) and
              password. Current password verification is required.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowPasswords((prev) => !prev)}
          >
            {showPasswords ? (
              <>
                <EyeOff className="h-4 w-4" />
                Hide
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" />
                Show
              </>
            )}
          </Button>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdateCredentials} className="space-y-4">
            {credError && (
              <div className="rounded-lg border border-[#D9A441]/50 bg-[#D9A441]/10 px-4 py-2.5 text-sm text-[#44345D]">
                {credError}
              </div>
            )}
            {credSuccess && (
              <div className="rounded-lg border border-[#6D9B79]/50 bg-[#6D9B79]/10 px-4 py-2.5 text-sm text-[#44345D]">
                {credSuccess}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="admin_name">Administrator Name *</Label>
                <Input
                  id="admin_name"
                  required
                  value={credForm.full_name}
                  onChange={(e) =>
                    setCredForm({ ...credForm, full_name: e.target.value })
                  }
                  placeholder="NDACDS Administrator"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin_email">Admin Login Email (ID) *</Label>
                <Input
                  id="admin_email"
                  type="email"
                  required
                  value={credForm.email}
                  onChange={(e) => setCredForm({ ...credForm, email: e.target.value })}
                  placeholder="admin@ndacds.com"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="current_password">Current Password *</Label>
                <Input
                  id="current_password"
                  type={showPasswords ? "text" : "password"}
                  required
                  value={credForm.current_password}
                  onChange={(e) =>
                    setCredForm({ ...credForm, current_password: e.target.value })
                  }
                  placeholder="Enter current password"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new_password">New Password (optional)</Label>
                <Input
                  id="new_password"
                  type={showPasswords ? "text" : "password"}
                  minLength={8}
                  value={credForm.new_password}
                  onChange={(e) =>
                    setCredForm({ ...credForm, new_password: e.target.value })
                  }
                  placeholder="Min 8 characters"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm_password">Confirm New Password</Label>
                <Input
                  id="confirm_password"
                  type={showPasswords ? "text" : "password"}
                  minLength={8}
                  value={credForm.confirm_password}
                  onChange={(e) =>
                    setCredForm({ ...credForm, confirm_password: e.target.value })
                  }
                  placeholder="Repeat new password"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-[#77717F]">
                Leave New Password blank to keep your existing password.
              </p>
              <Button type="submit" disabled={savingCred}>
                <KeyRound className="h-4 w-4" />
                {savingCred ? "Updating..." : "Update Admin Credentials"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
