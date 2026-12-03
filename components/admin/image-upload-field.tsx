"use client";

import { useState } from "react";
import { RiUploadCloud2Line } from "@remixicon/react";
import { Avatar } from "@/components/base/avatar/avatar";
import { Label } from "@/components/base/input/label";
import { Spinner } from "@/components/base/spinner/spinner";
import { toast } from "@/components/base/toast/toast";

interface ImageUploadFieldProps {
  folder: "doctors" | "emergency-doctors" | "nurses" | "agents";
  value: string;
  onChange: (url: string) => void;
  label?: string;
}

export function ImageUploadField({
  folder,
  value,
  onChange,
  label = "Profile Photo (Cloudflare R2 CDN)",
}: ImageUploadFieldProps) {
  const [uploading, setUploading] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", folder);

      const res = await fetch("/api/v1/admin/upload", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { url: string };
        error?: { message: string };
      };

      if (!res.ok || !json.success || !json.data?.url) {
        throw new Error(json.error?.message || "Upload failed");
      }

      onChange(json.data.url);
      toast.success("Image uploaded to Cloudflare R2");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-4">
        <Avatar
          size="lg"
          src={value || undefined}
          initials="UP"
          className="size-16 text-title-2-semibold ring-1 ring-separator-border"
        />
        <div className="flex-1 space-y-1.5">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-separator-border bg-background-tertiary-default px-4 py-2 text-body-medium text-text-primary hover:bg-background-tertiary-hover transition-colors">
            {uploading ? (
              <Spinner size="sm" />
            ) : (
              <RiUploadCloud2Line className="size-4 text-foreground-icon-secondary" />
            )}
            <span>{uploading ? "Uploading to R2..." : "Choose image"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              disabled={uploading}
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
          {value && (
            <p className="text-caption-1-regular text-text-tertiary truncate max-w-md">
              CDN URL: {value}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
