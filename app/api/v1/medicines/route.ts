import { NextRequest } from "next/server";
import { withAudit } from "@/core/audit/with-audit";
import { fail, ok } from "@/core/http/response";
import { MedicinesService } from "@/modules/medicines/medicines.service";

const service = new MedicinesService();

export const GET = withAudit(
  { category: "operations", action: "medicines.storefront.list", resourceType: "medicine" },
  async (req: NextRequest) => {
    try {
      const sp = req.nextUrl.searchParams;
      const result = await service.listPaginated({
        page: sp.get("page") ?? 1,
        limit: sp.get("limit") ?? 12,
        q: sp.get("q") ?? undefined,
        category: sp.get("category") ?? undefined,
        dosageForm: sp.get("dosageForm") ?? undefined,
        manufacturer: sp.get("manufacturer") ?? undefined,
        rx: sp.get("rx") ?? "all",
        stock: sp.get("stock") ?? "all",
        minPrice: sp.get("minPrice") || undefined,
        maxPrice: sp.get("maxPrice") || undefined,
        sort: sp.get("sort") ?? "featured",
      });
      return ok(result);
    } catch (error) {
      return fail(error);
    }
  }
);
