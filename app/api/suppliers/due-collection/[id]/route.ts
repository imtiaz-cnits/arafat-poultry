import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { verifyToken } from "@/lib/auth";
import { isProtectedSuperAdmin } from "@/lib/roles";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

/**
 * Strictly authenticate a logged-in Super Admin (NO fallback admin allowed).
 */
async function requireStrictSuperAdmin(req: NextRequest) {
  let token: string | undefined;
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.substring(7).trim();
  } else {
    token = req.cookies.get("token")?.value;
  }

  if (!token) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { status: "fail", message: "অনুমোদিত লগইন পাওয়া যায়নি।" },
        { status: 401 }
      ),
    };
  }

  const payload = verifyToken(token) as { userId?: number; id?: number } | null;
  const userId = payload?.userId || payload?.id;
  if (!userId) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { status: "fail", message: "অবৈধ সেশন টোকেন।" },
        { status: 401 }
      ),
    };
  }

  const user = await prisma.users.findUnique({
    where: { id: BigInt(userId) },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
    },
  });

  if (!user || user.status !== "approved" || !isProtectedSuperAdmin(user)) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        {
          status: "fail",
          message: "শুধুমাত্র সুপার অ্যাডমিন এই পেমেন্ট এন্ট্রি ডিলিট করতে পারবেন!",
        },
        { status: 403 }
      ),
    };
  }

  return {
    user: {
      ...user,
      id: Number(user.id),
    },
    errorResponse: undefined,
  };
}

