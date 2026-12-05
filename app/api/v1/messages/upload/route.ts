import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { AppError, created, fail } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { uploadToR2 } from "@/core/storage/r2";

export const POST = withAudit(
  {
    category: "operations",
    action: "messages.upload",
    resourceType: "media",
  },
  async (req: NextRequest) => {
    try {
      await requireAnyRole(req.headers, [ROLES.USER, ROLES.DOCTOR]);

      const formData = await req.formData();
      const file = formData.get("file");

      if (!(file instanceof File)) {
        throw new AppError(400, "No image file provided", "MISSING_FILE");
      }

      const result = await uploadToR2(file, "messages", { allowPdf: false });
      return created(result);
    } catch (error) {
      return fail(error);
    }
  }
);
