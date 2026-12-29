import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  getAccountByPaymentMethod,
  getDhakaTodayString,
  parseFinitePositive,
  parsePositiveIntId,
  recordFinancialTransaction,
  round2,
  toDhakaDateColumn,
  toDhakaDateString,
} from "@/lib/financial-service";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

// GET: Expenses List with Date & Category Filtering (Latest First)
export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "expenses" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim().toLowerCase();
    const typeId = searchParams.get("type_id");
    const staffId = searchParams.get("staff_id");
    const fromDate = searchParams.get("from_date");
    const toDate = searchParams.get("to_date");
    const limitParam = searchParams.get("limit");
    const limit = limitParam && limitParam !== "all" && !isNaN(Number(limitParam)) ? Number(limitParam) : undefined;

    const where: Prisma.expensesWhereInput = {};
    if (typeId && typeId !== "all") {
      const parsedType = parsePositiveIntId(typeId);
      if (!parsedType) {
        return NextResponse.json({ status: "fail", message: "Invalid expense type ID" }, { status: 400 });
      }
      where.expense_type_id = parsedType;
    }
    if (staffId && staffId !== "all") {
      const parsedStaff = parsePositiveIntId(staffId);
      if (!parsedStaff) {
        return NextResponse.json({ status: "fail", message: "Invalid staff ID" }, { status: 400 });
      }
      where.staff_id = parsedStaff;
    }
    if (fromDate && toDate) {
      where.date = {
        gte: fromDate,
        lte: toDate,
      };
    } else if (fromDate) {
      where.date = { gte: fromDate };
    } else if (toDate) {
      where.date = { lte: toDate };
    }

    const expenses = await prisma.expenses.findMany({
      where,
      ...(limit ? { take: limit } : {}),
      orderBy: { id: "desc" },
      include: {
        expense_types: true,
        users_expenses_staff_idTousers: {
          select: {
            id: true,
            name: true,
            mobile: true,
            role: true,
          },
        },
        users_expenses_user_idTousers: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    const todayStr = getDhakaTodayString();
    const thisMonthStr = todayStr.slice(0, 7);

    let totalAmount = 0;
    let todayAmount = 0;
    let thisMonthAmount = 0;

    let formatted = expenses.map((e) => {
      const amount = round2(parseFloat(String(e.expense_amount || 0)) || 0);
      totalAmount = round2(totalAmount + amount);

      if (e.date === todayStr) {
        todayAmount = round2(todayAmount + amount);
      }
      if (e.date && e.date.startsWith(thisMonthStr)) {
        thisMonthAmount = round2(thisMonthAmount + amount);
      }

      return {
        id: Number(e.id),
        expense_type_id: Number(e.expense_type_id),
        type_name: e.expense_types?.type_name || "General Expense",
        staff_id: e.staff_id ? Number(e.staff_id) : null,
        staff_name: e.users_expenses_staff_idTousers?.name || null,
        staff_role: e.users_expenses_staff_idTousers?.role || null,
        expense_amount: amount,
        expense_details: e.expense_details || "",
        date: e.date,
        creator: e.users_expenses_user_idTousers?.name || "Admin",
        created_at: e.created_at,
      };
    });

    if (search) {
      formatted = formatted.filter(
        (e) =>
          e.type_name.toLowerCase().includes(search) ||
          (e.expense_details && e.expense_details.toLowerCase().includes(search)) ||
          (e.staff_name && e.staff_name.toLowerCase().includes(search)) ||
          e.date.includes(search)
      );
    }

    return NextResponse.json({
      status: "success",
      summary: {
        total_amount: totalAmount,
        today_amount: todayAmount,
        this_month_amount: thisMonthAmount,
        total_records: expenses.length,
      },
      data: formatted,
    });
  } catch (error: unknown) {
    console.error("Expenses GET Error:", error);
    return NextResponse.json(
      {
        status: "fail",
        message: error instanceof Error ? error.message : "Failed to load expenses",
      },
      { status: 500 }
    );
  }
}

// POST: Record New Expense with Financial Outflow
export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "expenses" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = Number(authResult.user.id);

    const body = await req.json();
    const { expense_type_id, staff_id, expense_amount, expense_details, date, payment_method } = body;

    const expTypeId = parsePositiveIntId(expense_type_id);
    const parsedAmt = parseFinitePositive(expense_amount);
    if (!expTypeId || parsedAmt === null) {
      return NextResponse.json(
        { status: "fail", message: "Valid expense category and positive amount (> 0) are required!" },
        { status: 400 }
      );
    }

    let parsedStaffId: bigint | null = null;
    if (staff_id !== undefined && staff_id !== null && staff_id !== "") {
      parsedStaffId = parsePositiveIntId(staff_id);
      if (!parsedStaffId) {
        return NextResponse.json({ status: "fail", message: "Invalid staff ID!" }, { status: 400 });
      }
    }

    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "Invalid expense date!" }, { status: 400 });
    }

    const expDate = date ? toDhakaDateString(date) : getDhakaTodayString();
    const expDateCol = toDhakaDateColumn(expDate);
    const amountNum = round2(parsedAmt);

    const result = await prisma.$transaction(async (tx) => {
      // 1. Create expense row
      const newExpense = await tx.expenses.create({
        data: {
          expense_type_id: expTypeId,
          staff_id: parsedStaffId,
          expense_amount: amountNum,
          expense_details: expense_details ? String(expense_details).trim() : null,
          date: expDate,
          user_id: BigInt(userId),
        },
      });

      // 2. Record Financial Outflow atomically
      const finAccount = await getAccountByPaymentMethod(payment_method || "Cash", tx);
      if (!finAccount) {
        throw new Error("আর্থিক অ্যাকাউন্ট পাওয়া যায়নি");
      }
      await recordFinancialTransaction(
        {
          accountId: finAccount.id,
          transactionType: "OUTFLOW",
          amount: amountNum,
          referenceType: "EXPENSE",
          referenceId: newExpense.id,
          referenceNo: `EXP-${newExpense.id}`,
          date: expDateCol,
          note: expense_details || `Expense: ${expTypeId}`,
          userId,
          allowOverdraft: true,
        },
        tx
      );

      return newExpense;
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "CREATE",
        module: "Expenses",
        entityId: String(result.id),
        description: `Recorded expense of ৳ ${amountNum.toLocaleString()} (${expense_details || "General Expense"}) via ${payment_method || "Cash"}`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Expense recorded successfully",
      data: {
        ...result,
        id: Number(result.id),
        expense_type_id: Number(result.expense_type_id),
        staff_id: result.staff_id ? Number(result.staff_id) : null,
        user_id: Number(result.user_id),
        expense_amount: round2(parseFloat(String(result.expense_amount)) || 0),
      },
    });
  } catch (error: unknown) {
    console.error("Expense Record Error:", error);
    return NextResponse.json(
      {
        status: "fail",
        message: error instanceof Error ? error.message : "Failed to record expense",
      },
      { status: 500 }
    );
  }
}
