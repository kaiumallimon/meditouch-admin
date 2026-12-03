export async function verifyEmailDeliverability(
  email: string
): Promise<{ valid: boolean; reason?: string }> {
  const apiKey = process.env.ZEROBOUNCE_API_KEY;
  if (!apiKey) {
    // Graceful skip when ZeroBounce is not configured
    return { valid: true };
  }

  try {
    const url = `https://api.zerobounce.net/v2/validate?api_key=${encodeURIComponent(
      apiKey
    )}&email=${encodeURIComponent(email)}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return { valid: true };
    const data = (await res.json()) as { status?: string; sub_status?: string };
    if (data.status === "invalid" || data.status === "spamtrap" || data.status === "abuse") {
      return { valid: false, reason: data.sub_status || "Email address is invalid" };
    }
    return { valid: true };
  } catch {
    return { valid: true };
  }
}
