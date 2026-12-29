import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { recordPartyTransaction } from "@/lib/party-ledger-service";
import { recordStockMovement } from "@/lib/stock-service";
import { deductUnifiedEggStock, ensureUnifiedEggProduct } from "@/lib/egg-service";
import {
  getAccountByPaymentMethod,
  parseFiniteNonNegative,
  parsePositiveIntId,
  recordFinancialTransaction,
  round2,
  toDhakaDateColumn,
} from "@/lib/financial-service";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

function round3(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

function generateExchangeRef(): string {
  const d = new Date();
  const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `EXC-${dateStr}-${randomSuffix}`;
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }
    const userId = Number(authResult.user.id);

    const body = await req.json();
    const {
      partyType = "CUSTOMER", // "CUSTOMER" | "SUPPLIER"
      customerId,
      supplierId,
      feedProductId,
      feedUnit = "bags", // "bags" | "kg"
      feedQty = 0,
      feedRate = 0,
      feedTotal = 0,
      eggEnabled = false,
      eggUnit = "trays", // "trays" | "halis" | "dozens" | "pieces"
      eggQty = 0,
      eggRate = 0,
      cashEnabled = false,
      cashAmount = 0,
      paymentMethod = "Cash",
      emptyBagsEnabled = false,
      emptyBagsQty = 0,
      emptyBagsRate = 0,
      customNote = "",
    } = body;

    if (partyType !== "CUSTOMER" && partyType !== "SUPPLIER") {
      return NextResponse.json({ status: "fail", message: "অবৈধ পার্টির ধরন" }, { status: 400 });
    }

    const custId = partyType === "CUSTOMER" ? parsePositiveIntId(customerId) : null;
    const suppId = partyType === "SUPPLIER" ? parsePositiveIntId(supplierId) : null;
    if (partyType === "CUSTOMER" && !custId) {
      return NextResponse.json({ status: "fail", message: "অনুগ্রহ করে কাস্টমার নির্বাচন করুন।" }, { status: 400 });
    }
    if (partyType === "SUPPLIER" && !suppId) {
      return NextResponse.json({ status: "fail", message: "অনুগ্রহ করে সরবরাহকারী নির্বাচন করুন।" }, { status: 400 });
    }

    const parsedFeedQty = parseFiniteNonNegative(feedQty, 0);
    const parsedFeedRate = parseFiniteNonNegative(feedRate, 0);
    const parsedFeedTotalInput = parseFiniteNonNegative(feedTotal, 0);
    const parsedEggQty = parseFiniteNonNegative(eggQty, 0);
    const parsedEggRate = parseFiniteNonNegative(eggRate, 0);
    const parsedCashAmt = parseFiniteNonNegative(cashAmount, 0);
    const parsedEmptyQty = parseFiniteNonNegative(emptyBagsQty, 0);
    const parsedEmptyRate = parseFiniteNonNegative(emptyBagsRate, 0);

    if (
      parsedFeedQty === null ||
      parsedFeedRate === null ||
      parsedFeedTotalInput === null ||
      parsedEggQty === null ||
      parsedEggRate === null ||
      parsedCashAmt === null ||
      parsedEmptyQty === null ||
      parsedEmptyRate === null
    ) {
      return NextResponse.json(
        { status: "fail", message: "সমস্ত পরিমাণ ও মূল্য অবশ্যই ০ বা তদূর্ধ্ব বৈধ সংখ্যা হতে হবে।" },
        { status: 400 }
      );
    }

    const feedQtyNum = round3(parsedFeedQty);
    const feedRateNum = round2(parsedFeedRate);
    const feedTotalVal =
      feedQtyNum > 0
        ? round2(feedQtyNum * feedRateNum)
        : round2(parsedFeedTotalInput);

    const eggQtyNum = eggEnabled ? round3(parsedEggQty) : 0;
    const eggRateNum = eggEnabled ? round2(parsedEggRate) : 0;
    const eggFactor =
      eggUnit === "trays"
        ? 30
        : eggUnit === "halis"
        ? 4
        : eggUnit === "dozens"
        ? 12
        : 1;
    const eggPieces = eggEnabled && eggQtyNum > 0 ? Math.round(eggQtyNum * eggFactor) : 0;
    const eggTotalVal = eggPieces > 0 ? round2(eggPieces * eggRateNum) : 0;

    const cashAmountVal = cashEnabled ? round2(parsedCashAmt) : 0;
    const emptyQtyVal = emptyBagsEnabled ? Math.round(parsedEmptyQty) : 0;
    const emptyRateVal = emptyBagsEnabled ? round2(parsedEmptyRate) : 0;
    const emptyTotalVal = emptyQtyVal > 0 ? round2(emptyQtyVal * emptyRateVal) : 0;

    const calcTotalSettlement = round2(eggTotalVal + cashAmountVal + emptyTotalVal);
    const calcNetRemaining = round2(feedTotalVal - calcTotalSettlement);

    if (feedTotalVal <= 0 && calcTotalSettlement <= 0) {
      return NextResponse.json(
        { status: "fail", message: "অনুগ্রহ করে ফিড অথবা বিনিময়ের পরিমাণ প্রদান করুন।" },
        { status: 400 }
      );
    }

    let parsedFeedProdId: bigint | null = null;
    if (feedProductId !== undefined && feedProductId !== null && feedProductId !== "") {
      parsedFeedProdId = parsePositiveIntId(feedProductId);
      if (!parsedFeedProdId) {
        return NextResponse.json({ status: "fail", message: "অবৈধ ফিড পণ্য আইডি।" }, { status: 400 });
      }
    }

    const refNo = generateExchangeRef();
    const txDate = toDhakaDateColumn(new Date());

    // Construct descriptive bilingual note cleanly with guaranteed finite numbers
    const noteParts: string[] = [];
    if (feedQtyNum > 0) {
      const feedUnitBangla = feedUnit === "bags" ? "বস্তা" : "কেজি";
      noteParts.push(
        `ফিড: ${feedQtyNum} ${feedUnitBangla} @ ৳${feedRateNum} = ৳${feedTotalVal.toLocaleString("bn-BD")}`
      );
    }

    const exchangeBreakdown: string[] = [];
    if (eggEnabled && eggPieces > 0) {
      exchangeBreakdown.push(
        `ডিম ${eggPieces} পিস (${eggQtyNum} ${eggUnit}) @ ৳${eggRateNum}/পিস = ৳${eggTotalVal.toLocaleString("bn-BD")}`
      );
    }
    if (cashEnabled && cashAmountVal > 0) {
      exchangeBreakdown.push(
        `নগদ/পেমেন্ট (${paymentMethod || "Cash"}): ৳${cashAmountVal.toLocaleString("bn-BD")}`
      );
    }
    if (emptyBagsEnabled && emptyQtyVal > 0) {
      exchangeBreakdown.push(
        `খালি বস্তা: ${emptyQtyVal} টি @ ৳${emptyRateVal} = ৳${emptyTotalVal.toLocaleString("bn-BD")}`
      );
    }

    if (exchangeBreakdown.length > 0) {
      noteParts.push(
        `বিনিময় সমন্বয়: ${exchangeBreakdown.join(" + ")} (মোট: ৳${calcTotalSettlement.toLocaleString("bn-BD")})`
      );
    }
    if (customNote && String(customNote).trim()) {
      noteParts.push(`নোট: ${String(customNote).trim()}`);
    }

    const fullNote = `[পণ্য বিনিময় ও সমন্বয়] ${noteParts.join(" | ")}`;

    const result = await prisma.$transaction(async (tx) => {
      // 1. Apply physical feed stock adjustment when feed quantity is supplied
      if (feedQtyNum > 0) {
        const feedProduct = parsedFeedProdId
          ? await tx.products.findFirst({
              where: { id: parsedFeedProdId, status: { not: "deleted" } },
              include: { feed_products: true },
            })
          : await tx.products.findFirst({
              where: {
                status: "active",
                OR: [
                  { feed_products: { isNot: null } },
                  { product_name: { contains: "ফিড" } },
                  { product_name: { contains: "Feed" } },
                ],
              },
              include: { feed_products: true },
              orderBy: { id: "asc" },
            });

        if (feedProduct) {
          const bagWeightKg = Number(feedProduct.feed_products?.bag_weight_kg || 50) || 50;
          const feedBags =
            feedUnit === "kg" ? round3(feedQtyNum / bagWeightKg) : round3(feedQtyNum);
          const perBagPrice =
            feedUnit === "kg" ? round2(feedRateNum * bagWeightKg) : feedRateNum;

          if (feedBags > 0) {
            await recordStockMovement(
              {
                productId: feedProduct.id,
                movementType: "ADJUSTMENT",
                adjustmentDirection: partyType === "SUPPLIER" ? "IN" : "OUT",
                quantity: feedBags,
                unitPrice: perBagPrice,
                referenceType: "FEED_EGG_EXCHANGE",
                referenceNo: refNo,
                date: txDate,
                note: fullNote,
                userId,
                allowNegativeStock: false,
              },
              tx
            );
          }
        }
      }

      // 2. Apply physical egg stock adjustment when eggs are supplied
      if (eggEnabled && eggPieces > 0) {
        if (partyType === "SUPPLIER") {
          await deductUnifiedEggStock(tx, {
            pieces: eggPieces,
            unitPrice: eggRateNum,
            referenceType: "FEED_EGG_EXCHANGE",
            referenceNo: refNo,
            date: txDate,
            note: fullNote,
            userId,
            allowNegativeStock: false,
          });
        } else {
          const eggMaster = await ensureUnifiedEggProduct(tx, BigInt(userId));
          await recordStockMovement(
            {
              productId: eggMaster.id,
              movementType: "ADJUSTMENT",
              adjustmentDirection: "IN",
              quantity: eggPieces,
              unitPrice: eggRateNum,
              referenceType: "FEED_EGG_EXCHANGE",
              referenceNo: refNo,
              date: txDate,
              note: fullNote,
              userId,
            },
            tx
          );
        }
      }

      // 3. Apply cash/bank flow atomically when cash portion > 0
      if (cashEnabled && cashAmountVal > 0) {
        const account = await getAccountByPaymentMethod(paymentMethod || "Cash", tx);
        if (!account) {
          throw new Error("আর্থিক অ্যাকাউন্ট পাওয়া যায়নি");
        }
        await recordFinancialTransaction(
          {
            accountId: account.id,
            transactionType: partyType === "CUSTOMER" ? "INFLOW" : "OUTFLOW",
            amount: cashAmountVal,
            referenceType: partyType === "CUSTOMER" ? "DUE_COLLECTION" : "PURCHASE_PAYMENT",
            referenceNo: refNo,
            date: txDate,
            note: fullNote,
            userId,
            allowOverdraft: true,
          },
          tx
        );
      }

      // 4. Record Party Ledger & balance settlement (locks customer/supplier FOR UPDATE)
      let ledgerResult;
      if (partyType === "CUSTOMER") {
        ledgerResult = await recordPartyTransaction(
          {
            partyType: "CUSTOMER",
            customerId: custId,
            transactionType: "ADJUSTMENT",
            referenceType: "EXCHANGE",
            referenceNo: refNo,
            debit: feedTotalVal,
            credit: calcTotalSettlement,
            date: txDate,
            note: fullNote,
            userId,
          },
          tx
        );
      } else {
        ledgerResult = await recordPartyTransaction(
          {
            partyType: "SUPPLIER",
            supplierId: suppId,
            transactionType: "ADJUSTMENT",
            referenceType: "EXCHANGE",
            referenceNo: refNo,
            credit: feedTotalVal,
            debit: calcTotalSettlement,
            date: txDate,
            note: fullNote,
            userId,
          },
          tx
        );
      }

      return {
        refNo,
        ledgerResult,
      };
    });

    try {
      await recordActivity({
        req,
        userId,
        action: "ADJUST",
        module: "POS / Sales",
        entityId: result.refNo,
        description: `Feed & Egg Multi-Settlement (${result.refNo}) with ${partyType}: Total settlement ৳ ${calcTotalSettlement.toLocaleString()} (Remaining: ৳ ${calcNetRemaining.toLocaleString()})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "পণ্য বিনিময় ও সমন্বয় সফলভাবে সম্পন্ন ও লেজারে লিপিবদ্ধ হয়েছে!",
      data: {
        referenceNo: result.refNo,
        partyType,
        feedTotal: feedTotalVal,
        eggTotal: eggTotalVal,
        cashAmount: cashAmountVal,
        emptyBagsTotal: emptyTotalVal,
        totalSettlement: calcTotalSettlement,
        netRemaining: calcNetRemaining,
        newBalance: result.ledgerResult.newBalance,
        note: fullNote,
      },
    });
  } catch (error: unknown) {
    console.error("Exchange API error:", error);
    return NextResponse.json(
      {
        status: "error",
        message: error instanceof Error ? error.message : "বিনিময় সম্পন্ন করতে ত্রুটি হয়েছে",
      },
      { status: 500 }
    );
  }
}

