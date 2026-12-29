import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  recordInternalFeedIssue,
  updateInternalFeedIssue,
  deleteInternalFeedIssue,
  getFeedStockAndProfitability,
} from "@/lib/feed-service";
import {
  parseFinitePositive,
  parsePositiveIntId,
  toDhakaDateString,
} from "@/lib/financial-service";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const report = await getFeedStockAndProfitability();
    const [feedProducts, feedPurchases, feedInwardMoves, feedOutwardIssues] = await Promise.all([
      prisma.products.findMany({
        where: {
          status: "active",
          OR: [
            { feed_products: { isNot: null } },
            { product_name: { contains: "Feed" } },
            { product_name: { contains: "ফিড" } },
            { product_name: { contains: "খাবার" } },
          ],
        },
        select: {
          id: true,
          product_name: true,
          quantity: true,
          cost_price: true,
          feed_products: {
            select: {
              bag_weight_kg: true,
              feed_type: true,
              target_type: true,
            },
          },
        },
        orderBy: { id: "desc" },
        take: 50,
      }),
      prisma.purchases.findMany({
        where: {
          OR: [
            { purchase_id: { startsWith: "FEED-" } },
            {
              purchase_order_details: {
                some: {
                  products: {
                    feed_products: { isNot: null },
                  },
                },
              },
            },
          ],
        },
        include: {
          suppliers: { select: { id: true, name: true, company: true, mobile: true } },
          purchase_order_details: {
            include: {
              products: {
                select: {
                  id: true,
                  product_name: true,
                  quantity: true,
                  cost_price: true,
                  feed_products: { select: { bag_weight_kg: true, target_type: true } },
                },
              },
            },
          },
          purchase_payment_details: {
            select: { payment_method: true },
          },
        },
        orderBy: { id: "desc" },
      }),
      prisma.stock_movements.findMany({
        where: {
          movement_type: "PURCHASE_INWARD",
          reference_no: { startsWith: "FEED-" },
        },
        select: { reference_no: true, note: true },
      }),
      prisma.internal_feed_issues.findMany({
        select: {
          id: true,
          product_id: true,
          destination_type: true,
          bags: true,
          note: true,
        },
      }),
    ]);

    const moveNoteByRef = new Map<string, string>();
    for (const m of feedInwardMoves) {
      if (m.reference_no && m.note) moveNoteByRef.set(m.reference_no, m.note);
    }

    // Track feeding deductions per (supplier_id:target_type) when tagged, plus untagged fallback pool per target_type
    const taggedIssuedByKey = new Map<string, number>();
    const untaggedIssuedByCat = new Map<string, number>();

    for (const iss of feedOutwardIssues) {
      const bagsNum = Number(iss.bags || 0);
      if (bagsNum <= 0) continue;
      const cat = iss.destination_type === "FISH_POND" ? "FISH" : "POULTRY";
      const suppMatch = (iss.note || "").match(/\[FEED_SUPP:(\d+)\]/);
      if (suppMatch) {
        const key = `${parseInt(suppMatch[1], 10)}:${cat}`;
        taggedIssuedByKey.set(key, Number(((taggedIssuedByKey.get(key) || 0) + bagsNum).toFixed(3)));
      } else {
        untaggedIssuedByCat.set(cat, Number(((untaggedIssuedByCat.get(cat) || 0) + bagsNum).toFixed(3)));
      }
    }

    // Consolidate feed purchases by (supplier_id, target_type) so same supplier + category merges into 1 row
    // Leftover bags from earlier purchases merge automatically with new purchases!
    const groupMap = new Map<
      string,
      {
        key: string;
        latest_id: number;
        latest_purchase_id: string;
        latest_date: string;
        supplier_id: number;
        supplier_name: string;
        supplier_company: string;
        supplier_mobile: string;
        product_id: number;
        product_name: string;
        target_type: "POULTRY" | "FISH";
        bought_bags: number;
        bought_kg: number;
        total_bill: number;
        paid_amount: number;
        due_amount: number;
        latest_bag_weight: number;
        latest_payment_method: string;
        purchases_list: Array<{
          id: number;
          purchase_id: string;
          date: string;
          bought_bags: number;
          bag_weight_kg: number;
          cost_price: number;
          total_bill: number;
          paid_amount: number;
          payment_method: string;
          note: string;
        }>;
      }
    >();

    // Process oldest -> newest so latest metadata stays on top and purchases_list is newest-first
    const chronologicalPurchases = [...feedPurchases].reverse();
    for (const p of chronologicalPurchases) {
      const detail = p.purchase_order_details[0];
      const prod = detail?.products;
      const boughtBags = detail ? parseFloat(detail.quantity || "0") || 0 : 0;
      const bill = parseFloat(p.grand_subtotal || "0") || 0;
      const costPerBag = detail
        ? parseFloat(detail.cost_price || "0") || 0
        : boughtBags > 0
        ? bill / boughtBags
        : 0;

      const moveNote = moveNoteByRef.get(p.purchase_id) || "";
      let bagWeightKg = prod?.feed_products?.bag_weight_kg
        ? Number(prod.feed_products.bag_weight_kg)
        : 50;
      const kgBagMatch = moveNote.match(/\(([\d.]+)\s*কেজি\s*\/\s*([\d.]+)\s*বস্তা\)/);
      if (kgBagMatch) {
        const parsedKg = parseFloat(kgBagMatch[1]);
        const parsedBags = parseFloat(kgBagMatch[2]);
        if (parsedKg > 0 && parsedBags > 0) {
          bagWeightKg = Number((parsedKg / parsedBags).toFixed(2));
        }
      }

      const isFish =
        prod?.feed_products?.target_type === "FISH" ||
        (p.referance_no || "").includes("মাছ") ||
        (prod?.product_name || "").includes("মাছ") ||
        (prod?.product_name || "").toLowerCase().includes("fish");
      const targetType: "POULTRY" | "FISH" = isFish ? "FISH" : "POULTRY";
      const sId = Number(p.supplier_id);
      const key = `${sId}:${targetType}`;
      const dateStr = p.date ? toDhakaDateString(p.date) : "";

      let userNote = "";
      if (moveNote && moveNote.includes(" | সাপ্লায়ার:")) {
        userNote = moveNote.split(" | সাপ্লায়ার:")[0].trim();
      }

      const existing = groupMap.get(key) || {
        key,
        latest_id: Number(p.id),
        latest_purchase_id: p.purchase_id,
        latest_date: dateStr,
        supplier_id: sId,
        supplier_name: p.suppliers?.name || "অজানা সরবরাহকারী",
        supplier_company: p.suppliers?.company || "",
        supplier_mobile: p.suppliers?.mobile || "",
        product_id: prod ? Number(prod.id) : 0,
        product_name: prod?.product_name || (isFish ? "মাছের ফিড" : "মুরগির ফিড"),
        target_type: targetType,
        bought_bags: 0,
        bought_kg: 0,
        total_bill: 0,
        paid_amount: 0,
        due_amount: 0,
        latest_bag_weight: bagWeightKg,
        latest_payment_method: p.purchase_payment_details?.[0]?.payment_method || "Cash",
        purchases_list: [],
      };

      existing.latest_id = Number(p.id);
      existing.latest_purchase_id = p.purchase_id;
      existing.latest_date = dateStr;
      if (prod?.id) existing.product_id = Number(prod.id);
      existing.bought_bags = Number((existing.bought_bags + boughtBags).toFixed(2));
      existing.bought_kg = Number((existing.bought_kg + boughtBags * bagWeightKg).toFixed(2));
      existing.total_bill = Number((existing.total_bill + bill).toFixed(2));
      existing.paid_amount = Number((existing.paid_amount + (parseFloat(p.paid_amount || "0") || 0)).toFixed(2));
      existing.due_amount = Number((existing.due_amount + (parseFloat(p.due_amount || "0") || 0)).toFixed(2));
      existing.latest_bag_weight = bagWeightKg;
      existing.latest_payment_method = p.purchase_payment_details?.[0]?.payment_method || "Cash";
      existing.purchases_list.unshift({
        id: Number(p.id),
        purchase_id: p.purchase_id,
        date: dateStr,
        bought_bags: Number(boughtBags.toFixed(2)),
        bag_weight_kg: bagWeightKg,
        cost_price: Number(costPerBag.toFixed(2)),
        total_bill: Number(bill.toFixed(2)),
        paid_amount: parseFloat(p.paid_amount || "0") || 0,
        payment_method: p.purchase_payment_details?.[0]?.payment_method || "Cash",
        note: userNote,
      });

      groupMap.set(key, existing);
    }

    // Apply tagged deductions directly to each supplier+category pool, then FIFO allocate untagged legacy issues
    const groupsChrono = Array.from(groupMap.values()).sort((a, b) => a.latest_id - b.latest_id);
    const untaggedPool = new Map<string, number>(untaggedIssuedByCat);

    const feedStockEntries = groupsChrono
      .map((grp) => {
        const directIssued = taggedIssuedByKey.get(grp.key) || 0;
        const remAfterDirect = Math.max(0, Number((grp.bought_bags - directIssued).toFixed(2)));

        const legacyPool = untaggedPool.get(grp.target_type) || 0;
        const legacyDeduct = Math.min(remAfterDirect, legacyPool);
        untaggedPool.set(grp.target_type, Math.max(0, Number((legacyPool - legacyDeduct).toFixed(2))));

        const totalIssued = Number((directIssued + legacyDeduct).toFixed(2));
        const remainingBags = Math.max(0, Number((grp.bought_bags - totalIssued).toFixed(2)));
        const avgBagWeight =
          grp.bought_bags > 0
            ? Number((grp.bought_kg / grp.bought_bags).toFixed(2))
            : grp.latest_bag_weight;
        const remainingKg = Number((remainingBags * avgBagWeight).toFixed(2));
        const weightedCostPerBag =
          grp.bought_bags > 0 ? Number((grp.total_bill / grp.bought_bags).toFixed(2)) : 0;
        const dynamicCostPerKg =
          grp.bought_kg > 0 ? Number((grp.total_bill / grp.bought_kg).toFixed(2)) : 0;

        return {
          id: grp.latest_id,
          purchase_id:
            grp.purchases_list.length > 1
              ? `${grp.purchases_list.length}টি ক্রয় চালান`
              : grp.latest_purchase_id,
          date: grp.latest_date,
          supplier_id: grp.supplier_id,
          supplier_name: grp.supplier_name,
          supplier_company: grp.supplier_company,
          supplier_mobile: grp.supplier_mobile,
          product_id: grp.product_id,
          product_name: grp.product_name,
          target_type: grp.target_type,
          bag_weight_kg: avgBagWeight,
          bought_bags: grp.bought_bags,
          bought_kg: grp.bought_kg,
          issued_bags: totalIssued,
          remaining_bags: remainingBags,
          remaining_kg: remainingKg,
          cost_price: weightedCostPerBag,
          cost_per_kg: dynamicCostPerKg,
          total_bill: grp.total_bill,
          paid_amount: grp.paid_amount,
          due_amount: grp.due_amount,
          payment_method: grp.latest_payment_method,
          note: grp.purchases_list[0]?.note || "",
          purchase_count: grp.purchases_list.length,
          purchases_list: grp.purchases_list,
        };
      })
      .sort((a, b) => b.id - a.id);

    return NextResponse.json({
      status: "success",
      data: {
        ...report,
        feed_stock_entries: feedStockEntries,
        feed_products: feedProducts.map((p) => ({
          id: Number(p.id),
          product_name: p.product_name,
          quantity: parseFloat(p.quantity || "0"),
          cost_price: parseFloat(p.cost_price || "0"),
          bag_weight_kg: p.feed_products?.bag_weight_kg ? Number(p.feed_products.bag_weight_kg) : 50,
          target_type: p.feed_products?.target_type || "POULTRY",
        })),
      },
    });
  } catch (error: unknown) {
    console.error("Internal Feed Issues GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: error instanceof Error ? error.message : "Failed to load feed issue records" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const {
      product_id,
      supplier_id,
      feeding_time,
      destination_type,
      destination_id,
      batch_id,
      destination_name,
      bags,
      bag_weight_kg,
      date,
      note,
    } = body;

    const prodId = parsePositiveIntId(product_id);
    const bagsNum = parseFinitePositive(bags);
    const bagWeightNum =
      bag_weight_kg !== undefined && bag_weight_kg !== null && bag_weight_kg !== ""
        ? parseFinitePositive(bag_weight_kg)
        : 50;

    if (!prodId || bagsNum === null || !destination_name || !String(destination_name).trim()) {
      return NextResponse.json(
        {
          status: "fail",
          message: "Product, valid positive bag quantity, and destination name are required!",
        },
        { status: 400 }
      );
    }
    if (bagWeightNum === null) {
      return NextResponse.json(
        { status: "fail", message: "বস্তার ওজন (কেজি) অবশ্যই ০-এর বেশি হতে হবে" },
        { status: 400 }
      );
    }
    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "Invalid issue date" }, { status: 400 });
    }
    const parsedDestId =
      destination_id !== undefined && destination_id !== null && destination_id !== ""
        ? parsePositiveIntId(destination_id)
        : null;
    if (destination_id !== undefined && destination_id !== null && destination_id !== "" && !parsedDestId) {
      return NextResponse.json({ status: "fail", message: "Invalid destination ID" }, { status: 400 });
    }
    const parsedBatchId =
      batch_id !== undefined && batch_id !== null && batch_id !== ""
        ? parsePositiveIntId(batch_id)
        : null;
    if (batch_id !== undefined && batch_id !== null && batch_id !== "" && !parsedBatchId) {
      return NextResponse.json({ status: "fail", message: "Invalid fish batch ID" }, { status: 400 });
    }

    const destTypeNormalized: "POULTRY_FARM" | "FISH_POND" | "FISH_BATCH" =
      destination_type === "FISH_BATCH"
        ? "FISH_BATCH"
        : destination_type === "FISH_POND"
        ? "FISH_POND"
        : "POULTRY_FARM";
    const catTag = destTypeNormalized === "POULTRY_FARM" ? "POULTRY" : "FISH";
    const taggedNote = [
      note ? String(note).trim() : "",
      feeding_time ? `[TIME:${String(feeding_time).trim()}]` : "",
      supplier_id ? `[FEED_SUPP:${Number(supplier_id)}][FEED_CAT:${catTag}]` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const result = await recordInternalFeedIssue({
      productId: prodId,
      destinationType: destTypeNormalized,
      destinationId: parsedDestId,
      batchId: parsedBatchId,
      destinationName: String(destination_name).trim(),
      bags: bagsNum,
      bagWeightKg: bagWeightNum,
      date: date ? new Date(date) : new Date(),
      note: taggedNote || undefined,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "ISSUE",
        module: "Feed Management",
        entityId: result.issueCode,
        description: `Issued ${result.bagsIssued} bags of feed (${result.totalKg} kg, cost: ৳ ${result.totalCostAllocated.toLocaleString()}) to ${result.destinationName}`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "Internal feed issue recorded successfully. Transferred to destination.",
      data: {
        issue_no: result.issueCode,
        bags_issued: result.bagsIssued,
        total_kg: result.totalKg,
        cost_transferred: result.totalCostAllocated,
        remaining_stock: result.remainingFeedStock,
        destination: result.destinationName,
      },
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    const status = err?.statusCode || (err?.message?.includes("Insufficient stock") ? 400 : 500);
    console.error("Internal Feed Issue POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to issue feed" },
      { status }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    const body = await req.json();
    const {
      id,
      product_id,
      supplier_id,
      feeding_time,
      destination_type,
      destination_id,
      batch_id,
      destination_name,
      bags,
      bag_weight_kg,
      date,
      note,
    } = body;

    const issueId = parsePositiveIntId(id);
    if (!issueId) {
      return NextResponse.json({ status: "fail", message: "সঠিক রেকর্ড আইডি আবশ্যক" }, { status: 400 });
    }

    let parsedBags: number | undefined;
    if (bags !== undefined) {
      const validBags = parseFinitePositive(bags);
      if (validBags === null) {
        return NextResponse.json(
          { status: "fail", message: "বস্তার পরিমাণ অবশ্যই ০-এর বেশি হতে হবে" },
          { status: 400 }
        );
      }
      parsedBags = validBags;
    }

    let parsedBagWeight: number | undefined;
    if (bag_weight_kg !== undefined && bag_weight_kg !== null && bag_weight_kg !== "") {
      const validW = parseFinitePositive(bag_weight_kg);
      if (validW === null) {
        return NextResponse.json(
          { status: "fail", message: "বস্তার ওজন (কেজি) অবশ্যই ০-এর বেশি হতে হবে" },
          { status: 400 }
        );
      }
      parsedBagWeight = validW;
    }

    if (date && isNaN(new Date(date).getTime())) {
      return NextResponse.json({ status: "fail", message: "Invalid issue date" }, { status: 400 });
    }

    let parsedProdId: bigint | undefined;
    if (product_id !== undefined && product_id !== null && product_id !== "") {
      const validProd = parsePositiveIntId(product_id);
      if (!validProd) {
        return NextResponse.json({ status: "fail", message: "Invalid product ID" }, { status: 400 });
      }
      parsedProdId = validProd;
    }

    let parsedDestId: bigint | null | undefined;
    if (destination_id !== undefined) {
      if (destination_id === null || destination_id === "") {
        parsedDestId = null;
      } else {
        const validDest = parsePositiveIntId(destination_id);
        if (!validDest) {
          return NextResponse.json({ status: "fail", message: "Invalid destination ID" }, { status: 400 });
        }
        parsedDestId = validDest;
      }
    }

    let parsedBatchId: bigint | null | undefined;
    if (batch_id !== undefined) {
      if (batch_id === null || batch_id === "") {
        parsedBatchId = null;
      } else {
        const validBatch = parsePositiveIntId(batch_id);
        if (!validBatch) {
          return NextResponse.json({ status: "fail", message: "Invalid fish batch ID" }, { status: 400 });
        }
        parsedBatchId = validBatch;
      }
    }

    const existingForNote = await prisma.internal_feed_issues.findUnique({
      where: { id: issueId },
      select: { note: true, destination_type: true },
    });
    const destTypeNormalized: "POULTRY_FARM" | "FISH_POND" | "FISH_BATCH" | undefined =
      destination_type === "FISH_BATCH"
        ? "FISH_BATCH"
        : destination_type === "FISH_POND"
        ? "FISH_POND"
        : destination_type === "POULTRY_FARM"
        ? "POULTRY_FARM"
        : undefined;
    const effectiveCat =
      (destTypeNormalized || existingForNote?.destination_type || "POULTRY_FARM") === "POULTRY_FARM"
        ? "POULTRY"
        : "FISH";
    const existingSuppMatch = (existingForNote?.note || "").match(/\[FEED_SUPP:(\d+)\]/);
    const effectiveSuppId = supplier_id
      ? Number(supplier_id)
      : existingSuppMatch
      ? parseInt(existingSuppMatch[1], 10)
      : null;

    let composedNote: string | undefined;
    if (note !== undefined || feeding_time !== undefined || supplier_id !== undefined) {
      const baseNote = (
        note !== undefined ? String(note) : existingForNote?.note || ""
      )
        .replace(/\[FEED_SUPP:\d+\]|\[FEED_CAT:[A-Z]+\]|\[TIME:[^\]]+\]/g, "")
        .trim();
      composedNote = [
        baseNote,
        feeding_time ? `[TIME:${String(feeding_time).trim()}]` : "",
        effectiveSuppId ? `[FEED_SUPP:${effectiveSuppId}][FEED_CAT:${effectiveCat}]` : "",
      ]
        .filter(Boolean)
        .join(" ");
    }

    await updateInternalFeedIssue({
      id: issueId,
      productId: parsedProdId,
      destinationType: destTypeNormalized,
      destinationId: parsedDestId,
      batchId: parsedBatchId,
      destinationName: destination_name !== undefined ? String(destination_name).trim() : undefined,
      bags: parsedBags,
      bagWeightKg: parsedBagWeight,
      date: date ? new Date(date) : undefined,
      note: composedNote,
      userId: authResult.user.id,
    });

    return NextResponse.json({
      status: "success",
      message: "খাবার প্রদানের রেকর্ড সফলভাবে আপডেট করা হয়েছে",
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    const status = err?.statusCode || (err?.message?.includes("Insufficient stock") ? 400 : 500);
    console.error("Internal Feed Issue PUT Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "রেকর্ড আপডেট করতে ব্যর্থ হয়েছে" },
      { status }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const issueId = parsePositiveIntId(id);
    if (!issueId) {
      return NextResponse.json(
        { status: "fail", message: "Valid Issue ID is required" },
        { status: 400 }
      );
    }

    const res = await deleteInternalFeedIssue(issueId, authResult.user.id);

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "CANCEL",
        module: "Feed Management",
        entityId: String(issueId),
        description: `Cancelled internal feed issue #${issueId} (${res.issueNo}) and restored ${res.restoredBags} bags to stock`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "হস্তান্তর রেকর্ড সফলভাবে বাতিল ও ফিড স্টক ফেরত দেওয়া হয়েছে",
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    const status = err?.statusCode || 500;
    console.error("Internal Feed Issue DELETE Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to delete issue record" },
      { status }
    );
  }
}


