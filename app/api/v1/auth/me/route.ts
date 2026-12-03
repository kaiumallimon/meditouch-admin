import { NextRequest } from "next/server";
import { fail, ok } from "@/core/http/response";
import { requirePanelAccess } from "@/core/rbac/guard";
import { isValidPanel, PANELS } from "@/core/rbac/roles";

export async function GET(req: NextRequest) {
  try {
    const panelParam =
      req.nextUrl.searchParams.get("panel") ||
      req.headers.get("x-meditouch-panel") ||
      PANELS.WEB_ADMIN;

    const panel = isValidPanel(panelParam) ? panelParam : PANELS.WEB_ADMIN;
    const session = await requirePanelAccess(req.headers, panel);

    return ok({ user: session, panel });
  } catch (error) {
    return fail(error);
  }
}
