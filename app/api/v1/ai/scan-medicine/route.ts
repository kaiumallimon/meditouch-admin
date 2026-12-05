import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { getDb } from "@/core/db/mongodb";
import { AppError, fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

const scanSchema = z.object({
  imageBase64: z.string().min(20),
  mimeType: z.string().default("image/jpeg"),
});

export const POST = withAudit(
  { category: "operations", action: "ai.scan_medicine", resourceType: "ai_scan" },
  async (req: NextRequest) => {
    try {
      await requireAnyRole(req.headers, [ROLES.USER, ROLES.DOCTOR, ROLES.ADMIN]);
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        throw new AppError(
          503,
          "AI scanner is not configured on the server yet (GEMINI_API_KEY missing).",
          "AI_NOT_CONFIGURED"
        );
      }

      const body = await req.json();
      const input = scanSchema.parse(body);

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
                    text: "Identify the medicine name, generic name, and brief usage from this packaging photo. Respond in JSON with keys: name, genericName, summary.",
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
        throw new AppError(502, "Failed to analyze medicine image.", "AI_UPSTREAM_ERROR");
      }

      const json = (await geminiRes.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const raw = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
      const parsed = JSON.parse(raw) as {
        name?: string;
        genericName?: string;
        summary?: string;
      };

      const db = await getDb();
      const searchTerm = (parsed.name || parsed.genericName || "").trim();
      const matches = searchTerm
        ? await db
            .collection("medicines")
            .find({
              $or: [
                { medicineName: { $regex: searchTerm, $options: "i" } },
                { genericName: { $regex: searchTerm, $options: "i" } },
              ],
            })
            .limit(5)
            .toArray()
        : [];

      return ok({
        identified: parsed,
        catalogMatches: matches.map((m) => ({
          id: m._id.toString(),
          name: m.medicineName ?? m.name ?? "",
          genericName: m.genericName ?? "",
          unitPrice: Number(m.unitPrice ?? m.price ?? 0),
          image: m.image ?? "",
        })),
      });
    } catch (error) {
      return fail(error);
    }
  }
);
