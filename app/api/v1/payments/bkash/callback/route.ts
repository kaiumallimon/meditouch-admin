import { NextResponse } from "next/server";

export async function GET() {
  return new NextResponse(
    "<html><body style='font-family:sans-serif;text-align:center;padding:40px'>Completing MediTouch payment...</body></html>",
    {
      status: 200,
      headers: { "Content-Type": "text/html" },
    }
  );
}
