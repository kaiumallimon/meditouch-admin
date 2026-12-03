import { NextRequest } from "next/server";
import { created, fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { NursesService } from "@/modules/nurses/nurses.service";

const service = new NursesService();

export async function GET(req: NextRequest) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.NURSES_READ);
    const search = req.nextUrl.searchParams.get("q") || undefined;
    const items = await service.list(search);
    return ok(items);
  } catch (error) {
    return fail(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.NURSES_WRITE);
    const body = await req.json();
    const item = await service.create(body);
    return created(item);
  } catch (error) {
    return fail(error);
  }
}
