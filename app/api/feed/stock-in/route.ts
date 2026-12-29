import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { recordStockMovement } from "@/lib/stock-service";
import { recordPartyTransaction } from "@/lib/party-ledger-service";
import {
  recordFinancialTransaction,
  getAccountByPaymentMethod,
  reverseAndDeleteFinancialTransactions,
  parsePositiveIntId,
  parseFinitePositive,
  parseFiniteNonNegative,
  round2,
  toDhakaDateColumn,
  toDhakaDateString,
} from "@/lib/financial-service";
import { recordActivity } from "@/lib/audit-service";
import {
  getSupplierFeedEggBarterSummary,
  getMonthKey,
} from "@/lib/feed-egg-barter-service";

export const dynamic = "force-dynamic";

async function ensureFeedProductByCategory(
  tx: Prisma.TransactionClient,
  category: "POULTRY" | "FISH",
  bagWeight: number,
  costPerBag: number,
  userId: bigint
) {
  const isFish = category === "FISH";

  // Try to find existing feed product for this target_type
  const existingFeedMeta = await tx.feed_products.findFirst({
    where: { target_type: isFish ? "FISH" : "POULTRY" },
    include: { products: true },
    orderBy: { id: "asc" },
  });

  if (existingFeedMeta && existingFeedMeta.products && existingFeedMeta.products.status !== "deleted") {
    return existingFeedMeta.products;
  }

  // Fallback: search products by name
  const allActive = await tx.products.findMany({
    where: { status: "active" },
    include: { feed_products: true },
    orderBy: { id: "asc" },
  });

  const matched = allActive.find((p) => {
    const n = (p.product_name || "").toLowerCase();
    const isFeed = n.includes("feed") || n.includes("ফিড") || n.includes("খাবার");
    if (!isFeed) return false;
    const prodIsFish =
      p.feed_products?.target_type === "FISH" || n.includes("fish") || n.includes("মাছ");
    return isFish ? prodIsFish : !prodIsFish;
  });

  if (matched) {
    if (!matched.feed_products) {
      await tx.feed_products.create({
        data: {
          product_id: matched.id,
          feed_type: isFish ? "Fish Feed" : "Poultry Feed",
          target_type: isFish ? "FISH" : "POULTRY",
          bag_weight_kg: new Prisma.Decimal(bagWeight.toFixed(2)),
          user_id: userId,
        },
      });
    }
    return matched;
  }

  // Auto-create default references & feed product if none exist
  let brand = await tx.brands.findFirst({ orderBy: { id: "asc" } });
  if (!brand) {
    brand = await tx.brands.create({
      data: { name: "General", status: "active", user_id: userId },
    });
  }
  let cat = await tx.categories.findFirst({
    where: {
      OR: [
        { category_name: { contains: "Feed" } },
        { category_name: { contains: "ফিড" } },
      ],
    },
  });
  if (!cat) {
    cat = await tx.categories.create({
      data: { category_name: "ফিড (Feed)", status: "active", user_id: userId },
    });
  }
  let unit = await tx.units.findFirst({
    where: {
      OR: [
        { unit_name: { contains: "বস্তা" } },
        { unit_name: { contains: "Bag" } },
      ],
    },
  });
  if (!unit) {
    unit = await tx.units.create({
      data: { unit_name: "বস্তা (Bag)", status: "active", user_id: userId },
    });
  }

  const created = await tx.products.create({
    data: {
      product_name: isFish ? "মাছের ফিড (Fish Feed)" : "মুরগির ফিড (Poultry Feed)",
      product_code: [isFish ? "FEED-FISH-01" : "FEED-POULTRY-01"],
      quantity: "0",
      cost_price: costPerBag.toFixed(2),
      sell_price: costPerBag.toFixed(2),
      status: "active",
      brand_id: brand.id,
      category_id: cat.id,
      unit_id: unit.id,
      user_id: userId,
    },
  });

  await tx.feed_products.create({
    data: {
      product_id: created.id,
      feed_type: isFish ? "Fish Feed" : "Poultry Feed",
      target_type: isFish ? "FISH" : "POULTRY",
      bag_weight_kg: new Prisma.Decimal(bagWeight.toFixed(2)),
      user_id: userId,
    },
  });

  return created;
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const {
      category = "POULTRY",
      supplier_id,
      unit,
      amount,
      bag_weight_kg = 50,
      cost_price_per_bag,
      cost_price,
      paid_amount = 0,
      payment_method = "Cash",
      apply_egg_credit = true,
      date,
      note,
    } = body;

    const suppId = parsePositiveIntId(supplier_id);
    const parsedAmt = parseFinitePositive(amount);
    const parsedBagWeight = parseFinitePositive(bag_weight_kg ?? 50);
    const parsedCostPerBag = parseFiniteNonNegative(cost_price_per_bag ?? cost_price, 0);
    const parsedPaidAmt = parseFiniteNonNegative(paid_amount, 0);

    if (!suppId) {
      return NextResponse.json(
        { status: "fail", message: "অনুগ্রহ করে সরবরাহকারী (Supplier) নির্বাচন করুন" },
        { status: 400 }
      );
    }

    if (parsedAmt === null || parsedBagWeight === null || parsedCostPerBag === null || parsedPaidAmt === null) {
      return NextResponse.json(
        { status: "fail", message: "সঠিক স্টক পরিমাণ, ব্যাগ ওজন এবং মূল্য প্রদান করুন" },
        { status: 400 }
      );
    }

    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json(
        { status: "fail", message: "অবৈধ তারিখ" },
        { status: 400 }
      );
    }

    const rawAmount = parsedAmt;
    const bagWeight = parsedBagWeight;

    // Unit conversion: support bag (বস্তা), kg (কেজি), gram (গ্রাম)
    let bags = 0;
    let totalKg = 0;
    const unitLower = String(unit || "bag").toLowerCase();

    if (unitLower === "kg" || unitLower === "কেজি") {
      totalKg = rawAmount;
      bags = bagWeight > 0 ? totalKg / bagWeight : totalKg;
    } else if (unitLower === "gram" || unitLower === "গ্রাম" || unitLower === "gm") {
      totalKg = rawAmount / 1000;
      bags = bagWeight > 0 ? totalKg / bagWeight : totalKg;
    } else {
      bags = rawAmount;
      totalKg = bags * bagWeight;
    }

    const costPerBag = round2(parsedCostPerBag);
    const totalBill = round2(bags * costPerBag);
    const cashPaid = round2(parsedPaidAmt);
    const movementDate = toDhakaDateColumn(date);
    const feedCat: "POULTRY" | "FISH" = String(category).toUpperCase() === "FISH" ? "FISH" : "POULTRY";
    const userId = BigInt(authResult.user.id);
    const purchaseRef = `FEED-${toDhakaDateString(movementDate).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;

    const result = await prisma.$transaction(async (tx) => {
      const lockedSuppliers = await tx.$queryRaw<
        Array<{ id: bigint; name: string; purchase_payable_amount: string | null }>
      >`SELECT id, name, purchase_payable_amount FROM suppliers WHERE id = ${suppId} FOR UPDATE`;
      const supplier = lockedSuppliers[0];
      if (!supplier) {
        throw new Error("নির্বাচিত সরবরাহকারী খুঁজে পাওয়া যায়নি");
      }

      const product = await ensureFeedProductByCategory(tx, feedCat, bagWeight, costPerBag, userId);

      let feedBu = await tx.business_units.findUnique({ where: { code: "FEED" } });
      if (!feedBu) {
        feedBu = await tx.business_units.create({
          data: {
            code: "FEED",
            name: "পোল্ট্রি ও মাছের খাদ্য ব্যবসা",
            status: "active",
            user_id: userId,
          },
        });
      }

      // Check supplier's available excess egg-exchange credit before adding this new feed purchase
      let eggCreditApplied = 0;
      if (apply_egg_credit && totalBill > 0) {
        const barterBefore = await getSupplierFeedEggBarterSummary(
          suppId,
          getMonthKey(movementDate),
          tx
        );
        const availableCredit = barterBefore?.available_excess_taka || 0;
        const remainingAfterCash = round2(Math.max(0, totalBill - cashPaid));
        if (availableCredit > 0 && remainingAfterCash > 0) {
          eggCreditApplied = round2(Math.min(availableCredit, remainingAfterCash));
        }
      }

      const effectivePaid = round2(Math.min(totalBill, cashPaid + eggCreditApplied));
      const effectiveDue = round2(Math.max(0, totalBill - effectivePaid));

      const unitDisplay =
        unitLower === "kg" || unitLower === "কেজি"
          ? `${rawAmount} কেজি`
          : unitLower === "gram" || unitLower === "গ্রাম" || unitLower === "gm"
          ? `${rawAmount} গ্রাম`
          : `${rawAmount} বস্তা`;

      const catBangla = feedCat === "FISH" ? "মাছের ফিড" : "মুরগির ফিড";

      // 1. Record Stock Movement
      const stockMovement = await recordStockMovement(
        {
          productId: product.id,
          businessUnitId: feedBu.id,
          movementType: "PURCHASE_INWARD",
          quantity: bags,
          unitPrice: costPerBag,
          referenceType: "PURCHASE",
          referenceNo: purchaseRef,
          date: movementDate,
          note: note
            ? `${note} | সাপ্লায়ার: ${supplier.name} | ইনপুট: ${unitDisplay} (${totalKg.toFixed(2)} কেজি / ${bags.toFixed(2)} বস্তা)`
            : `${catBangla} স্টক ইন (${supplier.name}): ${unitDisplay} (${totalKg.toFixed(2)} কেজি / ${bags.toFixed(2)} বস্তা)`,
          userId: authResult.user.id,
        },
        tx
      );

      // Update product cost price & feed bag weight
      if (costPerBag > 0) {
        await tx.products.update({
          where: { id: product.id },
          data: { cost_price: costPerBag.toFixed(2) },
        });
      }
      await tx.feed_products.upsert({
        where: { product_id: product.id },
        update: { bag_weight_kg: new Prisma.Decimal(bagWeight.toFixed(2)) },
        create: {
          product_id: product.id,
          feed_type: feedCat === "FISH" ? "Fish Feed" : "Poultry Feed",
          target_type: feedCat,
          bag_weight_kg: new Prisma.Decimal(bagWeight.toFixed(2)),
          user_id: userId,
        },
      });

      // 2. Create Purchase Record under Supplier (so Supplier Profile displays all feed purchases, paid & due!)
      const currentPayableBefore = round2(parseFloat(supplier.purchase_payable_amount || "0") || 0);
      const newPurchase = await tx.purchases.create({
        data: {
          purchase_id: purchaseRef,
          referance_no: `${catBangla} (${unitDisplay})${eggCreditApplied > 0 ? ` • ডিম ক্রেডিট -৳${eggCreditApplied}` : ""}`,
          grand_subtotal: totalBill.toFixed(2),
          paid_amount: effectivePaid.toFixed(2),
          due_amount: effectiveDue.toFixed(2),
          purchase_payable_amount: round2(currentPayableBefore + effectiveDue).toFixed(2),
          date: movementDate,
          supplier_id: suppId,
          user_id: userId,
        },
      });

      const purchaseDetail = await tx.purchase_order_details.create({
        data: {
          product_id: product.id,
          purchase_id: newPurchase.id,
          quantity: bags.toFixed(3),
          cost_price: costPerBag.toFixed(2),
          subtotal: totalBill.toFixed(2),
          user_id: userId,
        },
      });

      if (cashPaid > 0) {
        await tx.purchase_payment_details.create({
          data: {
            purchases_id: newPurchase.id,
            purchase_order_details_id: purchaseDetail.id,
            paid_amount: new Prisma.Decimal(Math.min(totalBill, cashPaid).toFixed(2)),
            discount_amount: new Prisma.Decimal("0.00"),
            payment_method: payment_method || "Cash",
            payment_status: effectiveDue <= 0 ? "Paid" : "Partial",
            purchase_due_collection_date: movementDate,
            user_id: userId,
          },
        });
      }
      if (eggCreditApplied > 0) {
        await tx.purchase_payment_details.create({
          data: {
            purchases_id: newPurchase.id,
            purchase_order_details_id: purchaseDetail.id,
            paid_amount: new Prisma.Decimal(eggCreditApplied.toFixed(2)),
            discount_amount: new Prisma.Decimal("0.00"),
            payment_method: "Egg Credit Carryover",
            payment_status: effectiveDue <= 0 ? "Paid" : "Partial",
            purchase_due_collection_date: movementDate,
            user_id: userId,
          },
        });
      }

      // 3. Record Party Ledger & Update Supplier Payable
      if (totalBill > 0) {
        await recordPartyTransaction(
          {
            partyType: "SUPPLIER",
            supplierId: suppId,
            businessUnitId: feedBu.id,
            transactionType: "INVOICE",
            referenceType: "PURCHASE",
            referenceId: newPurchase.id,
            referenceNo: purchaseRef,
            credit: totalBill,
            debit: effectivePaid,
            date: movementDate,
            note: `${catBangla} ক্রয়: ${unitDisplay} @ ৳${costPerBag}/বস্তা (নগদ: ৳${cashPaid}${eggCreditApplied > 0 ? `, পূর্বের ডিম পাওনা কর্তন: ৳${eggCreditApplied}` : ""})`,
            userId: authResult.user.id,
          },
          tx
        );
      }

      // 4. Record Balanced Carryover Audit Marker (debit == credit == eggCreditApplied so
      // chronological ledger replay does NOT inflate supplier payable, while credit preserves summary lookup!)
      if (eggCreditApplied > 0) {
        const updatedSupp = await tx.suppliers.findUnique({ where: { id: suppId } });
        await tx.party_ledger_entries.create({
          data: {
            party_type: "SUPPLIER",
            supplier_id: suppId,
            business_unit_id: feedBu.id,
            transaction_type: "ADJUSTMENT",
            reference_type: "FEED_EGG_CARRYOVER",
            reference_id: newPurchase.id,
            reference_no: purchaseRef,
            debit: new Prisma.Decimal(eggCreditApplied.toFixed(2)),
            credit: new Prisma.Decimal(eggCreditApplied.toFixed(2)),
            balance: new Prisma.Decimal(
              round2(parseFloat(updatedSupp?.purchase_payable_amount || "0") || 0).toFixed(2)
            ),
            date: movementDate,
            note: `পূর্বের অতিরিক্ত ডিমের পাওনা থেকে ফিড বিল সমন্বয় (${purchaseRef}): ৳${eggCreditApplied.toFixed(2)}`,
            user_id: userId,
          },
        });
      }

      // 5. Financial Outflow if cash/bank paid (required atomic recording)
      if (cashPaid > 0) {
        const finAcc = await getAccountByPaymentMethod(payment_method, tx);
        if (!finAcc) {
          throw new Error("পরিশোধের আর্থিক অ্যাকাউন্ট পাওয়া যায়নি");
        }
        await recordFinancialTransaction(
          {
            accountId: finAcc.id,
            businessUnitId: feedBu.id,
            transactionType: "OUTFLOW",
            amount: cashPaid,
            referenceType: "PURCHASE_PAYMENT",
            referenceId: newPurchase.id,
            referenceNo: purchaseRef,
            date: movementDate,
            note: `ফিড ক্রয় পরিশোধ (${supplier.name} - ${payment_method})`,
            userId: authResult.user.id,
            allowOverdraft: true,
          },
          tx
        );
      }

      return {
        purchase_id: purchaseRef,
        supplier_name: supplier.name,
        product_name: product.product_name,
        added_bags: bags,
        total_kg: totalKg,
        total_bill: totalBill,
        cash_paid: cashPaid,
        egg_credit_applied: eggCreditApplied,
        due_amount: effectiveDue,
        new_quantity: stockMovement.newStock,
      };
    });

    await recordActivity({
      userId: authResult.user.id,
      action: "CREATE",
      module: "FEED",
      description: `Feed stock added from ${result.supplier_name}: ${result.product_name} (${bags.toFixed(2)} bags / ${totalKg.toFixed(2)} kg, Bill: ৳${result.total_bill}, Paid: ৳${result.cash_paid}, Egg Credit: ৳${result.egg_credit_applied}, Due: ৳${result.due_amount})`,
      req,
    });

    return NextResponse.json({
      status: "success",
      message:
        result.egg_credit_applied > 0
          ? `ফিড স্টক সফলভাবে যুক্ত হয়েছে! পূর্বের অতিরিক্ত ডিমের পাওনা ৳${result.egg_credit_applied.toLocaleString()} স্বয়ংক্রিয়ভাবে কর্তন করা হয়েছে।`
          : "ফিড স্টক ও সরবরাহকারীর হিসাব সফলভাবে যুক্ত হয়েছে!",
      data: result,
    });
  } catch (error: unknown) {
    console.error("Feed Stock In Error:", error);
    return NextResponse.json(
      {
        status: "fail",
        message: error instanceof Error ? error.message : "ফিড স্টক যোগ করতে ব্যর্থ হয়েছে",
      },
      { status: 500 }
    );
  }
}

/**
 * PUT: Edit a Feed Stock Purchase Entry (syncs stock, supplier payable, ledger & financials)
 */
export async function PUT(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const {
      id,
      category = "POULTRY",
      supplier_id,
      unit = "bag",
      amount,
      bag_weight_kg = 50,
      cost_price_per_bag,
      cost_price,
      paid_amount = 0,
      payment_method = "Cash",
      date,
      note,
    } = body;

    const purchaseId = parsePositiveIntId(id);
    const suppId = parsePositiveIntId(supplier_id);
    const parsedAmt = parseFinitePositive(amount);
    const parsedBagWeight = parseFinitePositive(bag_weight_kg ?? 50);
    const parsedCostPerBag = parseFiniteNonNegative(cost_price_per_bag ?? cost_price, 0);
    const parsedPaidAmt = parseFiniteNonNegative(paid_amount, 0);

    if (!purchaseId) {
      return NextResponse.json({ status: "fail", message: "সঠিক ফিড এন্ট্রি আইডি আবশ্যক" }, { status: 400 });
    }
    if (!suppId) {
      return NextResponse.json({ status: "fail", message: "সঠিক সরবরাহকারী নির্বাচন করুন" }, { status: 400 });
    }
    if (parsedAmt === null || parsedBagWeight === null || parsedCostPerBag === null || parsedPaidAmt === null) {
      return NextResponse.json({ status: "fail", message: "সঠিক পরিমাণ, ব্যাগ ওজন এবং মূল্য দিন" }, { status: 400 });
    }
    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "অবৈধ তারিখ" }, { status: 400 });
    }

    const rawAmount = parsedAmt;
    const bagWeight = parsedBagWeight;

    let newBags = 0;
    let newTotalKg = 0;
    const unitLower = String(unit || "bag").toLowerCase();
    if (unitLower === "kg" || unitLower === "কেজি") {
      newTotalKg = rawAmount;
      newBags = bagWeight > 0 ? newTotalKg / bagWeight : newTotalKg;
    } else if (unitLower === "gram" || unitLower === "গ্রাম" || unitLower === "gm") {
      newTotalKg = rawAmount / 1000;
      newBags = bagWeight > 0 ? newTotalKg / bagWeight : newTotalKg;
    } else {
      newBags = rawAmount;
      newTotalKg = newBags * bagWeight;
    }

    const newCostPerBag = round2(parsedCostPerBag);
    const newTotalBill = round2(newBags * newCostPerBag);
    const newCashPaid = round2(parsedPaidAmt);
    const newDate = toDhakaDateColumn(date);
    const feedCat: "POULTRY" | "FISH" = String(category).toUpperCase() === "FISH" ? "FISH" : "POULTRY";
    const userId = BigInt(authResult.user.id);

    const updatedResult = await prisma.$transaction(async (tx) => {
      const lockedPurchases = await tx.$queryRaw<
        Array<{
          id: bigint;
          purchase_id: string;
          supplier_id: bigint;
          grand_subtotal: string | null;
          paid_amount: string | null;
        }>
      >`SELECT id, purchase_id, supplier_id, grand_subtotal, paid_amount FROM purchases WHERE id = ${purchaseId} FOR UPDATE`;
      const existing = lockedPurchases[0];
      if (!existing) {
        throw new Error("NOT_FOUND");
      }

      // Lock supplier rows in ascending order to avoid deadlocks
      const suppPair = Array.from(new Set([existing.supplier_id, suppId])).sort((a, b) =>
        a < b ? -1 : a > b ? 1 : 0
      );
      for (const sid of suppPair) {
        await tx.$queryRaw`SELECT id FROM suppliers WHERE id = ${sid} FOR UPDATE`;
      }

      const newSupplier = await tx.suppliers.findUnique({ where: { id: suppId } });
      if (!newSupplier) {
        throw new Error("নির্বাচিত সরবরাহকারী পাওয়া যায়নি");
      }

      const oldDetails = await tx.purchase_order_details.findMany({
        where: { purchase_id: purchaseId },
        orderBy: { id: "asc" },
      });

      const oldDetail = oldDetails[0];
      const oldBags = oldDetail ? parseFloat(oldDetail.quantity || "0") || 0 : 0;
      const oldBill = round2(parseFloat(existing.grand_subtotal || "0") || 0);
      const oldPaid = round2(parseFloat(existing.paid_amount || "0") || 0);
      const oldDueDelta = round2(oldBill - oldPaid);

      // Check if carryover credit was applied on this purchase
      const carryoverRow = await tx.party_ledger_entries.findFirst({
        where: {
          reference_type: "FEED_EGG_CARRYOVER",
          reference_id: existing.id,
        },
      });
      const carryoverAmt = carryoverRow ? round2(Number(carryoverRow.credit || 0)) : 0;

      const newEffectivePaid = round2(Math.min(newTotalBill, newCashPaid + carryoverAmt));
      const newEffectiveDue = round2(Math.max(0, newTotalBill - newEffectivePaid));
      const newDueDelta = round2(newTotalBill - newEffectivePaid);

      // 1. Lock product rows & synchronize inventory safely via recordStockMovement
      const targetProduct = await ensureFeedProductByCategory(tx, feedCat, bagWeight, newCostPerBag, userId);
      const unitDisplay =
        unitLower === "kg" || unitLower === "কেজি"
          ? `${rawAmount} কেজি`
          : unitLower === "gram" || unitLower === "গ্রাম" || unitLower === "gm"
          ? `${rawAmount} গ্রাম`
          : `${rawAmount} বস্তা`;
      const catBangla = feedCat === "FISH" ? "মাছের ফিড" : "মুরগির ফিড";

      if (oldDetail && oldDetail.product_id && oldDetail.product_id !== targetProduct.id) {
        const prodPair = [oldDetail.product_id, targetProduct.id].sort((a, b) =>
          a < b ? -1 : a > b ? 1 : 0
        );
        for (const pid of prodPair) {
          await tx.$queryRaw`SELECT id FROM products WHERE id = ${pid} FOR UPDATE`;
        }
        if (oldBags > 0) {
          await recordStockMovement(
            {
              productId: oldDetail.product_id,
              movementType: "ADJUSTMENT",
              adjustmentDirection: "OUT",
              quantity: oldBags,
              unitPrice: parseFloat(oldDetail.cost_price || "0") || 0,
              referenceType: "PURCHASE",
              referenceId: existing.id,
              referenceNo: existing.purchase_id,
              date: newDate,
              note: `ফিড ক্রয় সম্পাদনা (পণ্য পরিবর্তন) #${existing.purchase_id}`,
              userId,
              allowNegativeStock: false,
            },
            tx
          );
        }
        await recordStockMovement(
          {
            productId: targetProduct.id,
            movementType: "PURCHASE_INWARD",
            quantity: newBags,
            unitPrice: newCostPerBag,
            referenceType: "PURCHASE",
            referenceId: existing.id,
            referenceNo: existing.purchase_id,
            date: newDate,
            note: note
              ? `${note} | সাপ্লায়ার: ${newSupplier.name} | ইনপুট: ${unitDisplay}`
              : `${catBangla} স্টক ইন সম্পাদনা (${newSupplier.name}): ${unitDisplay}`,
            userId,
          },
          tx
        );
      } else {
        const deltaBags = Number((newBags - oldBags).toFixed(3));
        if (deltaBags > 0.0005) {
          await recordStockMovement(
            {
              productId: targetProduct.id,
              movementType: "PURCHASE_INWARD",
              quantity: deltaBags,
              unitPrice: newCostPerBag,
              referenceType: "PURCHASE",
              referenceId: existing.id,
              referenceNo: existing.purchase_id,
              date: newDate,
              note: `ফিড ক্রয় সম্পাদনা (+${deltaBags.toFixed(3)} বস্তা) #${existing.purchase_id}`,
              userId,
            },
            tx
          );
        } else if (deltaBags < -0.0005) {
          await recordStockMovement(
            {
              productId: targetProduct.id,
              movementType: "ADJUSTMENT",
              adjustmentDirection: "OUT",
              quantity: Math.abs(deltaBags),
              unitPrice: newCostPerBag,
              referenceType: "PURCHASE",
              referenceId: existing.id,
              referenceNo: existing.purchase_id,
              date: newDate,
              note: `ফিড ক্রয় সম্পাদনা (${deltaBags.toFixed(3)} বস্তা) #${existing.purchase_id}`,
              userId,
              allowNegativeStock: false,
            },
            tx
          );
        } else {
          await tx.$queryRaw`SELECT id FROM products WHERE id = ${targetProduct.id} FOR UPDATE`;
          if (newCostPerBag > 0) {
            await tx.products.update({
              where: { id: targetProduct.id },
              data: { cost_price: newCostPerBag.toFixed(2) },
            });
          }
        }
      }

      await tx.feed_products.upsert({
        where: { product_id: targetProduct.id },
        update: { bag_weight_kg: new Prisma.Decimal(bagWeight.toFixed(2)) },
        create: {
          product_id: targetProduct.id,
          feed_type: feedCat === "FISH" ? "Fish Feed" : "Poultry Feed",
          target_type: feedCat,
          bag_weight_kg: new Prisma.Decimal(bagWeight.toFixed(2)),
          user_id: userId,
        },
      });

      // 2. Revert old supplier payable & apply new supplier payable (clamped >= 0)
      const oldSupplier = await tx.suppliers.findUnique({ where: { id: existing.supplier_id } });
      if (oldSupplier) {
        const oldSuppBal = round2(parseFloat(oldSupplier.purchase_payable_amount || "0") || 0);
        await tx.suppliers.update({
          where: { id: oldSupplier.id },
          data: { purchase_payable_amount: round2(Math.max(0, oldSuppBal - oldDueDelta)).toFixed(2) },
        });
      }
      const refreshedNewSupp = await tx.suppliers.findUnique({ where: { id: suppId } });
      const newSuppBalBefore = round2(parseFloat(refreshedNewSupp?.purchase_payable_amount || "0") || 0);
      const newSuppBalAfter = round2(Math.max(0, newSuppBalBefore + newDueDelta));
      await tx.suppliers.update({
        where: { id: suppId },
        data: { purchase_payable_amount: newSuppBalAfter.toFixed(2) },
      });

      // 3. Update purchases & purchase_order_details
      await tx.purchases.update({
        where: { id: existing.id },
        data: {
          supplier_id: suppId,
          referance_no: `${catBangla} (${unitDisplay})${carryoverAmt > 0 ? ` • ডিম ক্রেডিট -৳${carryoverAmt}` : ""}`,
          grand_subtotal: newTotalBill.toFixed(2),
          paid_amount: newEffectivePaid.toFixed(2),
          due_amount: newEffectiveDue.toFixed(2),
          purchase_payable_amount: newSuppBalAfter.toFixed(2),
          date: newDate,
        },
      });

      if (oldDetail) {
        await tx.purchase_order_details.update({
          where: { id: oldDetail.id },
          data: {
            product_id: targetProduct.id,
            quantity: newBags.toFixed(3),
            cost_price: newCostPerBag.toFixed(2),
            subtotal: newTotalBill.toFixed(2),
          },
        });
      }

      // 4. Sync PURCHASE party_ledger_entries & keep carryover entry balanced (debit == credit)
      const ledgerRow = await tx.party_ledger_entries.findFirst({
        where: {
          reference_no: existing.purchase_id,
          reference_type: "PURCHASE",
        },
      });
      if (ledgerRow) {
        await tx.party_ledger_entries.update({
          where: { id: ledgerRow.id },
          data: {
            supplier_id: suppId,
            credit: new Prisma.Decimal(newTotalBill.toFixed(2)),
            debit: new Prisma.Decimal(newEffectivePaid.toFixed(2)),
            balance: new Prisma.Decimal(newSuppBalAfter.toFixed(2)),
            date: newDate,
            note: `${catBangla} ক্রয়: ${unitDisplay} @ ৳${newCostPerBag}/বস্তা (নগদ: ৳${newCashPaid}${carryoverAmt > 0 ? `, পূর্বের ডিম পাওনা কর্তন: ৳${carryoverAmt}` : ""})`,
          },
        });
      }
      if (carryoverRow) {
        await tx.party_ledger_entries.update({
          where: { id: carryoverRow.id },
          data: {
            supplier_id: suppId,
            debit: new Prisma.Decimal(carryoverAmt.toFixed(2)),
            credit: new Prisma.Decimal(carryoverAmt.toFixed(2)),
            balance: new Prisma.Decimal(newSuppBalAfter.toFixed(2)),
            date: newDate,
          },
        });
      }

      // 5. Sync purchase_payment_details (separate Cash vs Egg Credit Carryover) & financial_transactions
      await tx.purchase_payment_details.deleteMany({
        where: { purchases_id: existing.id },
      });
      if (newCashPaid > 0) {
        await tx.purchase_payment_details.create({
          data: {
            purchases_id: existing.id,
            purchase_order_details_id: oldDetail?.id || null,
            paid_amount: new Prisma.Decimal(Math.min(newTotalBill, newCashPaid).toFixed(2)),
            discount_amount: new Prisma.Decimal("0.00"),
            payment_method: payment_method || "Cash",
            payment_status: newEffectiveDue <= 0 ? "Paid" : "Partial",
            purchase_due_collection_date: newDate,
            user_id: userId,
          },
        });
      }
      if (carryoverAmt > 0) {
        await tx.purchase_payment_details.create({
          data: {
            purchases_id: existing.id,
            purchase_order_details_id: oldDetail?.id || null,
            paid_amount: new Prisma.Decimal(carryoverAmt.toFixed(2)),
            discount_amount: new Prisma.Decimal("0.00"),
            payment_method: "Egg Credit Carryover",
            payment_status: newEffectiveDue <= 0 ? "Paid" : "Partial",
            purchase_due_collection_date: newDate,
            user_id: userId,
          },
        });
      }

      await reverseAndDeleteFinancialTransactions(tx, {
        reference_no: existing.purchase_id,
        reference_type: { in: ["PURCHASE_PAYMENT", "REFUND_RECEIVED"] },
      });

      if (newCashPaid > 0) {
        const finAcc = await getAccountByPaymentMethod(payment_method || "Cash", tx);
        if (!finAcc) {
          throw new Error("পরিশোধের আর্থিক অ্যাকাউন্ট পাওয়া যায়নি");
        }
        await recordFinancialTransaction(
          {
            accountId: finAcc.id,
            transactionType: "OUTFLOW",
            amount: newCashPaid,
            referenceType: "PURCHASE_PAYMENT",
            referenceId: existing.id,
            referenceNo: existing.purchase_id,
            date: newDate,
            note: `ফিড ক্রয় পরিশোধ সম্পাদনা (${newSupplier.name} - ${payment_method || "Cash"})`,
            userId: authResult.user.id,
            allowOverdraft: true,
          },
          tx
        );
      }

      return {
        id: Number(existing.id),
        purchase_id: existing.purchase_id,
        supplier_name: newSupplier.name,
        bags: newBags,
        total_bill: newTotalBill,
      };
    });

    try {
      await recordActivity({
        userId: authResult.user.id,
        action: "UPDATE",
        module: "FEED",
        entityId: String(id),
        description: `Updated feed stock #${updatedResult.purchase_id} (${updatedResult.supplier_name}): ${updatedResult.bags.toFixed(2)} bags, Bill: ৳${updatedResult.total_bill}`,
        req,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "ফিড স্টক ও চুক্তির তথ্য সফলভাবে হালনাগাদ করা হয়েছে!",
      data: updatedResult,
    });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : "";
    if (errMsg === "NOT_FOUND") {
      return NextResponse.json({ status: "fail", message: "ফিড ক্রয় রেকর্ড পাওয়া যায়নি" }, { status: 404 });
    }
    console.error("Feed Stock PUT Error:", error);
    return NextResponse.json(
      { status: "fail", message: errMsg || "ফিড স্টক হালনাগাদ করতে ব্যর্থ হয়েছে" },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Delete a Feed Stock Purchase Entry (blocks deletion if egg exchange exists under it!)
 */
export async function DELETE(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const purchaseId = parsePositiveIntId(id);
    if (!purchaseId) {
      return NextResponse.json({ status: "fail", message: "সঠিক ফিড এন্ট্রি আইডি আবশ্যক" }, { status: 400 });
    }

    const deletedMeta = await prisma.$transaction(async (tx) => {
      const lockedPurchases = await tx.$queryRaw<
        Array<{
          id: bigint;
          purchase_id: string;
          supplier_id: bigint;
          grand_subtotal: string | null;
          paid_amount: string | null;
          date: Date | null;
        }>
      >`SELECT id, purchase_id, supplier_id, grand_subtotal, paid_amount, date FROM purchases WHERE id = ${purchaseId} FOR UPDATE`;
      const existing = lockedPurchases[0];
      if (!existing) {
        throw new Error("NOT_FOUND");
      }

      const supplier = await tx.suppliers.findUnique({ where: { id: existing.supplier_id } });
      await tx.$queryRaw`SELECT id FROM suppliers WHERE id = ${existing.supplier_id} FOR UPDATE`;

      // Lock-safe check for linked egg exchange entries inside transaction
      const contractMonth = existing.date ? getMonthKey(existing.date) : "";
      const supplierEggExchanges = await tx.party_ledger_entries.findMany({
        where: {
          party_type: "SUPPLIER",
          supplier_id: existing.supplier_id,
          reference_type: "FEED_EGG_EXCHANGE",
        },
        select: { id: true, date: true, note: true },
      });

      const hasLinkedEggExchange = supplierEggExchanges.some((e) => {
        if (!contractMonth) return true;
        const m = e.note?.match(/"month":"(\d{4}-\d{2})"/);
        const entryMonth = m ? m[1] : e.date ? getMonthKey(e.date) : "";
        return entryMonth === contractMonth;
      });

      const otherFeedCount = await tx.purchases.count({
        where: {
          supplier_id: existing.supplier_id,
          purchase_id: { startsWith: "FEED-" },
          id: { not: existing.id },
        },
      });

      if (hasLinkedEggExchange || (otherFeedCount === 0 && supplierEggExchanges.length > 0)) {
        throw new Error("LINKED_EGG_EXCHANGE");
      }

      const purchaseDetails = await tx.purchase_order_details.findMany({
        where: { purchase_id: existing.id },
        orderBy: { product_id: "asc" },
      });

      // 1. Revert product stock under FOR UPDATE lock
      for (const detail of purchaseDetails) {
        const boughtBags = parseFloat(detail.quantity || "0") || 0;
        if (boughtBags > 0 && detail.product_id) {
          const lockedProds = await tx.$queryRaw<
            Array<{ id: bigint; product_name: string; quantity: string | null }>
          >`SELECT id, product_name, quantity FROM products WHERE id = ${detail.product_id} FOR UPDATE`;
          const prod = lockedProds[0];
          if (prod) {
            const curQty = parseFloat(prod.quantity || "0") || 0;
            if (boughtBags > curQty + 0.0005) {
              throw new Error(
                `Insufficient stock to revert feed purchase for "${prod.product_name}". Current stock: ${curQty}, Purchase Qty: ${boughtBags}`
              );
            }
            await tx.products.update({
              where: { id: prod.id },
              data: { quantity: Math.max(0, curQty - boughtBags).toFixed(3) },
            });
          }
        }
      }

      // 2. Revert supplier payable amount cleanly (never negative)
      const oldBill = round2(parseFloat(existing.grand_subtotal || "0") || 0);
      const oldPaid = round2(parseFloat(existing.paid_amount || "0") || 0);
      const oldDueDelta = round2(oldBill - oldPaid);
      const refreshedSupp = await tx.suppliers.findUnique({ where: { id: existing.supplier_id } });
      if (refreshedSupp) {
        const curPayable = round2(parseFloat(refreshedSupp.purchase_payable_amount || "0") || 0);
        await tx.suppliers.update({
          where: { id: refreshedSupp.id },
          data: { purchase_payable_amount: round2(Math.max(0, curPayable - oldDueDelta)).toFixed(2) },
        });
      }

      // 3. Revert financial account outflow & later balance_after snapshots
      await reverseAndDeleteFinancialTransactions(tx, {
        reference_no: existing.purchase_id,
      });

      // 4. Clean up stock_movements, party_ledger_entries, payment_details, order_details, and purchase
      await tx.stock_movements.deleteMany({
        where: { reference_no: existing.purchase_id },
      });
      await tx.party_ledger_entries.deleteMany({
        where: {
          OR: [
            { reference_no: existing.purchase_id },
            { reference_type: "FEED_EGG_CARRYOVER", reference_id: existing.id },
          ],
        },
      });
      await tx.purchase_payment_details.deleteMany({
        where: { purchases_id: existing.id },
      });
      await tx.purchase_order_details.deleteMany({
        where: { purchase_id: existing.id },
      });
      await tx.purchases.delete({
        where: { id: existing.id },
      });

      return {
        purchaseNo: existing.purchase_id,
        supplierName: supplier?.name || "Supplier",
      };
    });

    try {
      await recordActivity({
        userId: authResult.user.id,
        action: "DELETE",
        module: "FEED",
        entityId: String(id),
        description: `Deleted feed purchase #${deletedMeta.purchaseNo} (${deletedMeta.supplierName})`,
        req,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "ফিড স্টক ও চুক্তি সফলভাবে মুছে ফেলা হয়েছে!",
    });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : "";
    if (errMsg === "NOT_FOUND") {
      return NextResponse.json({ status: "fail", message: "ফিড ক্রয় রেকর্ড পাওয়া যায়নি" }, { status: 404 });
    }
    if (errMsg === "LINKED_EGG_EXCHANGE") {
      return NextResponse.json(
        {
          status: "fail",
          message:
            "এই ফিড ক্রয়/চুক্তির অধীনে ডিম বিনিময় এন্ট্রি বিদ্যমান থাকায় এটি মুছে ফেলা যাবে না! প্রথমে সংশ্লিষ্ট ডিম বিনিময় এন্ট্রি মুছে ফেলুন।",
        },
        { status: 400 }
      );
    }
    console.error("Feed Stock DELETE Error:", error);
    return NextResponse.json(
      { status: "fail", message: errMsg || "মুছে ফেলা যায়নি" },
      { status: 500 }
    );
  }
}
