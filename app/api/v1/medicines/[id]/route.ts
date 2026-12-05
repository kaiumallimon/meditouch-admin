import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { MedicinesService } from "@/modules/medicines/medicines.service";

const service = new MedicinesService();

export const GET = withAudit<{ params: Promise<{ id: string }> }>(
  {
    category: "operations",
    action: "medicines.storefront.read",
    resourceType: "medicine",
    getTargetId: async (_req, ctx) => (await ctx.params).id,
  },
  async (_req, context) => {
    try {
      const { id } = await context.params;
      const detail = await service.getMedicineDetail(id);
      return ok(detail);
    } catch (error) {
      return fail(error);
    }
  }
);
