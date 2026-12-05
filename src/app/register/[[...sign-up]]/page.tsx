"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Upload, UserCircle2, UserPlus, X } from "lucide-react";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";

const DEPARTMENTS = ["NDA", "CDS", "AFCAT", "CAPF", "SSB", "ICG"] as const;

export default function StudentRegisterPage() {
  const router = useRouter();
  const [registrationOpen, setRegistrationOpen] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    mobile_number: "",
    department: "NDA",
    profile_photo_url: "",
    password: "",
  });

  useEffect(() => {
    fetch("/api/public/settings")
      .then((r) => r.json())
      .then((d) => setRegistrationOpen(Boolean(d.allow_student_registration ?? true)))
      .catch(() => setRegistrationOpen(true));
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
    } catch {
      setErrorMsg("Network error while uploading photo.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Registration failed.");
        setLoading(false);
        return;
      }
      setSuccessMsg(
        "Registration successful! Redirecting you to Student Login..."
      );
      setTimeout(() => router.push("/login?registered=1"), 1000);
    } catch {
      setErrorMsg("Network error while registering.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <PublicNavbar />
      <main className="flex flex-1 items-center justify-center px-3 py-5 sm:px-4 sm:py-6">
        <Card className="w-full max-w-2xl border-[#E8E3EC] bg-[#F4EFFA] shadow-elevated">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Student Registration</CardTitle>
            <CardDescription>
              Register your NDACDS Student account first, then log in on Student Login.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {registrationOpen === false ? (
              <div className="rounded-xl border border-[#E8E3EC] bg-white p-6 text-center sm:p-8">
                <p className="text-base font-semibold text-[#44345D]">
                  Registration Currently Closed
                </p>
                <p className="mt-2 text-sm text-[#77717F]">
                  Self-registration is disabled by the NDACDS administrator.
                </p>
                <Button asChild className="mt-5">
                  <Link href="/login">Go to Student Login</Link>
                </Button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="space-y-4 rounded-xl border border-[#E8E3EC] bg-white p-4 sm:p-6"
              >
                {errorMsg && (
                  <div className="rounded-lg border border-[#D9A441]/50 bg-[#D9A441]/10 px-4 py-2.5 text-sm text-[#44345D]">
                    {errorMsg}
                  </div>
                )}
                {successMsg && (
                  <div className="rounded-lg border border-[#6D9B79]/50 bg-[#6D9B79]/10 px-4 py-2.5 text-sm text-[#44345D]">
                    {successMsg}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="full_name">Full Name *</Label>
                    <Input
                      id="full_name"
                      required
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      placeholder="Aarav Sharma"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="email">Email Address *</Label>
                    <Input
                      id="email"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="aarav@example.com"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="mobile_number">Mobile Number *</Label>
                    <Input
                      id="mobile_number"
                      required
                      value={form.mobile_number}
                      onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
                      placeholder="+91 9876543210"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="department">Department / Exam Stream *</Label>
                    <Select
                      id="department"
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="password">Password *</Label>
                    <Input
                      id="password"
                      type="password"
                      required
                      minLength={8}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="Strong password (min 8 chars)"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Profile Photo (Optional)</Label>
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#E8E3EC] bg-[#F7F6F8] p-2.5">
                      {form.profile_photo_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={form.profile_photo_url}
                          alt="Profile preview"
                          className="h-10 w-10 rounded-full border border-[#E8E3EC] bg-white object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E8E3EC] bg-white">
                          <UserCircle2 className="h-5 w-5 text-[#8064A2]" />
                        </div>
                      )}
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E8E3EC] bg-white px-3 py-1.5 text-xs font-medium text-[#44345D] hover:bg-[#EDE4F7]">
                        <Upload className="h-3.5 w-3.5 text-[#8064A2]" />
                        {uploadingPhoto ? "Uploading..." : "Upload Photo"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handlePhotoUpload}
                          disabled={uploadingPhoto}
                          className="hidden"
                        />
                      </label>
                      {form.profile_photo_url && (
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, profile_photo_url: "" })}
                          className="rounded p-1 text-[#77717F] hover:text-[#44345D]"
                          aria-label="Remove uploaded photo"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  disabled={loading || uploadingPhoto}
                >
                  <UserPlus className="h-4 w-4" />
                  {loading ? "Registering..." : "Create Student Account"}
                  <ArrowRight className="h-4 w-4" />
                </Button>

                <p className="pt-2 text-center text-sm text-[#77717F]">
                  Already registered?{" "}
                  <Link
                    href="/login"
                    className="font-semibold text-[#8064A2] hover:text-[#44345D]"
                  >
                    Sign in on Student Login
                  </Link>
                </p>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
