"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Edit3, Eye, EyeOff, Plus, Trash2, Upload } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatDate } from "@/lib/utils";
import type { Announcement } from "@/types/database";

export default function AdminNewsPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    image_url: "",
    is_important: false,
    is_published: true,
    published_at: new Date().toISOString().slice(0, 10),
    scheduled_for: "",
  });

  function loadAnnouncements() {
    setLoading(true);
    fetch("/api/admin/announcements")
      .then((r) => r.json())
      .then((d) => setItems(d.announcements ?? []))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadAnnouncements();
  }, []);

  function openNew() {
    setEditingId(null);
    setForm({
      title: "",
      description: "",
      image_url: "",
      is_important: false,
      is_published: true,
      published_at: new Date().toISOString().slice(0, 10),
      scheduled_for: "",
    });
    setModalOpen(true);
  }

  function openEdit(item: Announcement) {
    setEditingId(item.id);
    setForm({
      title: item.title,
      description: item.description,
      image_url: item.image_url || "",
      is_important: item.is_important,
      is_published: item.is_published,
      published_at: item.published_at ? item.published_at.slice(0, 10) : "",
      scheduled_for: item.scheduled_for ? item.scheduled_for.slice(0, 16) : "",
    });
    setModalOpen(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Image upload failed.");
      } else {
        setForm((prev) => ({ ...prev, image_url: json.url }));
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const payload = {
      ...(editingId ? { id: editingId } : {}),
      title: form.title,
      description: form.description,
      image_url: form.image_url || null,
      is_important: form.is_important,
      is_published: form.is_published,
      published_at: form.published_at
        ? new Date(form.published_at).toISOString()
        : new Date().toISOString(),
      scheduled_for: form.scheduled_for
        ? new Date(form.scheduled_for).toISOString()
        : null,
    };

    const res = await fetch("/api/admin/announcements", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error || "Failed to save announcement.");
      return;
    }
    setModalOpen(false);
    loadAnnouncements();
  }

  async function togglePublish(item: Announcement) {
    await fetch("/api/admin/announcements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, is_published: !item.is_published }),
    });
    loadAnnouncements();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this announcement?")) return;
    await fetch(`/api/admin/announcements?id=${id}`, { method: "DELETE" });
    loadAnnouncements();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#44345D]">News &amp; Updates Management</h1>
          <p className="mt-1 text-sm text-[#77717F]">
            Publish announcements directly to the public NDACDS portal homepage.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          Publish Update
        </Button>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl bg-white border border-[#E8E3EC]" />
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-[#77717F]">
            No announcements published yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <Card
              key={item.id}
              className={item.is_important ? "border-[#8064A2] bg-[#F4EFFA]/50" : "bg-white"}
            >
              {item.image_url && (
                <div className="overflow-hidden rounded-t-xl border-b border-[#E8E3EC]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="h-40 w-full object-cover"
                  />
                </div>
              )}
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.is_important && <Badge variant="purple">Important</Badge>}
                    <Badge variant={item.is_published ? "success" : "warning"}>
                      {item.is_published ? "Published" : "Draft"}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-xs text-[#77717F]">
                      <Calendar className="h-3.5 w-3.5 text-[#8064A2]" />
                      {formatDate(item.published_at)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => togglePublish(item)}
                    >
                      {item.is_published ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          Unpublish
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Publish
                        </>
                      )}
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => openEdit(item)}>
                      <Edit3 className="h-4 w-4 text-[#8064A2]" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDelete(item.id)}
                    >
                      <Trash2 className="h-4 w-4 text-[#77717F]" />
                    </Button>
                  </div>
                </div>
                <CardTitle className="mt-2">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-[#77717F] whitespace-pre-line">
                  {item.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Announcement" : "Create Announcement"}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-[#D9A441]/50 bg-[#D9A441]/10 px-3.5 py-2 text-sm text-[#44345D]">
              {errorMsg}
            </div>
          )}

          <div className="space-y-1">
            <Label>Title *</Label>
            <Input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="NDA II 2026 Mock Test Series Schedule"
            />
          </div>

          <div className="space-y-1">
            <Label>Description *</Label>
            <Textarea
              required
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Write full announcement details..."
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Publication Date</Label>
              <Input
                type="date"
                value={form.published_at}
                onChange={(e) => setForm({ ...form, published_at: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Schedule Publish (optional)</Label>
              <Input
                type="datetime-local"
                value={form.scheduled_for}
                onChange={(e) => setForm({ ...form, scheduled_for: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Optional Image (Upload or URL)</Label>
            <div className="flex gap-2">
              <Input
                type="url"
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                placeholder="https://..."
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E8E3EC] bg-[#F4EFFA] px-3 text-xs font-medium text-[#44345D] hover:bg-[#EDE4F7]">
                <Upload className="h-3.5 w-3.5 text-[#8064A2]" />
                {uploading ? "..." : "Upload"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageUpload}
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-[#44345D]">
              <input
                type="checkbox"
                checked={form.is_important}
                onChange={(e) => setForm({ ...form, is_important: e.target.checked })}
                className="accent-[#8064A2]"
              />
              Mark as Important
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-[#44345D]">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                className="accent-[#8064A2]"
              />
              Publish Immediately
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Announcement</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
