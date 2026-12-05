"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, Save } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";

export default function AdminPyqSettingsPage() {
  const [url, setUrl] = useState("https://ndacds.com");
  const [title, setTitle] = useState("Previous Year Question Papers (PYQ)");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setUrl(d.settings.pyq_redirect_url || "https://ndacds.com");
          setTitle(d.settings.pyq_title || "");
          setDescription(d.settings.pyq_description || "");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pyq_redirect_url: url,
          pyq_title: title,
          pyq_description: description,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Failed to update PYQ settings.");
      } else {
        setMessage("PYQ redirect configuration updated.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#44345D]">PYQ Link Settings</h1>
        <p className="mt-1 text-sm text-[#77717F]">
          Clicking PYQ in the portal navigation redirects students in the same tab to
          the official institutional archive.
        </p>
      </div>

      <Card>
        <CardHeader className="border-b border-[#E8E3EC] bg-[#F4EFFA] rounded-t-xl">
          <CardTitle>External PYQ Destination</CardTitle>
          <CardDescription>Default institutional URL: https://ndacds.com</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          {loading ? (
            <div className="h-32 animate-pulse rounded-xl bg-[#F7F6F8]" />
          ) : (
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

              <div className="space-y-1.5">
                <Label>PYQ Redirect URL *</Label>
                <Input
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://ndacds.com"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Display Title</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Description</Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8064A2] hover:text-[#44345D]"
                >
                  Test URL
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <Button type="submit" disabled={saving}>
                  <Save className="h-4 w-4" />
                  {saving ? "Saving..." : "Save PYQ Settings"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
