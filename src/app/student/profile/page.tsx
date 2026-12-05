"use client";

import React, { useEffect, useState } from "react";
import { Save, Upload, UserCircle2, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import type { Profile } from "@/types/database";

const DEPARTMENTS = ["NDA", "CDS", "AFCAT", "CAPF", "SSB", "ICG"] as const;

export default function StudentProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    mobile_number: "",
    college_department: "NDA",
    profile_photo_url: "",
  });

  useEffect(() => {
    fetch("/api/student/profile")
      .then((r) => r.json())
      .then((d) => {
        if (d.profile) {
          setProfile(d.profile);
          setForm({
            full_name: d.profile.full_name || "",
            mobile_number: d.profile.mobile_number || "",
            college_department: d.profile.college_department || "NDA",
            profile_photo_url: d.profile.profile_photo_url || "",
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload/avatar", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Could not upload profile photo.");
      } else if (json.url) {
        setForm((prev) => ({ ...prev, profile_photo_url: json.url }));
      }
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/student/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Failed to update profile.");
      } else {
        setProfile(json.profile);
        setMessage("Profile updated successfully.");
      }
    } catch {
      setErrorMsg("Network error updating profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-white border border-[#E8E3EC]" />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#44345D]">My Student Profile</h1>
        <p className="mt-1 text-sm text-[#77717F]">
          Keep your personal details, department track, and profile photo up to date.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center gap-4 border-b border-[#E8E3EC] bg-[#F4EFFA] rounded-t-xl">
          {form.profile_photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={form.profile_photo_url}
              alt={form.full_name}
              className="h-14 w-14 rounded-full object-cover border border-[#E8E3EC] bg-white"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white border border-[#E8E3EC]">
              <UserCircle2 className="h-8 w-8 text-[#8064A2]" />
            </div>
          )}
          <div>
            <CardTitle>{profile?.full_name}</CardTitle>
            <CardDescription>{profile?.email}</CardDescription>
          </div>
        </CardHeader>

        <CardContent className="pt-6">
          <form onSubmit={handleSave} className="space-y-4">
            {errorMsg && (
              <div className="rounded-lg border border-[#D9A441]/50 bg-[#D9A441]/10 px-4 py-2.5 text-sm text-[#44345D]">
                {errorMsg}
              </div>
            )}
            {message && (
              <div className="rounded-lg border border-[#6D9B79]/50 bg-[#6D9B79]/10 px-4 py-2.5 text-sm text-[#44345D]">
                {message}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="full_name">Full Name</Label>
                <Input
                  id="full_name"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email Address</Label>
                <Input id="email" disabled value={profile?.email || ""} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mobile_number">Mobile Number</Label>
                <Input
                  id="mobile_number"
                  value={form.mobile_number}
                  onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="college_department">Department</Label>
                <Select
                  id="college_department"
                  value={form.college_department}
                  onChange={(e) =>
                    setForm({ ...form, college_department: e.target.value })
                  }
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Profile Photo (optional)</Label>
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E8E3EC] bg-[#F7F6F8] p-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E8E3EC] bg-white px-3.5 py-2 text-xs font-medium text-[#44345D] hover:bg-[#EDE4F7]">
                    <Upload className="h-4 w-4 text-[#8064A2]" />
                    {uploadingPhoto ? "Uploading..." : "Upload New Photo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handlePhotoUpload}
                      disabled={uploadingPhoto}
                    />
                  </label>
                  {form.profile_photo_url && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, profile_photo_url: "" })}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[#77717F] hover:bg-white hover:text-[#44345D]"
                    >
                      <X className="h-3.5 w-3.5" />
                      Remove Photo
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={saving || uploadingPhoto}>
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
