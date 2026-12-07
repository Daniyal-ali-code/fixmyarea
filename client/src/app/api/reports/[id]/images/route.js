import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { query, logDbError } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { parseIdParam } from "@/lib/http";
import { deleteFromBucket, uploadToBucket } from "@/lib/storage";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  ALLOWED_IMAGE_TYPES,
  extensionForImage,
} from "@/lib/upload";

export const runtime = "nodejs";

const MAX_FILES_PER_REQUEST = 3;
const MAX_REPORT_IMAGE_BYTES = Math.floor(1.25 * 1024 * 1024);
const MAX_REQUEST_BYTES = 4 * 1024 * 1024;

async function readFormDataWithinLimit(request) {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
    return { error: "Upload request is too large. Please attach fewer or smaller photos.", status: 413 };
  }

  try {
    const formData = await request.formData();
    const files = formData.getAll("images");
    const totalBytes = files.reduce(
      (total, entry) => total + (entry instanceof File ? entry.size : 0),
      0
    );
    if (totalBytes > MAX_REQUEST_BYTES - 128 * 1024) {
      return { error: "Photos are too large to upload together. Try fewer photos.", status: 413 };
    }
    return { formData };
  } catch {
    return { error: "The photo upload could not be read. Please choose the photos again.", status: 400 };
  }
}

export async function POST(request, { params }) {
  const savedPaths = [];
  const savedRows = [];

  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "No token provided" }, { status: 401 });
    }

    const limited = checkRateLimit(`report-image-upload:${user.id}`, {
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) {
      return NextResponse.json(
        { error: "Too many image uploads. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(limited.retryAfterSeconds) },
        }
      );
    }

    const { id } = await params;
    const reportId = parseIdParam(id);
    if (reportId === null) {
      return NextResponse.json({ error: "Invalid report id" }, { status: 400 });
    }

    const reportCheck = await query(
      "SELECT id, user_id FROM reports WHERE id = $1",
      [reportId]
    );

    if (reportCheck.rows.length === 0) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    if (reportCheck.rows[0].user_id !== user.id && user.role !== "admin") {
      return NextResponse.json(
        { error: "You can only add images to your own reports" },
        { status: 403 }
      );
    }

    const parsed = await readFormDataWithinLimit(request);
    if (parsed.error) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    }

    const entries = parsed.formData.getAll("images");
    if (entries.some((entry) => !(entry instanceof File))) {
      return NextResponse.json({ error: "Every images entry must be a file" }, { status: 400 });
    }
    const files = entries;

    if (files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    if (files.length > MAX_FILES_PER_REQUEST) {
      return NextResponse.json(
        { error: `Maximum ${MAX_FILES_PER_REQUEST} files per request` },
        { status: 400 }
      );
    }

    const existingImages = await query(
      "SELECT COUNT(*)::int AS count FROM report_images WHERE report_id = $1",
      [reportId]
    );
    if (existingImages.rows[0].count + files.length > MAX_FILES_PER_REQUEST) {
      return NextResponse.json(
        { error: `A report can have at most ${MAX_FILES_PER_REQUEST} photos` },
        { status: 400 }
      );
    }

    const buffers = [];
    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        return NextResponse.json(
          { error: `Invalid file type: ${file.type}. Use JPG, PNG, or WebP.` },
          { status: 400 }
        );
      }
      if (file.size <= 0 || file.size > MAX_REPORT_IMAGE_BYTES) {
        return NextResponse.json(
          { error: `Invalid file size: ${file.name}. Each image must be no larger than 1.25 MB after processing.` },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      if (buffer.length !== file.size) {
        return NextResponse.json({ error: "File size validation failed" }, { status: 400 });
      }
      const ext = extensionForImage(buffer, file.type);
      if (!ext) {
        return NextResponse.json(
          { error: `File contents do not match ${file.type}: ${file.name}` },
          { status: 400 }
        );
      }
      buffers.push({ buffer, ext, type: file.type });
    }

    const savedImages = [];
    for (const { buffer, ext, type } of buffers) {
      const storagePath = `reports/${reportId}-${randomUUID()}${ext}`;
      const url = await uploadToBucket(storagePath, buffer, type);
      savedPaths.push(storagePath);

      const { rows } = await query(
        `INSERT INTO report_images (report_id, url)
         VALUES ($1, $2)
         RETURNING id, url`,
        [reportId, url]
      );
      savedRows.push(rows[0].id);
      savedImages.push(rows[0]);
    }

    return NextResponse.json({ images: savedImages }, { status: 201 });
  } catch (err) {
    for (const storagePath of savedPaths) {
      await deleteFromBucket(storagePath);
    }
    if (savedRows.length > 0) {
      try {
        await query("DELETE FROM report_images WHERE id = ANY($1)", [savedRows]);
      } catch (dbErr) {
        logDbError(`uploadImages rollback rows=${savedRows.join(',')}`, dbErr);
      }
    }
    logDbError('uploadImages', err);
    const detail = String(err?.message || "Unknown storage error").slice(0, 240);
    return NextResponse.json(
      { error: "Failed to upload images", detail },
      { status: 500 }
    );
  }
}
