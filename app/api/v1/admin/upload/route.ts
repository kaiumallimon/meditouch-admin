import { NextRequest } from "next/server";
import { AppError, created, fail } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { uploadToR2 } from "@/core/storage/r2";

const ALLOWED_FOLDERS = new Set([
  "doctors",
  "emergency-doctors",
  "nurses",
  "agents",
  "users",
  "misc",
]);

export async function POST(req: NextRequest) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.MEDIA_UPLOAD);

    const formData = await req.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") || "misc");

    if (!(file instanceof File)) {
      throw new AppError(400, "No file provided", "MISSING_FILE");
    }

    const folder = ALLOWED_FOLDERS.has(folderRaw)
      ? (folderRaw as
          | "doctors"
          | "emergency-doctors"
          | "nurses"
          | "agents"
          | "users"
          | "misc")
      : "misc";

    const result = await uploadToR2(file, folder);
    return created(result);
  } catch (error) {
    return fail(error);
  }
}
