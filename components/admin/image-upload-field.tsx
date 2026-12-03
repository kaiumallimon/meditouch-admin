"use client";

import { useState } from "react";
import { Upload, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
        <Avatar className="h-16 w-16 border">
          <AvatarImage src={value || undefined} alt="Preview" />
          <AvatarFallback className="bg-secondary text-secondary-foreground">
            <Upload className="h-5 w-5" />
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <Input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              disabled={uploading}
              onChange={handleFileChange}
              className="cursor-pointer"
            />
            {uploading && (
              <Button type="button" variant="outline" size="icon" disabled>
                <Loader2 className="h-4 w-4 animate-spin" />
              </Button>
            )}
          </div>
          {value && (
            <p className="text-xs text-muted-foreground truncate max-w-md">
              CDN URL: {value}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
