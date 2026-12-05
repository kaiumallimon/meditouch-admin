import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireRole } from "@/core/rbac/guard";
import { ROLES } from "@/core/rbac/roles";
import { AppointmentsService } from "@/modules/appointments/appointments.service";

const service = new AppointmentsService();

export const GET = withAudit(
  { category: "doctor", action: "user.doctors.list", resourceType: "doctor" },
  async (req: NextRequest) => {
    try {
      await requireRole(req.headers, ROLES.USER);
      const sp = req.nextUrl.searchParams;
      const page = Number(sp.get("page") || "1");
      const limit = Number(sp.get("limit") || "20");
      const result = await service.listPublicDoctors({
        search: sp.get("q") || undefined,
        specialization: sp.get("specialization") || undefined,
        sort: sp.get("sort") || undefined,
        page: Number.isFinite(page) ? page : 1,
        limit: Number.isFinite(limit) ? limit : 20,
      });
      return ok(result);
    } catch (error) {
      return fail(error);
    }
  }
);
