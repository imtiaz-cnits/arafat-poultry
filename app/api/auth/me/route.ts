import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/error-utils";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    return NextResponse.json({
      status: "success",
      data: authResult.user,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to fetch user") },
      { status: 500 }
    );
  }
}
