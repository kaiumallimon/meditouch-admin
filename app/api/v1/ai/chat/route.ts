import { NextRequest } from "next/server";
import { z } from "zod";
import { withAudit } from "@/core/audit/with-audit";
import { AppError, fail, ok } from "@/core/http/response";
import { requireAnyRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";

const chatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "model"]),
        text: z.string().max(2000),
      })
    )
    .max(12)
    .optional()
    .default([]),
});

export const POST = withAudit(
  { category: "operations", action: "ai.chat", resourceType: "ai_chat" },
  async (req: NextRequest) => {
    try {
      await requireAnyRole(req.headers, [ROLES.USER, ROLES.DOCTOR, ROLES.ADMIN]);
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        throw new AppError(
          503,
          "AI assistant is not configured on the server yet (GEMINI_API_KEY missing).",
          "AI_NOT_CONFIGURED"
        );
      }

      const body = await req.json();
      const input = chatSchema.parse(body);

      const contents = [
        ...input.history.map((h) => ({
          role: h.role,
          parts: [{ text: h.text }],
        })),
        {
          role: "user",
          parts: [{ text: input.message }],
        },
      ];

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text: "You are MediTouch AI, a helpful, concise medical information assistant. Provide clear general health guidance, possible causes, and advise consulting a licensed MediTouch doctor for diagnosis or emergencies. Never fabricate prescriptions.",
                },
              ],
            },
            contents,
          }),
        }
      );

      if (!geminiRes.ok) {
        const errText = await geminiRes.text();
        throw new AppError(502, `Gemini API error: ${errText}`, "AI_UPSTREAM_ERROR");
      }

      const json = (await geminiRes.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const reply =
        json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
        "I could not generate a response right now. Please try again.";

      return ok({ reply });
    } catch (error) {
      return fail(error);
    }
  }
);
