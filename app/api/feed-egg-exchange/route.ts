import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getErrorMessage } from "@/lib/error-utils";
import { requireAuth } from "@/lib/auth";
import { isAdminRole } from "@/lib/roles";
import {
  getSupplierFeedEggBarterSummary,
  recordFeedEggExchange,
  updateFeedEggExchange,
  deleteFeedEggExchange,
  recordExcessEggCashSettlement,
  parseTaggedMeta,
  getMonthKey,
  getTodayDhakaDateStr,
  EggBarterUnit,
  EggExchangeMeta,
  EggSettlementMeta,
} from "@/lib/feed-egg-barter-service";
import { getEggPerformanceAndProfitability } from "@/lib/egg-service";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const role = String(authResult.user.role || "").toLowerCase();
    const perms = (authResult.user.permissions || {}) as Record<string, boolean>;
    if (!isAdminRole(role) && role !== "manager" && !perms.feed_egg_exchange && !perms.stock_feed) {
      return NextResponse.json(
        { status: "fail", message: "Forbidden: Missing feed-egg-exchange or stock_feed permission." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const supplierIdParam = searchParams.get("supplier_id");
    const monthParam = searchParams.get("month") || getMonthKey(new Date());

    const [suppliers, eggData] = await Promise.all([
      prisma.suppliers.findMany({
        orderBy: { id: "desc" },
        select: {
          id: true,
          supplier_id: true,
          name: true,
          company: true,
          mobile: true,
          purchase_payable_amount: true,
        },
      }),
      getEggPerformanceAndProfitability(),
    ]);

    const supplierIdNum =
      supplierIdParam && supplierIdParam !== "all" && !isNaN(Number(supplierIdParam))
        ? Number(supplierIdParam)
        : null;

    // Fetch supplier overviews (for selected supplier or all suppliers with activity)
    const supplierOverviews = await Promise.all(
      suppliers.map((s) => getSupplierFeedEggBarterSummary(s.id, monthParam))
    );
    const validOverviews = supplierOverviews.filter((x): x is NonNullable<typeof x> => x !== null);

    let overview = null;
    if (supplierIdNum) {
      overview = validOverviews.find((o) => o.supplier_id === supplierIdNum) || null;
    } else {
      // Aggregate across all suppliers
      const totalExcessTaka = validOverviews.reduce((s, o) => s + o.available_excess_taka, 0);
      const totalExcessEggs = validOverviews.reduce((s, o) => s + o.available_excess_eggs, 0);
      overview = {
        supplier_id: 0,
        supplier_name: "সকল সরবরাহকারী",
        supplier_company: "",
        supplier_mobile: "",
        month: monthParam,
        month_feed_bags: Number(validOverviews.reduce((s, o) => s + o.month_feed_bags, 0).toFixed(2)),
        month_feed_bill: Number(validOverviews.reduce((s, o) => s + o.month_feed_bill, 0).toFixed(2)),
        month_feed_cash_paid: Number(validOverviews.reduce((s, o) => s + o.month_feed_cash_paid, 0).toFixed(2)),
        month_egg_pieces: validOverviews.reduce((s, o) => s + o.month_egg_pieces, 0),
        month_egg_value: Number(validOverviews.reduce((s, o) => s + o.month_egg_value, 0).toFixed(2)),
        month_remaining_due: Number(validOverviews.reduce((s, o) => s + o.month_remaining_due, 0).toFixed(2)),
        total_feed_bags: Number(validOverviews.reduce((s, o) => s + o.total_feed_bags, 0).toFixed(2)),
        total_feed_bill: Number(validOverviews.reduce((s, o) => s + o.total_feed_bill, 0).toFixed(2)),
        total_feed_cash_paid: Number(validOverviews.reduce((s, o) => s + o.total_feed_cash_paid, 0).toFixed(2)),
        total_egg_pieces: validOverviews.reduce((s, o) => s + o.total_egg_pieces, 0),
        total_egg_value: Number(validOverviews.reduce((s, o) => s + o.total_egg_value, 0).toFixed(2)),
        total_excess_cash_settled: Number(validOverviews.reduce((s, o) => s + o.total_excess_cash_settled, 0).toFixed(2)),
        net_remaining_due: Number(validOverviews.reduce((s, o) => s + o.net_remaining_due, 0).toFixed(2)),
        available_excess_taka: Number(totalExcessTaka.toFixed(2)),
        available_excess_eggs: totalExcessEggs,
        avg_egg_rate: 12,
      };
    }

    const whereLedger: Prisma.party_ledger_entriesWhereInput = {
      party_type: "SUPPLIER",
      reference_type: { in: ["FEED_EGG_EXCHANGE", "FEED_EGG_SETTLEMENT", "FEED_EGG_CARRYOVER"] },
      ...(supplierIdNum ? { supplier_id: BigInt(supplierIdNum) } : {}),
    };

    const [ledgerRows, feedPurchases] = await Promise.all([
      prisma.party_ledger_entries.findMany({
        where: whereLedger,
        include: {
          suppliers: { select: { id: true, name: true, company: true, mobile: true } },
        },
        orderBy: { id: "desc" },
        take: 300,
      }),
      prisma.purchases.findMany({
        where: {
          ...(supplierIdNum ? { supplier_id: BigInt(supplierIdNum) } : {}),
          OR: [
            { purchase_id: { startsWith: "FEED-" } },
            { referance_no: { contains: "ফিড" } },
            { referance_no: { contains: "Feed" } },
          ],
        },
        include: {
          suppliers: { select: { id: true, name: true, company: true, mobile: true } },
          purchase_order_details: {
            include: {
              products: {
                select: {
                  product_name: true,
                  feed_products: { select: { bag_weight_kg: true, target_type: true } },
                },
              },
            },
          },
          purchase_payment_details: { select: { payment_method: true } },
        },
        orderBy: { id: "desc" },
        take: 150,
      }),
    ]);

    const todayStr = getTodayDhakaDateStr();

    // Helper maps per supplier for running balance calculations
    const overviewBySupplier = new Map<number, (typeof validOverviews)[number]>();
    for (const o of validOverviews) {
      overviewBySupplier.set(o.supplier_id, o);
    }

    // Build chronological running balance per supplier for daily deliveries
    const rawDeliveries = ledgerRows
      .filter((r) => r.reference_type === "FEED_EGG_EXCHANGE")
      .map((r) => {
        const meta = parseTaggedMeta<EggExchangeMeta>(r.note, "EEX_META");
        const dateStr = r.date
          ? new Date(r.date).toISOString().split("T")[0]
          : r.created_at.toISOString().split("T")[0];
        return {
          id: Number(r.id),
          reference_no: r.reference_no || `EEX-${r.id}`,
          supplier_id: r.supplier_id ? Number(r.supplier_id) : 0,
          supplier_name: r.suppliers?.name || "N/A",
          supplier_company: r.suppliers?.company || "",
          supplier_mobile: r.suppliers?.mobile || "",
          date: dateStr,
          month: meta?.month || getMonthKey(dateStr),
          unit: (meta?.unit || "piece") as EggBarterUnit,
          qty: meta?.qty ?? 0,
          pieces: meta?.pieces ?? 0,
          rate: meta?.rate ?? 0,
          rate_per_piece: meta?.rate_per_piece ?? 0,
          total_value: Number(r.debit || 0),
          deducted_stock: meta?.deducted_stock ?? true,
          note: meta?.user_note || "",
          is_today: dateStr === todayStr,
        };
      });

    // Compute running totals chronologically (oldest -> newest) per supplier
    const chronologicalDeliveries = [...rawDeliveries].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.id - b.id;
    });

    const runningPaidBySupplier = new Map<number, number>();
    const runningStatsById = new Map<
      number,
      {
        supplier_total_receivable: number;
        today_paid: number;
        cumulative_paid: number;
        remaining_due: number;
        excess_credit: number;
      }
    >();

    for (const d of chronologicalDeliveries) {
      const ov = overviewBySupplier.get(d.supplier_id);
      const totalReceivable = ov
        ? Number(Math.max(0, ov.total_feed_bill - ov.total_feed_cash_paid).toFixed(2))
        : 0;
      const prevPaid = runningPaidBySupplier.get(d.supplier_id) || 0;
      const nextCumulative = Number((prevPaid + d.total_value).toFixed(2));
      runningPaidBySupplier.set(d.supplier_id, nextCumulative);

      const remDue = Number(Math.max(0, totalReceivable - nextCumulative).toFixed(2));
      const excessCredit = Number(Math.max(0, nextCumulative - totalReceivable).toFixed(2));

      runningStatsById.set(d.id, {
        supplier_total_receivable: totalReceivable,
        today_paid: d.total_value,
        cumulative_paid: nextCumulative,
        remaining_due: remDue,
        excess_credit: excessCredit,
      });
    }

    const dailyDeliveries = rawDeliveries.map((d) => {
      const stats = runningStatsById.get(d.id);
      return {
        ...d,
        supplier_total_receivable: stats?.supplier_total_receivable ?? 0,
        today_paid: stats?.today_paid ?? d.total_value,
        cumulative_paid: stats?.cumulative_paid ?? d.total_value,
        remaining_due: stats?.remaining_due ?? 0,
        excess_credit: stats?.excess_credit ?? 0,
      };
    });

    const formatMonthBn = (ym: string) => {
      const parts = ym.split("-");
      if (parts.length !== 2) return ym;
      const mNames = [
        "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
        "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
      ];
      const idx = parseInt(parts[1], 10) - 1;
      return `${mNames[idx] || parts[1]} ${parts[0]}`;
    };

    const settlements = ledgerRows
      .filter(
        (r) =>
          r.reference_type === "FEED_EGG_SETTLEMENT" ||
          r.reference_type === "FEED_EGG_CARRYOVER"
      )
      .map((r) => {
        const meta = parseTaggedMeta<EggSettlementMeta>(r.note, "EES_META");
        const dateStr = r.date
          ? new Date(r.date).toISOString().split("T")[0]
          : r.created_at.toISOString().split("T")[0];
        const mKey = meta?.month || getMonthKey(dateStr);
        const payMethod =
          r.reference_type === "FEED_EGG_CARRYOVER"
            ? "পরবর্তী ফিডে সমন্বয়"
            : meta?.payment_method || "Cash";
        const userNote = meta?.user_note || "";
        const dynamicDescription =
          r.reference_type === "FEED_EGG_CARRYOVER"
            ? `${formatMonthBn(mKey)} মাসের নতুন ফিড হিসাবের (${r.reference_no || ""}) সাথে পূর্বের অতিরিক্ত পাওনা সমন্বয় করা হয়েছে${userNote ? ` — ${userNote}` : ""}`
            : `সরবরাহকারী ${payMethod} মাধ্যমে টাকা দিয়ে অতিরিক্ত পাওনা শোধ করেছেন${userNote ? ` — ${userNote}` : ""}`;

        return {
          id: Number(r.id),
          type: r.reference_type as "FEED_EGG_SETTLEMENT" | "FEED_EGG_CARRYOVER",
          reference_no: r.reference_no || `EES-${r.id}`,
          supplier_id: r.supplier_id ? Number(r.supplier_id) : 0,
          supplier_name: r.suppliers?.name || "N/A",
          date: dateStr,
          month: mKey,
          amount: Number(r.credit || 0),
          payment_method: payMethod,
          note: dynamicDescription,
        };
      });

    // Allocate net egg exchange payments FIFO across each supplier's feed contracts
    const carryoverByPurchaseRef = new Map<string, number>();
    for (const r of ledgerRows) {
      if (r.reference_type === "FEED_EGG_CARRYOVER" && r.reference_no) {
        carryoverByPurchaseRef.set(
          r.reference_no,
          (carryoverByPurchaseRef.get(r.reference_no) || 0) + Number(r.credit || 0)
        );
      }
    }

    // Track which supplier+month have egg exchange entries (to inform UI)
    const eggExchangeKeys = new Set<string>();
    const supplierHasAnyEggExchange = new Set<number>();
    for (const d of rawDeliveries) {
      eggExchangeKeys.add(`${d.supplier_id}:${d.month}`);
      supplierHasAnyEggExchange.add(d.supplier_id);
    }

    const chronologicalContracts = [...feedPurchases].reverse();
    const eggPoolBySupplier = new Map<number, number>();
    for (const o of validOverviews) {
      const netEggCredit = Math.max(0, o.total_egg_value - o.total_excess_cash_settled);
      eggPoolBySupplier.set(o.supplier_id, netEggCredit);
    }

    // Consolidate feed purchases by (supplier_id, month) so same supplier in same month appears as 1 clean monthly contract row
    const contractGroupMap = new Map<
      string,
      {
        key: string;
        supplier_id: number;
        supplier_name: string;
        month: string;
        latest_date: string;
        latest_id: number;
        latest_purchase_id: string;
        poultry_bags: number;
        fish_bags: number;
        total_bags: number;
        total_bill: number;
        total_cash_paid: number;
        total_carryover: number;
        purchases_list: Array<{
          id: number;
          purchase_id: string;
          date: string;
          bags: number;
          bag_weight_kg: number;
          cost_per_bag: number;
          target_type: "POULTRY" | "FISH";
          payment_method: string;
          grand_subtotal: number;
          cash_paid: number;
          referance_no: string;
        }>;
      }
    >();

    // Iterate chronological (oldest -> newest) so FIFO egg allocation works cleanly across months
    for (const p of chronologicalContracts) {
      const sId = Number(p.supplier_id);
      const dateStr = p.date
        ? p.date.toISOString().split("T")[0]
        : p.created_at.toISOString().split("T")[0];
      const pMonth = getMonthKey(dateStr);
      const key = `${sId}:${pMonth}`;

      const detail = p.purchase_order_details[0];
      const bags = p.purchase_order_details.reduce(
        (s, d) => s + (parseFloat(d.quantity || "0") || 0),
        0
      );
      const bill = parseFloat(p.grand_subtotal || "0") || 0;
      const rawPaid = parseFloat(p.paid_amount || "0") || 0;
      const carryover = carryoverByPurchaseRef.get(p.purchase_id) || 0;
      const cashPaid = Math.max(0, Number((rawPaid - carryover).toFixed(2)));
      const bagWeightKg = detail?.products?.feed_products?.bag_weight_kg
        ? Number(detail.products.feed_products.bag_weight_kg)
        : 50;
      const costPerBag = detail
        ? parseFloat(detail.cost_price || "0") || 0
        : bags > 0
        ? bill / bags
        : 0;
      const isFish =
        detail?.products?.feed_products?.target_type === "FISH" ||
        (p.referance_no || "").includes("মাছ");

      const existing = contractGroupMap.get(key) || {
        key,
        supplier_id: sId,
        supplier_name: p.suppliers?.name || "N/A",
        month: pMonth,
        latest_date: dateStr,
        latest_id: Number(p.id),
        latest_purchase_id: p.purchase_id,
        poultry_bags: 0,
        fish_bags: 0,
        total_bags: 0,
        total_bill: 0,
        total_cash_paid: 0,
        total_carryover: 0,
        purchases_list: [],
      };

      if (isFish) existing.fish_bags = Number((existing.fish_bags + bags).toFixed(2));
      else existing.poultry_bags = Number((existing.poultry_bags + bags).toFixed(2));

      existing.total_bags = Number((existing.total_bags + bags).toFixed(2));
      existing.total_bill = Number((existing.total_bill + bill).toFixed(2));
      existing.total_cash_paid = Number((existing.total_cash_paid + cashPaid).toFixed(2));
      existing.total_carryover = Number((existing.total_carryover + carryover).toFixed(2));
      existing.latest_date = dateStr;
      existing.latest_id = Number(p.id);
      existing.latest_purchase_id = p.purchase_id;
      existing.purchases_list.unshift({
        id: Number(p.id),
        purchase_id: p.purchase_id,
        date: dateStr,
        bags: Number(bags.toFixed(2)),
        bag_weight_kg: bagWeightKg,
        cost_per_bag: Number(costPerBag.toFixed(2)),
        target_type: isFish ? "FISH" : "POULTRY",
        payment_method: p.purchase_payment_details?.[0]?.payment_method || "Cash",
        grand_subtotal: Number(bill.toFixed(2)),
        cash_paid: cashPaid,
        referance_no: p.referance_no || "ফিড ক্রয়",
      });

      contractGroupMap.set(key, existing);
    }

    // Allocate net egg credit FIFO across chronological supplier-month contracts
    const groupedListChrono = Array.from(contractGroupMap.values()).sort((a, b) => {
      if (a.month !== b.month) return a.month.localeCompare(b.month);
      return a.latest_id - b.latest_id;
    });

    const contracts = groupedListChrono
      .map((grp) => {
        const sId = grp.supplier_id;
        const afterDirect = Math.max(
          0,
          Number((grp.total_bill - grp.total_cash_paid - grp.total_carryover).toFixed(2))
        );
        const pool = eggPoolBySupplier.get(sId) || 0;
        const eggAlloc = Number(Math.min(afterDirect, pool).toFixed(2));
        eggPoolBySupplier.set(sId, Math.max(0, Number((pool - eggAlloc).toFixed(2))));

        const settledTotal = Number(
          Math.min(grp.total_bill, grp.total_cash_paid + grp.total_carryover + eggAlloc).toFixed(2)
        );
        const dynamicDue = Number(Math.max(0, grp.total_bill - settledTotal).toFixed(2));

        const descParts: string[] = [];
        if (grp.poultry_bags > 0) descParts.push(`মুরগির ফিড (${grp.poultry_bags} বস্তা)`);
        if (grp.fish_bags > 0) descParts.push(`মাছের ফিড (${grp.fish_bags} বস্তা)`);
        if (grp.total_carryover > 0) descParts.push(`পূর্বের পাওনা সমন্বয় ৳${grp.total_carryover}`);

        const latestItem = grp.purchases_list[0];

        return {
          id: grp.latest_id,
          purchase_id:
            grp.purchases_list.length > 1
              ? `${grp.purchases_list.length}টি চালান (${grp.month})`
              : grp.latest_purchase_id,
          referance_no: descParts.join(" • ") || "ফিড ক্রয়",
          supplier_id: sId,
          supplier_name: grp.supplier_name,
          date: grp.latest_date,
          month: grp.month,
          bags: grp.total_bags,
          bag_weight_kg: latestItem?.bag_weight_kg || 50,
          cost_per_bag: latestItem?.cost_per_bag || 0,
          target_type: latestItem?.target_type || "POULTRY",
          payment_method: latestItem?.payment_method || "Cash",
          grand_subtotal: grp.total_bill,
          cash_paid: grp.total_cash_paid,
          carryover_paid: grp.total_carryover,
          egg_settled: eggAlloc,
          paid_amount: settledTotal,
          due_amount: dynamicDue,
          has_egg_exchange: eggExchangeKeys.has(`${sId}:${grp.month}`),
          purchase_count: grp.purchases_list.length,
          purchases_list: grp.purchases_list,
        };
      })
      .sort((a, b) => b.id - a.id);

    const excessSuppliers = validOverviews.filter((o) => o.available_excess_taka > 0);

    return NextResponse.json({
      status: "success",
      data: {
        overview,
        excess_suppliers: excessSuppliers,
        suppliers: suppliers.map((s) => {
          const ov = validOverviews.find((x) => x.supplier_id === Number(s.id));
          return {
            id: Number(s.id),
            supplier_id: s.supplier_id,
            name: s.name,
            company: s.company,
            mobile: s.mobile,
            purchase_payable_amount: parseFloat(s.purchase_payable_amount || "0") || 0,
            available_excess_taka: ov?.available_excess_taka || 0,
            available_excess_eggs: ov?.available_excess_eggs || 0,
            net_remaining_due: ov?.net_remaining_due || 0,
          };
        }),
        daily_deliveries: dailyDeliveries,
        feed_contracts: contracts,
        settlements,
        unified_egg_stock: eggData.unified_stock,
      },
    });
  } catch (error: unknown) {
    console.error("Feed Egg Exchange GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "ডিম বিনিময় ডাটা লোড ব্যর্থ হয়েছে") },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const role = String(authResult.user.role || "").toLowerCase();
    const perms = (authResult.user.permissions || {}) as Record<string, boolean>;
    if (!isAdminRole(role) && role !== "manager" && !perms.feed_egg_exchange) {
      return NextResponse.json(
        { status: "fail", message: "Forbidden: Missing feed_egg_exchange permission." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { action } = body;

    if (action === "SETTLE_EXCESS_CASH") {
      const { supplier_id, amount, payment_method, date, month, note } = body;
      if (!supplier_id || !amount || Number(amount) <= 0) {
        return NextResponse.json(
          { status: "fail", message: "সরবরাহকারী এবং সঠিক টাকার পরিমাণ দিন" },
          { status: 400 }
        );
      }

      const res = await recordExcessEggCashSettlement({
        supplierId: Number(supplier_id),
        amount: Number(amount),
        paymentMethod: payment_method || "Cash",
        date: date ? new Date(date) : new Date(),
        month: month || undefined,
        note: note || undefined,
        userId: authResult.user.id,
      });

      try {
        await recordActivity({
          req,
          userId: authResult.user.id,
          action: "CREATE",
          module: "Feed Egg Exchange",
          entityId: res.referenceNo,
          description: `Received excess egg barter cash settlement ৳${amount} from Supplier #${supplier_id} (${payment_method || "Cash"})`,
        });
      } catch {}

      return NextResponse.json({
        status: "success",
        message: "অতিরিক্ত ডিমের পাওনা নগদ/ব্যাংকে সফলভাবে আদায় হয়েছে!",
        data: res,
      });
    }

    // Default action: Record Daily Egg Delivery for Feed Payment
    const { supplier_id, unit, qty, rate, date, month, deduct_stock, note } = body;
    if (!supplier_id || !qty || Number(qty) <= 0 || !rate || Number(rate) <= 0) {
      return NextResponse.json(
        { status: "fail", message: "সরবরাহকারী, ডিমের পরিমাণ এবং দর আবশ্যক" },
        { status: 400 }
      );
    }

    const res = await recordFeedEggExchange({
      supplierId: Number(supplier_id),
      unit: (unit || "piece") as EggBarterUnit,
      qty: Number(qty),
      rate: Number(rate),
      date: date ? new Date(date) : new Date(),
      month: month || undefined,
      deductStock: deduct_stock !== false,
      note: note || undefined,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "CREATE",
        module: "Feed Egg Exchange",
        entityId: res.referenceNo,
        description: `Delivered ${res.pieces} eggs (৳${res.totalValue}) to Supplier #${supplier_id} for feed settlement`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: `দৈনিক ডিম বিনিময় সফলভাবে সংরক্ষিত হয়েছে! (${res.pieces} পিস = ৳${res.totalValue.toLocaleString()})`,
      data: res,
    });
  } catch (error: unknown) {
    console.error("Feed Egg Exchange POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "ডিম বিনিময় সংরক্ষণ করা যায়নি") },
      { status: 400 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const role = String(authResult.user.role || "").toLowerCase();
    const perms = (authResult.user.permissions || {}) as Record<string, boolean>;
    if (!isAdminRole(role) && role !== "manager" && !perms.feed_egg_exchange) {
      return NextResponse.json(
        { status: "fail", message: "Forbidden: Missing feed_egg_exchange permission." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { id, supplier_id, unit, qty, rate, date, month, deduct_stock, note } = body;
    if (!id || !supplier_id || !qty || Number(qty) <= 0 || !rate || Number(rate) <= 0) {
      return NextResponse.json(
        { status: "fail", message: "আইডি, সরবরাহকারী, পরিমাণ এবং দর আবশ্যক" },
        { status: 400 }
      );
    }

    const res = await updateFeedEggExchange({
      id: Number(id),
      supplierId: Number(supplier_id),
      unit: (unit || "piece") as EggBarterUnit,
      qty: Number(qty),
      rate: Number(rate),
      date: date ? new Date(date) : undefined,
      month: month || undefined,
      deductStock: deduct_stock !== false,
      note: note || undefined,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "UPDATE",
        module: "Feed Egg Exchange",
        entityId: res.referenceNo,
        description: `Updated today's feed-egg exchange #${id}: ${res.pieces} eggs (৳${res.totalValue})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "ডিম বিনিময় এন্ট্রি সফলভাবে হালনাগাদ এবং স্টক/হিসাব সমন্বয় করা হয়েছে!",
      data: res,
    });
  } catch (error: unknown) {
    console.error("Feed Egg Exchange PUT Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "হালনাগাদ করা যায়নি") },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const role = String(authResult.user.role || "").toLowerCase();
    const perms = (authResult.user.permissions || {}) as Record<string, boolean>;
    if (!isAdminRole(role) && role !== "manager" && !perms.feed_egg_exchange) {
      return NextResponse.json(
        { status: "fail", message: "Forbidden: Missing feed_egg_exchange permission." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ status: "fail", message: "আইডি আবশ্যক" }, { status: 400 });
    }

    await deleteFeedEggExchange(Number(id), authResult.user.id);

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "DELETE",
        module: "Feed Egg Exchange",
        entityId: String(id),
        description: `Deleted feed-egg exchange entry #${id} and reversed stock/payable`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "ডিম বিনিময় এন্ট্রি বাতিল এবং ডিমের স্টক ফেরত দেওয়া হয়েছে!",
    });
  } catch (error: unknown) {
    console.error("Feed Egg Exchange DELETE Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "বাতিল করা যায়নি") },
      { status: 400 }
    );
  }
}
