import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getInventoryValuationReport } from "@/lib/accounting-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "reports" });
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const data = await getInventoryValuationReport();

    return NextResponse.json({
      status: "success",
      data,
    });
  } catch (error: unknown) {
    console.error("Inventory Valuation GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to load inventory valuation report") },
      { status: 500 }
    );
  }
}
