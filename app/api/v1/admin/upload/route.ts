import { NextRequest } from "next/server";
import { AppError, created, fail } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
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
    await requireRole(req.headers, ROLES.ADMIN);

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
