import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import crypto from "node:crypto";

function getR2Client(): S3Client {
  const endpoint = process.env.R2_S3_ENDPOINT;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error("Cloudflare R2 credentials are not configured in .env");
  }

  return new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

export interface UploadResult {
  key: string;
  url: string;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  ...ALLOWED_IMAGE_MIME_TYPES,
  "application/pdf",
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export type R2Folder =
  | "doctors"
  | "doctor-applications"
  | "emergency-doctors"
  | "nurses"
  | "agents"
  | "users"
  | "messages"
  | "misc";

export async function uploadToR2(
  file: File,
  folder: R2Folder,
  options?: { allowPdf?: boolean }
): Promise<UploadResult> {
  const allowed = options?.allowPdf
    ? ALLOWED_DOCUMENT_MIME_TYPES
    : ALLOWED_IMAGE_MIME_TYPES;

  if (!allowed.has(file.type)) {
    throw new Error(
      options?.allowPdf
        ? "Unsupported file type. Allowed: JPEG, PNG, WEBP, GIF, PDF."
        : "Unsupported image type. Allowed: JPEG, PNG, WEBP, GIF."
    );
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("Image exceeds 5MB maximum size.");
  }

  const bucket = process.env.R2_BUCKET_NAME;
  const publicBaseUrl = process.env.R2_PUBLIC_URL;
  if (!bucket || !publicBaseUrl) {
    throw new Error("R2_BUCKET_NAME or R2_PUBLIC_URL is not configured in .env");
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const key = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const client = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: file.type,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  const normalizedBase = publicBaseUrl.replace(/\/+$/, "");
  return {
    key,
    url: `${normalizedBase}/${key}`,
  };
}

export async function deleteFromR2(key: string): Promise<void> {
  const bucket = process.env.R2_BUCKET_NAME;
  if (!bucket || !key) return;

  const client = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );
}
