import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getErrorMessage } from "@/lib/error-utils";
import { requireAuth } from "@/lib/auth";
import { parseFiniteNonNegative, round2 } from "@/lib/financial-service";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

// GET: All Customers (Newest first, Rule 4.1)
export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");

    let page = 1;
    let limit: number | undefined;
    if (pageParam !== null && pageParam !== "") {
      const parsedPage = Number(pageParam);
      if (!Number.isInteger(parsedPage) || parsedPage <= 0) {
        return NextResponse.json(
          { status: "fail", message: "Invalid page parameter" },
          { status: 400 }
        );
      }
      page = parsedPage;
    }
    if (limitParam !== null && limitParam !== "" && limitParam !== "all") {
      const parsedLimit = Number(limitParam);
      if (!Number.isInteger(parsedLimit) || parsedLimit <= 0) {
        return NextResponse.json(
          { status: "fail", message: "Invalid limit parameter" },
          { status: 400 }
        );
      }
      limit = Math.min(parsedLimit, 500);
    }

    const where: Prisma.customersWhereInput = {};
    if (search) {
      where.OR = [
        { customer_name: { contains: search } },
        { mobile: { contains: search } },
        { customer_id: { contains: search } },
      ];
    }

    const skip = limit ? (page - 1) * limit : undefined;
    const [customers, total] = await Promise.all([
      prisma.customers.findMany({
        where,
        orderBy: { id: "desc" },
        ...(limit ? { skip, take: limit } : {}),
      }),
      limit ? prisma.customers.count({ where }) : Promise.resolve(0),
    ]);

    const formatted = customers.map((c) => ({
      ...c,
      id: Number(c.id),
      user_id: Number(c.user_id),
      previous_due_amount: parseFloat(c.previous_due_amount || "0"),
    }));

    return NextResponse.json({
      status: "success",
      data: formatted,
      ...(limit
        ? {
            pagination: {
              page,
              limit,
              total,
              totalPages: Math.max(1, Math.ceil(total / limit)),
            },
          }
        : {}),
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to load customers") },
      { status: 500 }
    );
  }
}

// POST: Create Customer (Auto generate CUST-XXXX)
export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "customers" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);

    const body = await req.json();
    const { customer_name, mobile, address_details, email, nid, previous_due_amount } = body;

    if (typeof customer_name !== "string" || !customer_name.trim() || typeof mobile !== "string" || !mobile.trim()) {
      return NextResponse.json(
        { status: "fail", message: "Customer name and mobile number are required" },
        { status: 400 }
      );
    }

    const parsedPrevDue = parseFiniteNonNegative(previous_due_amount, 0);
    if (parsedPrevDue === null) {
      return NextResponse.json(
        { status: "fail", message: "Previous due amount must be a valid non-negative number" },
        { status: 400 }
      );
    }

    // Auto-generate customer ID: CUST-XXXX
    const lastCustomer = await prisma.customers.findFirst({
      orderBy: { id: "desc" },
      select: { id: true, customer_id: true },
    });

    let nextNumber = 1;
    if (lastCustomer && lastCustomer.customer_id) {
      const match = lastCustomer.customer_id.match(/(\d+)$/);
      if (match) {
        nextNumber = parseInt(match[1], 10) + 1;
      } else {
        nextNumber = Number(lastCustomer.id) + 1;
      }
    }

    const generatedCustomerId = `CUST-${String(nextNumber).padStart(4, "0")}`;

    const newCustomer = await prisma.customers.create({
      data: {
        customer_id: generatedCustomerId,
        customer_name: customer_name.trim(),
        mobile: mobile.trim(),
        address_details: typeof address_details === "string" && address_details.trim() ? address_details.trim() : null,
        email: typeof email === "string" && email.trim() ? email.trim() : null,
        nid: typeof nid === "string" && nid.trim() ? nid.trim() : null,
        previous_due_amount: String(round2(parsedPrevDue)),
        user_id: BigInt(userId),
      },
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "CREATE",
        module: "Customers",
        entityId: String(newCustomer.id),
        description: `Created customer "${newCustomer.customer_name}" (${generatedCustomerId}, Mobile: ${newCustomer.mobile}, Initial Due: ৳ ${newCustomer.previous_due_amount || 0})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Customer created successfully",
      customer: {
        ...newCustomer,
        id: Number(newCustomer.id),
        user_id: Number(newCustomer.user_id),
        previous_due_amount: parseFloat(newCustomer.previous_due_amount || "0"),
      },
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Failed to create customer") },
      { status: 500 }
    );
  }
}
