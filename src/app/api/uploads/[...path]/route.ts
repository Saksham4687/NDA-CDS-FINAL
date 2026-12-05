import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const segments = (await params).path ?? [];
  if (segments.length === 0) {
    return NextResponse.json({ error: "File not specified." }, { status: 400 });
  }

  // Prevent path traversal
  if (segments.some((s) => !s || s === "." || s === ".." || s.includes("\\"))) {
    return NextResponse.json({ error: "Invalid file path." }, { status: 400 });
  }

  const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
  const targetPath = path.resolve(uploadsRoot, ...segments);

  if (!targetPath.startsWith(uploadsRoot + path.sep)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  if (!fs.existsSync(targetPath) || !fs.statSync(targetPath).isFile()) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const ext = path.extname(targetPath).toLowerCase();
  const contentType = MIME_BY_EXT[ext] || "application/octet-stream";
  const fileBuffer = fs.readFileSync(targetPath);

  return new NextResponse(fileBuffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400",
    },
  });
}
