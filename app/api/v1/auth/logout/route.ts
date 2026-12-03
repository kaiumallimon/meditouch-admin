import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/core/auth/auth";
import { fail } from "@/core/http/response";

export async function POST(req: NextRequest) {
  try {
    const authRes = await auth.api.signOut({
      headers: req.headers,
      asResponse: true,
    });

    const response = NextResponse.json({ success: true }, { status: 200 });
    const setCookie = authRes.headers.get("set-cookie");
    if (setCookie) {
      response.headers.set("set-cookie", setCookie);
    }
    return response;
  } catch (error) {
    return fail(error);
  }
}
