import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { AppError, created, fail } from "@/core/http/response";
import { uploadToR2 } from "@/core/storage/r2";

export const POST = withAudit(
  {
    category: "doctor",
    action: "doctor_applications.upload",
    resourceType: "media",
  },
  async (req: NextRequest) => {
    try {
      const formData = await req.formData();
      const file = formData.get("file");
      const kind = String(formData.get("kind") || "document");

      if (!(file instanceof File)) {
        throw new AppError(400, "No file provided", "MISSING_FILE");
      }

      const allowPdf = kind !== "avatar";
      const result = await uploadToR2(file, "doctor-applications", {
        allowPdf,
      });
      return created(result);
    } catch (error) {
      return fail(error);
    }
  }
);
