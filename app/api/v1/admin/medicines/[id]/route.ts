import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { requireAdminPermission } from "@/core/rbac/guard";
import { ADMIN_PERMISSIONS } from "@/core/rbac/permissions";
import { MedicinesService } from "@/modules/medicines/medicines.service";

const service = new MedicinesService();

export const GET = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "operations",
    action: "medicines.read",
    resourceType: "medicine",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      await requireAdminPermission(req.headers, ADMIN_PERMISSIONS.MEDICINES_READ);
      const { id } = await context.params;
      const detail = await service.getMedicineDetail(id);
      return ok(detail);
    } catch (error) {
      return fail(error);
    }
  }
);

export const PATCH = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "operations",
    action: "medicines.update",
    resourceType: "medicine",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (req, context) => {
    try {
      await requireAdminPermission(
        req.headers,
        ADMIN_PERMISSIONS.MEDICINES_WRITE
      );
      const { id } = await context.params;
      const body = await req.json();
      const updated = await service.updateInventoryAndPricing(id, body);
      return ok(updated);
    } catch (error) {
      return fail(error);
    }
  }
);
