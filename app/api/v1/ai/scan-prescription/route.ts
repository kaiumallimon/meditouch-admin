import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { AppError, fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

const scanRxSchema = z.object({
  imageBase64: z.string().min(20),
  mimeType: z.string().default("image/jpeg"),
});

export const POST = withAudit(
  { category: "operations", action: "ai.scan_prescription", resourceType: "ai_scan" },
  async (req: NextRequest) => {
    try {
      await requireAnyRole(req.headers, [ROLES.USER, ROLES.DOCTOR, ROLES.ADMIN]);
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        throw new AppError(
          503,
          "AI prescription scanner is not configured on the server yet (GEMINI_API_KEY missing).",
          "AI_NOT_CONFIGURED"
        );
      }

      const body = await req.json();
      const input = scanRxSchema.parse(body);

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: "Extract the prescribed medicines from this prescription photo. Respond in JSON with key 'medicines' as an array of { name, dosage, duration }.",
                  },
                  {
                    inlineData: {
                      mimeType: input.mimeType,
                      data: input.imageBase64,
                    },
                  },
                ],
              },
            ],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );

      if (!geminiRes.ok) {
        throw new AppError(502, "Failed to read prescription image.", "AI_UPSTREAM_ERROR");
      }

      const json = (await geminiRes.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const raw = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
      const parsed = JSON.parse(raw) as {
        medicines?: Array<{ name?: string; dosage?: string; duration?: string }>;
      };

      return ok({
        medicines: Array.isArray(parsed.medicines) ? parsed.medicines : [],
      });
    } catch (error) {
      return fail(error);
    }
  }
);