// DELETE: Super Admin ONLY — cleanly delete a supplier due payment across all related tables
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireStrictSuperAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const superAdmin = auth.user!;

    const { id } = await params;
    if (!id || !/^\d+$/.test(id)) {
      return NextResponse.json(
        { status: "fail", message: "অবৈধ পেমেন্ট আইডি।" },
        { status: 400 }
      );
    }

    const colId = BigInt(id);

    const deletedSummary = await prisma.$transaction(async (tx) => {
      const collection = await tx.supplier_due_collections.findUnique({
        where: { id: colId },
      });

      if (!collection) {
        throw new Error("NOT_FOUND");
      }

      const suppId = collection.supplier_id;
      const supplier = await tx.suppliers.findUnique({
        where: { id: suppId },
      });

      if (!supplier) {
        throw new Error("SUPPLIER_NOT_FOUND");
      }

      const currentPayable = Number(
        parseFloat(supplier.purchase_payable_amount || "0").toFixed(2)
      );
      const paidAmt = Number(parseFloat(collection.paid_amount || "0").toFixed(2));
      const discAmt = Number(parseFloat(collection.discount_amount || "0").toFixed(2));

      // 1. Reverse Financial Account Outflow & later balance_after snapshots
      const finTxs = await tx.financial_transactions.findMany({
        where: {
          reference_type: "PURCHASE_PAYMENT",
          reference_id: colId,
          transaction_type: "OUTFLOW",
        },
        orderBy: { id: "asc" },
      });

      let reversedFinancialAmount = 0;
      for (const ft of finTxs) {
        const amt = Number(ft.amount || 0);
        if (amt > 0) {
          reversedFinancialAmount = Number((reversedFinancialAmount + amt).toFixed(2));
          await tx.financial_accounts.update({
            where: { id: ft.account_id },
            data: { balance: { increment: new Prisma.Decimal(amt.toFixed(2)) } },
          });

          await tx.financial_transactions.updateMany({
            where: {
              account_id: ft.account_id,
              id: { gt: ft.id },
            },
            data: { balance_after: { increment: new Prisma.Decimal(amt.toFixed(2)) } },
          });
        }
        await tx.financial_transactions.delete({ where: { id: ft.id } });
      }

      // 2. Delete target ledger entry & chronologically replay remaining supplier ledger entries
      //    so both duplicate payments (over-payments) and normal payments compute exact true payable.
      const allLedgerEntries = await tx.party_ledger_entries.findMany({
        where: {
          party_type: "SUPPLIER",
          supplier_id: suppId,
        },
        orderBy: { id: "asc" },
      });

      const targetLedgerIds = new Set(
        allLedgerEntries
          .filter(
            (e) =>
              e.reference_type === "PURCHASE_PAYMENT" &&
              e.reference_id === colId
          )
          .map((e) => e.id)
      );

      let newSupplierPayable = currentPayable;

      if (allLedgerEntries.length > 0) {
        const earliest = allLedgerEntries[0];
        let openingBalance = 0;

        if (
          earliest.reference_type === "PURCHASE_PAYMENT" &&
          Number(earliest.balance || 0) === 0 &&
          earliest.reference_id
        ) {
          const earliestCol = await tx.supplier_due_collections.findUnique({
            where: { id: earliest.reference_id },
            select: { purchase_payable_amount: true },
          });
          openingBalance = Number(
            parseFloat(earliestCol?.purchase_payable_amount || "0").toFixed(2)
          );
        } else {
          openingBalance = Number(
            Math.max(
              0,
              Number(earliest.balance || 0) -
                Number(earliest.credit || 0) +
                Number(earliest.debit || 0)
            ).toFixed(2)
          );
        }

        if (targetLedgerIds.size > 0) {
          await tx.party_ledger_entries.deleteMany({
            where: {
              id: { in: Array.from(targetLedgerIds) },
            },
          });
        }

        const remainingEntries = allLedgerEntries.filter(
          (e) => !targetLedgerIds.has(e.id)
        );

        let runningBal = openingBalance;
        for (const entry of remainingEntries) {
          runningBal = Number(
            Math.max(
              0,
              runningBal + Number(entry.credit || 0) - Number(entry.debit || 0)
            ).toFixed(2)
          );
          if (Math.abs(Number(entry.balance || 0) - runningBal) > 0.005) {
            await tx.party_ledger_entries.update({
              where: { id: entry.id },
              data: { balance: new Prisma.Decimal(runningBal.toFixed(2)) },
            });
          }
        }
        newSupplierPayable = Number(runningBal.toFixed(2));
      } else {
        // Fallback if supplier had no party_ledger_entries
        newSupplierPayable = Number(
          Math.max(0, currentPayable + paidAmt + discAmt).toFixed(2)
        );
      }

      // 3. Update supplier's payable balance
      await tx.suppliers.update({
        where: { id: suppId },
        data: { purchase_payable_amount: String(newSupplierPayable) },
      });

      // 4. If payable actually increased (non-duplicate payment reversed), restore unpaid due on purchases (LIFO)
      const deltaPayable = Number(
        Math.max(0, newSupplierPayable - currentPayable).toFixed(2)
      );
      if (deltaPayable > 0.005) {
        const supplierPurchases = await tx.purchases.findMany({
          where: { supplier_id: suppId },
          orderBy: { id: "desc" },
          select: {
            id: true,
            paid_amount: true,
            due_amount: true,
          },
        });

        let toRestore = deltaPayable;
        const purchaseIds: bigint[] = [];
        for (const pur of supplierPurchases) {
          purchaseIds.push(pur.id);
          if (toRestore <= 0.005) continue;
          const curPaid = parseFloat(pur.paid_amount || "0");
          const curDue = parseFloat(pur.due_amount || "0");
          if (curPaid <= 0) continue;

          const shift = Number(Math.min(toRestore, curPaid).toFixed(2));
          await tx.purchases.update({
            where: { id: pur.id },
            data: {
              paid_amount: String(Number(Math.max(0, curPaid - shift).toFixed(2))),
              due_amount: String(Number((curDue + shift).toFixed(2))),
            },
          });
          toRestore = Number(Math.max(0, toRestore - shift).toFixed(2));
        }

        // Remove matching purchase_payment_details rows if any exist for this collection
        if (purchaseIds.length > 0 && collection.due_collection_date) {
          await tx.purchase_payment_details.deleteMany({
            where: {
              purchases_id: { in: purchaseIds },
              purchase_due_collection_date: collection.due_collection_date,
              payment_method: collection.payment_method,
              transaction_id: collection.transaction_id,
            },
          });
        }
      }

      // 5. Delete the supplier_due_collections record
      await tx.supplier_due_collections.delete({
        where: { id: colId },
      });

      return {
        collectionId: Number(colId),
        supplierId: Number(suppId),
        supplierName: supplier.name || supplier.company || `Supplier #${suppId}`,
        paidAmount: paidAmt,
        discountAmount: discAmt,
        paymentMethod: collection.payment_method || "Cash",
        transactionId: collection.transaction_id || null,
        previousPayable: currentPayable,
        newPayable: newSupplierPayable,
        reversedFinancialAmount,
      };
    });

    try {
      await recordActivity({
        req,
        userId: superAdmin.id,
        action: "DELETE",
        module: "Suppliers",
        entityId: String(deletedSummary.collectionId),
        description: `[SUPER ADMIN] Deleted supplier due payment #${deletedSummary.collectionId} (${deletedSummary.transactionId || deletedSummary.paymentMethod}) of ৳ ${deletedSummary.paidAmount.toLocaleString()} for "${deletedSummary.supplierName}". Payable: ৳ ${deletedSummary.previousPayable.toLocaleString()} → ৳ ${deletedSummary.newPayable.toLocaleString()}.`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "পেমেন্ট এন্ট্রি সফলভাবে ডিলিট ও ব্যালেন্স সমন্বয় করা হয়েছে।",
      data: deletedSummary,
    });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : "";
    if (errMsg === "NOT_FOUND") {
      return NextResponse.json(
        { status: "fail", message: "পেমেন্ট এন্ট্রিটি পাওয়া যায়নি বা ইতিমধ্যেই ডিলিট করা হয়েছে।" },
        { status: 404 }
      );
    }
    if (errMsg === "SUPPLIER_NOT_FOUND") {
      return NextResponse.json(
        { status: "fail", message: "সরবরাহকারী পাওয়া যায়নি।" },
        { status: 404 }
      );
    }
    console.error("Delete Supplier Due Payment Error:", error);
    return NextResponse.json(
      { status: "fail", message: errMsg || "পেমেন্ট ডিলিট করতে ব্যর্থ হয়েছে।" },
      { status: 500 }
    );
  }
}
