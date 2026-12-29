import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordActivity } from "@/lib/audit-service";
import {
  parseFiniteNonNegative,
  round2,
  toDhakaDateColumn,
} from "@/lib/financial-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "expenses" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const { searchParams } = new URL(req.url);
    const dateParam = searchParams.get("date");

    const limitParam = searchParams.get("limit");
    const limit = limitParam && limitParam !== "all" && !isNaN(Number(limitParam)) ? Number(limitParam) : undefined;

    const where: Prisma.opening_balancesWhereInput = {};
    if (dateParam && dateParam.trim()) {
      if (isNaN(new Date(dateParam.trim()).getTime())) {
        return NextResponse.json({ status: "fail", message: "Invalid date parameter" }, { status: 400 });
      }
      where.date = { lte: toDhakaDateColumn(dateParam.trim()) };
    }

    const balances = await prisma.opening_balances.findMany({
      where,
      orderBy: { date: "desc" },
      ...(limit ? { take: limit } : {}),
      include: {
        users: {
          select: { name: true },
        },
      },
    });

    const formatted = balances.map((b) => ({
      id: Number(b.id),
      amount: round2(parseFloat(String(b.amount || 0)) || 0),
      date: b.date.toISOString().split("T")[0],
      note: b.note,
      creator: b.users.name,
    }));

    return NextResponse.json({
      status: "success",
      data: formatted,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        status: "fail",
        message: error instanceof Error ? error.message : "Failed to fetch opening balances",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "expenses" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = BigInt(authResult.user.id);

    const body = await req.json();
    const { amount, date, note } = body;

    const parsedAmount = parseFiniteNonNegative(amount);
    if (parsedAmount === null) {
      return NextResponse.json(
        { status: "fail", message: "Opening balance amount must be a non-negative finite number" },
        { status: 400 }
      );
    }
    const cleanAmount = round2(parsedAmount);

    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "Invalid opening balance date" }, { status: 400 });
    }
    const opDate = toDhakaDateColumn(date);

    const existing = await prisma.opening_balances.findUnique({
      where: {
        date_user_id: {
          date: opDate,
          user_id: userId,
        },
      },
      select: { id: true },
    });

    const savedRecord = await prisma.opening_balances.upsert({
      where: {
        date_user_id: {
          date: opDate,
          user_id: userId,
        },
      },
      update: {
        amount: new Prisma.Decimal(cleanAmount.toFixed(2)),
        note: note ? String(note).trim() : null,
      },
      create: {
        amount: new Prisma.Decimal(cleanAmount.toFixed(2)),
        date: opDate,
        note: note ? String(note).trim() : null,
        user_id: userId,
      },
    });

    try {
      await recordActivity({
        req,
        userId: Number(userId),
        action: existing ? "UPDATE" : "CREATE",
        module: "Accounting",
        description: `Set opening cash balance of ৳ ${cleanAmount.toLocaleString()} for date ${savedRecord.date.toISOString().split("T")[0]}`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Opening balance saved successfully",
      data: {
        id: Number(savedRecord.id),
        amount: round2(parseFloat(String(savedRecord.amount)) || 0),
        date: savedRecord.date.toISOString().split("T")[0],
        note: savedRecord.note,
      },
    });
  } catch (error: unknown) {
    console.error("Opening balance error:", error);
    return NextResponse.json(
      {
        status: "fail",
        message: error instanceof Error ? error.message : "Failed to save opening balance",
      },
      { status: 500 }
    );
  }
}
