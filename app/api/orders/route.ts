import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import {
  getBangladeshDate,
  getProductCategoryMap,
  lockProductsAscending,
  getAvailableStockWithPendingReservations,
} from "@/lib/challan-service";
import { recordStockMovement } from "@/lib/stock-service";
import { recordPartyTransaction } from "@/lib/party-ledger-service";
import {
  recordFinancialTransaction,
  getAccountByPaymentMethod,
  round2,
} from "@/lib/financial-service";
import { logAudit } from "@/lib/audit-service";
import { calculateAgeInMonthsAndDays, DEFAULT_EGG_TRAY_CAPACITY, getConfiguredEggTrayCapacity } from "@/lib/unit-service";
import { parseFlockNoteMetadata, computeThreeStagePoultryMetrics } from "@/lib/poultry-service";
import { parseFishBatchNoteMetadata, computeThreeStageFishMetrics } from "@/lib/fish-service";
import { getStageAgeConfig } from "@/lib/age-stage-config";
import { deductUnifiedEggStock } from "@/lib/egg-service";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

function generateOrderNumber(): string {
  const d = new Date();
  const dateStr = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${dateStr}-${randomSuffix}`;
}

function getUnitMultiplier(unit?: string, trayCapacity: number = DEFAULT_EGG_TRAY_CAPACITY): number {
  const u = String(unit || "").trim().toLowerCase();
  if (u === "hali" || u === "হালি") return 4;
  if (u === "dozen" || u === "dorjon" || u === "ডজন") return 12;
  if (u === "tray" || u === "khacha" || u === "খাঁচা") return trayCapacity;
  if (u === "mon" || u === "মণ" || u === "maund") return 40;
  if (u === "gram" || u === "গ্রাম") return 0.001;
  return 1;
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }
    const user = authResult.user;
    const userId = Number(user.id);

    const body = await req.json();
    const {
      customer_id,
      order_no,
      discount_type,
      delivery_charge,
      discount_amount,
      return_adjustment_amount,
      paid_amount,
      order_note,
      invoice_date,
      payment_method,
      transaction_id,
      payment_status,
      products: incomingProducts,
      items: incomingItems,
    } = body;

    const rawProducts =
      Array.isArray(incomingProducts) && incomingProducts.length > 0
        ? incomingProducts
        : Array.isArray(incomingItems) && incomingItems.length > 0
        ? incomingItems
        : [];

    const deliveryChargeNum = Number(delivery_charge ?? 0);
    const discountInputNum = Number(discount_amount ?? 0);
    const returnAdjInputNum = Number(return_adjustment_amount ?? 0);
    const paidAmountInputNum = Number(paid_amount ?? 0);

    if (
      !Number.isFinite(deliveryChargeNum) ||
      deliveryChargeNum < 0 ||
      !Number.isFinite(discountInputNum) ||
      discountInputNum < 0 ||
      !Number.isFinite(returnAdjInputNum) ||
      returnAdjInputNum < 0 ||
      !Number.isFinite(paidAmountInputNum) ||
      paidAmountInputNum < 0
    ) {
      return NextResponse.json(
        {
          status: "fail",
          message: "Delivery charge, discount, return adjustment, and paid amount must be finite non-negative numbers.",
        },
        { status: 400 }
      );
    }

    const parsedProducts: Array<{
      product_id: number;
      quantity: number;
      price: number;
      selling_price: number;
      line_discount: number;
      line_net: number;
      unit: string;
      product_name: string;
      stock_source: {
        source_type?: string;
        source_id?: number;
        egg_grade?: string;
        fish_name?: string;
        pond_name?: string;
        fish_age?: string;
        fish_weight?: string;
      } | null;
    }> = [];

    for (const p of rawProducts) {
      if (!p) continue;
      const qty = Number(p.quantity ?? 0);
      const costPrice = Number(p.price ?? p.cost_price ?? 0);
      const sellingPrice = Number(p.selling_price ?? p.unit_price ?? p.price ?? 0);
      const lineDisc = Number(p.line_discount ?? 0);

      if (
        !Number.isFinite(qty) ||
        qty < 0 ||
        !Number.isFinite(costPrice) ||
        costPrice < 0 ||
        !Number.isFinite(sellingPrice) ||
        sellingPrice < 0 ||
        !Number.isFinite(lineDisc) ||
        lineDisc < 0
      ) {
        return NextResponse.json(
          { status: "fail", message: "Cart item quantities, prices, and discounts must be valid non-negative numbers." },
          { status: 400 }
        );
      }

      const lineGross = round2(sellingPrice * qty);
      const clampedLineDisc = round2(Math.min(lineGross, lineDisc));
      const lineNet = round2(Math.max(0, lineGross - clampedLineDisc));
      const effectiveUnitSellingPrice = qty > 0 && clampedLineDisc > 0 ? round2(lineNet / qty) : round2(sellingPrice);

      parsedProducts.push({
        product_id: Number(p.product_id || 0),
        quantity: qty,
        price: round2(costPrice),
        selling_price: effectiveUnitSellingPrice,
        line_discount: clampedLineDisc,
        line_net: lineNet,
        unit: p.unit || "Piece",
        product_name: p.product_name || "পণ্য",
        stock_source: p.stock_source || null,
      });
    }

    if (!customer_id) {
      return NextResponse.json(
        { status: "fail", message: "Customer selection or creation is required!" },
        { status: 422 }
      );
    }

    const validItems = parsedProducts.filter(
      (item) =>
        item.quantity > 0 &&
        (item.product_id > 0 ||
          (item.stock_source &&
            (Number(item.stock_source.source_id) > 0 ||
              item.stock_source.source_type === "EGG" ||
              item.stock_source.source_type === "FISH_MANUAL")))
    );

    if (validItems.length === 0) {
      return NextResponse.json(
        { status: "fail", message: "কার্ট খালি! অনুগ্রহ করে পণ্য যুক্ত করুন।" },
        { status: 400 }
      );
    }

    // Server-side authoritative financial recalculation
    const serverSubTotal = round2(validItems.reduce((sum, item) => sum + item.line_net, 0));
    const serverDeliveryCharge = round2(deliveryChargeNum);
    const normalizedDiscountType = String(discount_type || "flat").trim().toLowerCase() === "percent" ? "percent" : "flat";
    const serverDiscountAmount =
      normalizedDiscountType === "percent"
        ? round2((serverSubTotal * Math.min(100, discountInputNum)) / 100)
        : round2(Math.min(serverSubTotal, discountInputNum));
    const netBeforeReturn = round2(Math.max(0, serverSubTotal - serverDiscountAmount + serverDeliveryCharge));
    const serverReturnAdjustment = round2(Math.min(netBeforeReturn, returnAdjInputNum));
    const serverNetPayable = round2(Math.max(0, netBeforeReturn - serverReturnAdjustment));
    const serverPaidAmount = round2(paidAmountInputNum);
    const serverDueAmount = round2(Math.max(0, serverNetPayable - serverPaidAmount));

    const orderNumber = order_no || generateOrderNumber();
    const invDate = invoice_date ? new Date(invoice_date) : getBangladeshDate();
    const [poultryStageCfg, fishStageCfg] = await Promise.all([
      getStageAgeConfig("POULTRY"),
      getStageAgeConfig("FISH"),
    ]);

    const result = await prisma.$transaction(async (tx) => {
      // Load reference metadata dynamically so we never rely on hardcoded FK IDs
      const [allCategories, allUnits, firstBrand] = await Promise.all([
        tx.categories.findMany({ select: { id: true, category_name: true } }),
        tx.units.findMany({ select: { id: true, unit_name: true } }),
        tx.brands.findFirst({ select: { id: true } }),
      ]);

      let brandId = firstBrand?.id;
      if (!brandId) {
        const createdBrand = await tx.brands.create({
          data: { name: "General", status: "active", user_id: BigInt(userId) },
          select: { id: true },
        });
        brandId = createdBrand.id;
      }

      if (allCategories.length === 0) {
        const createdCat = await tx.categories.create({
          data: { category_name: "General", status: "active", user_id: BigInt(userId) },
          select: { id: true, category_name: true },
        });
        allCategories.push(createdCat);
      }

      if (allUnits.length === 0) {
        const createdUnit = await tx.units.create({
          data: { unit_name: "পিস (Piece)", status: "active", user_id: BigInt(userId) },
          select: { id: true, unit_name: true },
        });
        allUnits.push(createdUnit);
      }

      const resolveCategoryId = (type: "EGG" | "CHICKEN" | "FISH") => {
        const match = allCategories.find((c) => {
          const n = (c.category_name || "").toLowerCase();
          if (type === "EGG") return n.includes("egg") || n.includes("ডিম");
          if (type === "FISH") return n.includes("fish") || n.includes("মাছ") || n.includes("aqua");
          return n.includes("chick") || n.includes("poultry") || n.includes("মুরগি");
        });
        return match?.id || allCategories[0].id;
      };

      const resolveUnitId = (unitLabel: string) => {
        const u = (unitLabel || "").toLowerCase();
        const match = allUnits.find((x) => {
          const n = (x.unit_name || "").toLowerCase();
          if (u === "mon" || u === "মণ" || u === "maund") return n.includes("mon") || n.includes("মণ") || n.includes("kg") || n.includes("কেজি");
          if (u === "kg" || u === "কেজি" || u === "gram" || u === "গ্রাম") return n.includes("kg") || n.includes("কেজি");
          if (u === "tray" || u === "khacha" || u === "খাঁচা") return n.includes("tray") || n.includes("খাঁচা") || n.includes("ট্রে");
          if (u === "dozen" || u === "dorjon" || u === "ডজন") return n.includes("dozen") || n.includes("ডজন");
          if (u === "hali" || u === "হালি") return n.includes("hali") || n.includes("হালি");
          return n.includes("piece") || n.includes("pcs") || n.includes("পিস");
        });
        return match?.id || allUnits[0].id;
      };

      const eggTrayCap = await getConfiguredEggTrayCapacity(tx);

      // Track items whose farm stock was already deducted via stock_source
      const sourceSyncedIndices = new Set<number>();
      const eggSourceSyncedMap = new Map<number, bigint>(); // cart index -> created stock_movements.id
      const postSaleProductStockOverride = new Map<number, string>();
      const lineSourceMeta = new Map<
        number,
        {
          sourceType: "CHICKEN" | "FISH";
          entityId: number;
          stage: "MEDIUM" | "LARGE";
          pieces: number;
          kg?: number;
        }
      >();
      const pendingFishHarvests: Array<{
        batchId: bigint;
        productId: bigint;
        harvestType: "PARTIAL" | "FINAL";
        fishCount: number;
        totalWeightKg: number;
        avgWeightKg: number;
        costAllocated: number;
        costPerKg: number;
        stage: "MEDIUM" | "LARGE";
        saleQtyLabel: string;
        sellingPrice: number;
        customNote?: string;
      }> = [];

      const lockedCustomers = await tx.$queryRaw<
        Array<{ id: bigint; customer_name: string; previous_due_amount: string | null }>
      >`SELECT id, customer_name, previous_due_amount FROM customers WHERE id = ${BigInt(customer_id)} FOR UPDATE`;
      const customerRecord = lockedCustomers[0];
      if (!customerRecord) {
        throw new Error("নির্বাচিত কাস্টমার খুঁজে পাওয়া যায়নি!");
      }
      const serverPreviousDue = round2(parseFloat(customerRecord.previous_due_amount || "0") || 0);
      if (serverPaidAmount > round2(serverNetPayable + serverPreviousDue) + 0.01) {
        throw new Error(
          `পরিশোধিত টাকা (${serverPaidAmount}) মোট বিল ও পূর্বের বকেয়ার (${round2(serverNetPayable + serverPreviousDue)}) চেয়ে বেশি হতে পারে না`
        );
      }

      // Step 0: Resolve & deduct farm stock for direct Stock-Table sales (EGG / CHICKEN / FISH / FISH_MANUAL)
      for (let i = 0; i < validItems.length; i++) {
        const item = validItems[i];
        const src = item.stock_source;
        if (!src || !src.source_type) continue;

        const rawQty = Number(item.quantity || 0);
        const u = String(item.unit || "").trim().toLowerCase();
        const mult = getUnitMultiplier(item.unit, eggTrayCap);

        if (src.source_type === "EGG") {
          const reqPieces = Math.max(1, Math.round(rawQty * mult));
          const eggRes = await deductUnifiedEggStock(tx, {
            pieces: reqPieces,
            unitPrice: reqPieces > 0 ? round2((rawQty * item.selling_price) / reqPieces) : item.selling_price,
            referenceType: "ORDER",
            referenceNo: orderNumber,
            date: invDate,
            note: `বিক্রয় মেমো #${orderNumber}: ${rawQty} ${item.unit} (${reqPieces} পিস)`,
            userId,
            allowNegativeStock: false,
          });
          item.product_id = Number(eggRes.productId);
          eggSourceSyncedMap.set(i, eggRes.movementId);
          sourceSyncedIndices.add(i);
        } else if (src.source_type === "FISH_MANUAL") {
          const fishName = String(src.fish_name || item.product_name || "মাছ").trim();
          const pondName = String(src.pond_name || "পুকুর ১").trim();
          const fishAge = String(src.fish_age || "—").trim();
          const fishWeight = String(src.fish_weight || "—").trim();

          let kgSold = 0;
          let fishCount = 0;
          if (u === "mon" || u === "মণ" || u === "maund") {
            kgSold = Number((rawQty * 40).toFixed(3));
          } else if (u === "kg" || u === "কেজি") {
            kgSold = Number(rawQty.toFixed(3));
          } else if (u === "gram" || u === "গ্রাম") {
            kgSold = Number((rawQty / 1000).toFixed(3));
          } else {
            fishCount = Math.max(1, Math.round(rawQty));
            kgSold = 0;
          }
          const monEquivalent = Number((kgSold / 40).toFixed(3));
          const lineTotal = Number((rawQty * item.selling_price).toFixed(2));

          // Find or create Pond & Species & Batch for clean relational record in fish_harvests
          let pond = await tx.fish_ponds.findFirst({
            where: { pond_name: pondName },
          });
          if (!pond) {
            pond = await tx.fish_ponds.create({
              data: {
                pond_code: `PND-${Date.now().toString().slice(-6)}-${i}`,
                pond_name: pondName,
                area_decimal: new Prisma.Decimal("0.00"),
                water_depth_feet: new Prisma.Decimal("5.00"),
                status: "ACTIVE",
                user_id: BigInt(userId),
              },
            });
          }

          let species = await tx.fish_species.findFirst({
            where: { species_name: fishName },
          });
          if (!species) {
            species = await tx.fish_species.create({
              data: {
                species_name: fishName,
                default_culture_days: 180,
              },
            });
          }

          let batch = await tx.fish_batches.findFirst({
            where: { pond_id: pond.id, species_id: species.id },
            orderBy: { id: "desc" },
          });
          if (!batch) {
            batch = await tx.fish_batches.create({
              data: {
                batch_no: `FISH-${Date.now().toString().slice(-6)}-${i}`,
                pond_id: pond.id,
                species_id: species.id,
                stocking_date: invDate,
                fingerling_count: fishCount,
                current_fish_count: 0,
                status: "ACTIVE",
                user_id: BigInt(userId),
              },
            });
          }

          const fishTag = `FISH_MANUAL:${species.id}:${pond.id}`;
          let linkedProd = await tx.products.findFirst({
            where: { surface_finish: fishTag, status: { not: "deleted" } },
          });
          if (!linkedProd) {
            linkedProd = await tx.products.create({
              data: {
                product_name: `${fishName} (${pondName})`,
                product_code: [`PRD-FSHM-${Date.now().toString().slice(-5)}-${i}`],
                quantity: "0",
                cost_price: "0",
                sell_price: String(item.selling_price || 0),
                status: "active",
                category_id: resolveCategoryId("FISH"),
                unit_id: resolveUnitId(item.unit),
                brand_id: brandId,
                user_id: BigInt(userId),
                surface_finish: fishTag,
                img_url: "/images/products/fish-rui.svg",
              },
            });
          }

          item.product_id = Number(linkedProd.id);
          postSaleProductStockOverride.set(item.product_id, "0");

          const fishMeta = {
            fish_name: fishName,
            pond_name: pondName,
            age: fishAge,
            weight: fishWeight,
            qty: rawQty,
            unit: item.unit || "Kg",
            rate: item.selling_price,
            total_amount: lineTotal,
            kg_equivalent: kgSold,
            mon_equivalent: monEquivalent,
            customer_name: customerRecord?.customer_name || "",
            order_no: orderNumber,
            note: order_note || "",
          };

          pendingFishHarvests.push({
            batchId: batch.id,
            productId: linkedProd.id,
            harvestType: "PARTIAL",
            fishCount,
            totalWeightKg: kgSold,
            avgWeightKg: fishCount > 0 && kgSold > 0 ? kgSold / fishCount : 0,
            costAllocated: lineTotal,
            costPerKg: kgSold > 0 ? lineTotal / kgSold : item.selling_price,
            stage: "LARGE",
            saleQtyLabel: `${rawQty} ${item.unit}`,
            sellingPrice: item.selling_price,
            customNote: `বিক্রয় মেমো #${orderNumber} | [FISH_SALE_META:${JSON.stringify(fishMeta)}]`,
          });
          sourceSyncedIndices.add(i);
        } else if (src.source_type === "CHICKEN") {
          if (!src.source_id || Number(src.source_id) <= 0) {
            throw new Error("মুরগির শেড আইডি আবশ্যক!");
          }
          const flockIdBig = BigInt(src.source_id);
          const lockedFlocks = await tx.$queryRaw<
            Array<{
              id: bigint;
              shed_name: string;
              breed: string;
              housing_date: Date;
              current_birds_count: number;
              note: string | null;
            }>
          >`SELECT id, shed_name, breed, housing_date, current_birds_count, note FROM poultry_flocks WHERE id = ${flockIdBig} FOR UPDATE`;
          const flock = lockedFlocks[0];
          if (!flock) {
            throw new Error("নির্বাচিত মুরগির শেড পাওয়া যায়নি!");
          }

          const age = calculateAgeInMonthsAndDays(flock.housing_date, new Date());
          const noteMeta = parseFlockNoteMetadata(flock.note);
          const stageMetrics = computeThreeStagePoultryMetrics(
            age.totalDays,
            flock.current_birds_count,
            noteMeta.initWeightNum,
            poultryStageCfg
          );
          const avgBirdKg = Math.max(0.25, stageMetrics.avg_weight_g / 1000);

          let birdsSold = Math.max(1, Math.round(rawQty));
          if (u === "kg" || u === "কেজি") {
            birdsSold = Math.max(1, Math.round(rawQty / avgBirdKg));
          } else if (u === "gram" || u === "গ্রাম") {
            birdsSold = Math.max(1, Math.round(rawQty / 1000 / avgBirdKg));
          }

          if (birdsSold > flock.current_birds_count) {
            throw new Error(
              `"${flock.shed_name}" শেডে বর্তমান মুরগি আছে ${flock.current_birds_count} টি, কিন্তু চাওয়া হয়েছে ${birdsSold} টি!`
            );
          }

          const nextBirds = Math.max(0, flock.current_birds_count - birdsSold);
          await tx.poultry_flocks.update({
            where: { id: flock.id },
            data: { current_birds_count: nextBirds },
          });

          const flockTag = `FLOCK:${flock.id}`;
          let linkedProd = await tx.products.findFirst({
            where: { surface_finish: flockTag, status: { not: "deleted" } },
          });
          if (!linkedProd) {
            linkedProd = await tx.products.create({
              data: {
                product_name: item.product_name || `${flock.breed} (${flock.shed_name})`,
                product_code: [`PRD-CHK-${flock.id}-${Date.now().toString().slice(-3)}`],
                quantity: String(flock.current_birds_count),
                cost_price: String(item.price || 0),
                sell_price: String(item.selling_price || 220),
                status: "active",
                category_id: resolveCategoryId("CHICKEN"),
                unit_id: resolveUnitId(item.unit),
                brand_id: brandId,
                user_id: BigInt(userId),
                surface_finish: flockTag,
                grade: stageMetrics.age_stage === 3 ? "LARGE" : "MEDIUM",
                door_side: stageMetrics.avg_weight_display,
                img_url:
                  stageMetrics.age_stage === 3
                    ? "/images/products/chicken-large.svg"
                    : "/images/products/chicken-medium.svg",
              },
            });
          }
          item.product_id = Number(linkedProd.id);
          postSaleProductStockOverride.set(item.product_id, String(nextBirds));
          lineSourceMeta.set(i, {
            sourceType: "CHICKEN",
            entityId: Number(flock.id),
            stage: stageMetrics.age_stage === 3 ? "LARGE" : "MEDIUM",
            pieces: birdsSold,
          });
          sourceSyncedIndices.add(i);
        } else if (src.source_type === "FISH") {
          if (!src.source_id || Number(src.source_id) <= 0) {
            throw new Error("মাছের ব্যাচ আইডি আবশ্যক!");
          }
          const batchIdBig = BigInt(src.source_id);
          await tx.$queryRaw`SELECT id FROM fish_batches WHERE id = ${batchIdBig} FOR UPDATE`;
          const batch = await tx.fish_batches.findUnique({
            where: { id: batchIdBig },
            include: { fish_ponds: true, fish_species: true },
          });
          if (!batch) {
            throw new Error("নির্বাচিত মাছের পুকুর ব্যাচ পাওয়া যায়নি!");
          }

          const age = calculateAgeInMonthsAndDays(batch.stocking_date, new Date());
          const noteMeta = parseFishBatchNoteMetadata(batch.note);
          const stageMetrics = computeThreeStageFishMetrics(
            age.totalDays,
            batch.current_fish_count,
            noteMeta.initWeightNum,
            noteMeta.manualWeightNum,
            fishStageCfg
          );
          const avgFishG = Math.max(15, stageMetrics.avg_weight_g);

          let kgSold = rawQty;
          let fishSold = 1;
          if (u === "mon" || u === "মণ" || u === "maund") {
            kgSold = rawQty * 40;
            fishSold = Math.max(1, Math.round((kgSold * 1000) / avgFishG));
          } else if (u === "kg" || u === "কেজি") {
            kgSold = rawQty;
            fishSold = Math.max(1, Math.round((rawQty * 1000) / avgFishG));
          } else if (u === "gram" || u === "গ্রাম") {
            kgSold = rawQty / 1000;
            fishSold = Math.max(1, Math.round(rawQty / avgFishG));
          } else {
            fishSold = Math.max(1, Math.round(rawQty));
            kgSold = parseFloat(((fishSold * avgFishG) / 1000).toFixed(3));
          }

          if (fishSold > batch.current_fish_count) {
            throw new Error(
              `"${batch.fish_ponds.pond_name}" পুকুরে বর্তমান মাছ আছে ${batch.current_fish_count} টি (${stageMetrics.dynamic_biomass_kg} কেজি), কিন্তু চাওয়া হয়েছে ${fishSold} টি (${kgSold} কেজি)!`
            );
          }

          const nextFishCount = Math.max(0, batch.current_fish_count - fishSold);
          const nextBiomassKg = parseFloat(((nextFishCount * avgFishG) / 1000).toFixed(3));
          const nextHarvestedKg = parseFloat((Number(batch.total_harvested_kg) + kgSold).toFixed(3));

          // Proportional batch cost allocation for automatic harvest record on fish sale
          const totalBatchCost =
            Number(batch.fingerling_total_cost) +
            Number(batch.accumulated_feed_cost) +
            Number(batch.accumulated_other_expenses);
          const remainingBatchCostBefore = Math.max(
            0,
            totalBatchCost - Number(batch.total_harvested_cost)
          );
          const isCompleted = nextFishCount === 0;
          const costAllocated = isCompleted
            ? remainingBatchCostBefore
            : remainingBatchCostBefore *
              (batch.current_fish_count > 0 ? fishSold / batch.current_fish_count : 0);
          const costPerKg = kgSold > 0 ? round2(costAllocated / kgSold) : 0;
          const avgWeightKg = fishSold > 0 ? kgSold / fishSold : 0;
          const nextHarvestedCost = round2(Number(batch.total_harvested_cost) + costAllocated);

          await tx.fish_batches.update({
            where: { id: batch.id },
            data: {
              current_fish_count: nextFishCount,
              estimated_biomass_kg: new Prisma.Decimal(nextBiomassKg.toFixed(3)),
              total_harvested_count: batch.total_harvested_count + fishSold,
              total_harvested_kg: new Prisma.Decimal(nextHarvestedKg.toFixed(3)),
              total_harvested_cost: new Prisma.Decimal(nextHarvestedCost.toFixed(2)),
              status: isCompleted ? "COMPLETED" : "PARTIALLY_HARVESTED",
            },
          });

          const fishTag = `FISH_BATCH:${batch.id}`;
          let linkedProd = await tx.products.findFirst({
            where: {
              status: { not: "deleted" },
              OR: [
                { surface_finish: fishTag },
                ...(batch.product_id ? [{ id: batch.product_id }] : []),
              ],
            },
          });
          if (!linkedProd) {
            linkedProd = await tx.products.create({
              data: {
                product_name:
                  item.product_name ||
                  `${batch.fish_species.species_name} (${batch.fish_ponds.pond_name})`,
                product_code: [`PRD-FSH-${batch.id}-${Date.now().toString().slice(-3)}`],
                quantity: String(stageMetrics.dynamic_biomass_kg),
                cost_price: String(item.price || 0),
                sell_price: String(item.selling_price || 240),
                status: "active",
                category_id: resolveCategoryId("FISH"),
                unit_id: resolveUnitId("Kg"),
                brand_id: brandId,
                user_id: BigInt(userId),
                surface_finish: fishTag,
                door_side: stageMetrics.avg_weight_display,
                img_url: "/images/products/fish-rui.svg",
              },
            });
          }
          const saleStage: "MEDIUM" | "LARGE" =
            stageMetrics.age_stage === 3 ? "LARGE" : "MEDIUM";
          item.product_id = Number(linkedProd.id);
          postSaleProductStockOverride.set(item.product_id, String(nextBiomassKg));
          lineSourceMeta.set(i, {
            sourceType: "FISH",
            entityId: Number(batch.id),
            stage: saleStage,
            pieces: fishSold,
            kg: kgSold,
          });
          pendingFishHarvests.push({
            batchId: batch.id,
            productId: linkedProd.id,
            harvestType: isCompleted ? "FINAL" : "PARTIAL",
            fishCount: fishSold,
            totalWeightKg: kgSold,
            avgWeightKg,
            costAllocated,
            costPerKg,
            stage: saleStage,
            saleQtyLabel: `${item.quantity} ${item.unit}`,
            sellingPrice: parseFloat(String(item.selling_price || item.price || "0")),
          });
          sourceSyncedIndices.add(i);
        }
      }

      const productIds = Array.from(
        new Set(validItems.map((item: { product_id?: number | string }) => Number(item.product_id)))
      );

      // 1. Lock affected product rows in ascending order
      await lockProductsAscending(productIds, tx);

      // 2. Classify products by category (Tiles vs Non-Tiles)
      const categoryMap = await getProductCategoryMap(productIds, tx);

      let hasTiles = false;
      for (const item of validItems) {
        const catInfo = categoryMap.get(String(item.product_id));
        if (catInfo?.isTiles) {
          hasTiles = true;
          break;
        }
      }

      // 3. Pre-validate aggregated stock availability across duplicate lines for non-source-synced items
      const aggregatedReqByProduct = new Map<string, { reqQty: number; isTiles: boolean; prodName: string }>();
      for (let i = 0; i < validItems.length; i++) {
        if (sourceSyncedIndices.has(i)) continue;
        const item = validItems[i];
        const key = String(item.product_id);
        const catInfo = categoryMap.get(key);
        const reqQty = Number(item.quantity || 0) * getUnitMultiplier(item.unit, eggTrayCap);
        const prev = aggregatedReqByProduct.get(key);
        aggregatedReqByProduct.set(key, {
          reqQty: (prev?.reqQty || 0) + reqQty,
          isTiles: Boolean(catInfo?.isTiles),
          prodName: catInfo?.product?.product_name || `Product #${item.product_id}`,
        });
      }

      for (const [prodIdStr, reqInfo] of aggregatedReqByProduct.entries()) {
        const pid = BigInt(prodIdStr);
        if (reqInfo.isTiles) {
          const { availableStock } = await getAvailableStockWithPendingReservations(
            Number(prodIdStr),
            tx
          );
          if (reqInfo.reqQty > availableStock + 0.0005) {
            throw new Error(
              `Insufficient stock for "${reqInfo.prodName}". Available (after reservations): ${availableStock}, Requested: ${reqInfo.reqQty}`
            );
          }
        } else {
          const currentProds = await tx.$queryRawUnsafe<Array<{ quantity: string | null }>>(
            "SELECT quantity FROM products WHERE id = ?",
            pid
          );
          const currentProd = currentProds[0];
          const physicalStock = parseFloat(currentProd?.quantity || "0") || 0;
          if (reqInfo.reqQty > physicalStock + 0.0005) {
            throw new Error(
              `Insufficient stock for "${reqInfo.prodName}". In Stock: ${physicalStock}, Requested: ${reqInfo.reqQty}`
            );
          }
        }
      }

      // 4. Create Order using server-recalculated rounded totals
      const initialChallanStatus = hasTiles ? "PENDING" : "NOT_REQUIRED";
      const newOrder = await tx.orders.create({
        data: {
          customer_id: BigInt(customer_id),
          order_no: orderNumber,
          sub_total: serverSubTotal,
          delivery_charge: serverDeliveryCharge,
          discount_amount: serverDiscountAmount,
          return_adjustment_amount: serverReturnAdjustment,
          paid_amount: serverPaidAmount,
          due_amount: serverDueAmount,
          previous_due_amount: serverPreviousDue,
          order_note: order_note || null,
          invoice_date: invDate,
          user_id: BigInt(userId),
          challan_status: initialChallanStatus,
        },
      });

      // 5. Insert OrderDetails and record Stock Movements
      for (let i = 0; i < validItems.length; i++) {
        const item = validItems[i];
        const catInfo = categoryMap.get(String(item.product_id));
        const isTiles = !!catInfo?.isTiles;
        const lineState = isTiles ? "PENDING_CHALLAN" : "DEDUCTED_AT_INVOICE";
        const rawQty = Number(item.quantity || 0);
        const unitStr = String(item.unit || "").trim().toLowerCase();
        const decrementQty = rawQty * getUnitMultiplier(item.unit, eggTrayCap);

        await tx.order_details.create({
          data: {
            order_id: newOrder.id,
            product_id: BigInt(item.product_id),
            quantity: String(item.quantity),
            price: String(item.price || "0"),
            selling_price: String(item.selling_price || item.price || "0"),
            user_id: BigInt(userId),
            stock_lifecycle_state: lineState,
          },
        });

        if (!isTiles) {
          // For EGG unified sales, deductUnifiedEggStock() in Step 0 ALREADY deducted physical stock
          // and recorded the single authoritative SALE_OUTWARD stock_movements row. Link reference_id only.
          const eggMoveId = eggSourceSyncedMap.get(i);
          if (eggMoveId !== undefined) {
            await tx.stock_movements.update({
              where: { id: eggMoveId },
              data: { reference_id: newOrder.id },
            });
            continue;
          }

          const srcMeta = lineSourceMeta.get(i);
          const metaTag = srcMeta
            ? srcMeta.sourceType === "CHICKEN"
              ? ` | [FLOCK:${srcMeta.entityId}][STAGE:${srcMeta.stage}][SOLD_PCS:${srcMeta.pieces}]`
              : ` | [FISH_BATCH:${srcMeta.entityId}][STAGE:${srcMeta.stage}][SOLD_PCS:${srcMeta.pieces}][SOLD_KG:${srcMeta.kg ?? 0}]`
            : "";

          await recordStockMovement(
            {
              productId: item.product_id,
              movementType: "SALE_OUTWARD",
              quantity: Math.max(0.001, decrementQty),
              unitPrice: round2(Number(item.selling_price || item.price || 0)),
              referenceType: "ORDER",
              referenceId: newOrder.id,
              referenceNo: orderNumber,
              date: invDate,
              note: `POS Sale Order #${orderNumber} (${item.quantity} ${item.unit})${metaTag}`,
              userId,
              allowNegativeStock: sourceSyncedIndices.has(i),
            },
            tx
          );

          const overrideQty = postSaleProductStockOverride.get(Number(item.product_id));
          if (overrideQty !== undefined) {
            await tx.products.update({
              where: { id: BigInt(item.product_id) },
              data: { quantity: overrideQty },
            });
          }

          // Fallback sync for legacy poultry products sold without explicit stock_source
          if (!sourceSyncedIndices.has(i)) {
            const prodRecord = catInfo?.product;
            if (prodRecord && typeof prodRecord.surface_finish === "string" && prodRecord.surface_finish.startsWith("FLOCK:")) {
              const fid = prodRecord.surface_finish.slice(6).trim();
              if (fid && !isNaN(Number(fid))) {
                const lockedFlocks = await tx.$queryRaw<
                  Array<{ id: bigint; housing_date: Date; current_birds_count: number }>
                >`SELECT id, housing_date, current_birds_count FROM poultry_flocks WHERE id = ${BigInt(fid)} FOR UPDATE`;
                const targetFlock = lockedFlocks[0];
                if (targetFlock) {
                  const flockAge = calculateAgeInMonthsAndDays(targetFlock.housing_date, new Date());
                  if (flockAge.totalDays >= 45) {
                    const birdsSold =
                      unitStr === "kg" || unitStr === "কেজি"
                        ? Math.max(1, Math.round(decrementQty / 1.5))
                        : Math.round(decrementQty);
                    await tx.poultry_flocks.update({
                      where: { id: targetFlock.id },
                      data: { current_birds_count: Math.max(0, targetFlock.current_birds_count - birdsSold) },
                    });
                  }
                }
              }
            }
          }
        }
      }

      // 5b. Auto-record Fish Harvests for every Fish sale (selling fish = harvesting from pond)
      for (let hIdx = 0; hIdx < pendingFishHarvests.length; hIdx++) {
        const fh = pendingFishHarvests[hIdx];
        const fishHarvestNo =
          pendingFishHarvests.length === 1 ? orderNumber : `${orderNumber}-${hIdx + 1}`;
        await tx.fish_harvests.create({
          data: {
            harvest_no: fishHarvestNo,
            batch_id: fh.batchId,
            product_id: fh.productId,
            harvest_type: fh.harvestType,
            fish_count: fh.fishCount,
            total_weight_kg: new Prisma.Decimal(fh.totalWeightKg.toFixed(3)),
            avg_weight_kg: new Prisma.Decimal(fh.avgWeightKg.toFixed(3)),
            cost_allocated: new Prisma.Decimal(fh.costAllocated.toFixed(2)),
            cost_per_kg: new Prisma.Decimal(fh.costPerKg.toFixed(2)),
            date: invDate,
            note:
              fh.customNote ||
              `বিক্রয় মেমো #${orderNumber} | [STAGE:${fh.stage}] | [SOLD_PCS:${fh.fishCount}] | বিক্রয়: ${fh.saleQtyLabel} @ ৳${fh.sellingPrice}`,
            user_id: BigInt(userId),
          },
        });
      }

      // 6. Create Payment Details
      await tx.order_payment_details.create({
        data: {
          order_id: newOrder.id,
          paid_amount: serverPaidAmount,
          transaction_id: transaction_id || null,
          payment_method: payment_method || "Cash",
          payment_status: payment_status || (serverDueAmount <= 0 ? "Paid" : "Due"),
          due_collection_date: invDate.toISOString().split("T")[0],
          user_id: BigInt(userId),
        },
      });

      // 7. Update Customer Party Ledger & Due Balance
      const totalOrderValue = serverNetPayable;
      const paidNum = serverPaidAmount;

      await recordPartyTransaction(
        {
          partyType: "CUSTOMER",
          customerId: customer_id,
          transactionType: "INVOICE",
          referenceType: "ORDER",
          referenceId: newOrder.id,
          referenceNo: orderNumber,
          debit: totalOrderValue,
          credit: paidNum,
          date: invDate,
          note: `Order #${orderNumber}`,
          userId,
        },
        tx
      );

      // 8. Record Financial Inflow if payment received
      if (paidNum > 0) {
        const financialAccount = await getAccountByPaymentMethod(payment_method, tx);
        if (financialAccount) {
          await recordFinancialTransaction(
            {
              accountId: financialAccount.id,
              transactionType: "INFLOW",
              amount: paidNum,
              referenceType: "SALE_PAYMENT",
              referenceId: newOrder.id,
              referenceNo: orderNumber,
              date: invDate,
              note: `Cash received for Order #${orderNumber} (${payment_method || "Cash"})`,
              userId,
            },
            tx
          );
        }
      }

      // 9. Record Audit Log (cleanly rounded 2-decimal amounts)
      const orderDueAmount = serverDueAmount;
      await logAudit(
        {
          userId,
          action: "CREATE",
          entityType: "POS / Sales",
          entityId: String(newOrder.id),
          newValues: {
            description: `Created sales invoice "${orderNumber}" for ৳ ${totalOrderValue.toFixed(2)} (Paid: ৳ ${paidNum.toFixed(2)}, Due: ৳ ${orderDueAmount.toFixed(2)})`,
            order_no: orderNumber,
            sub_total: serverSubTotal,
            discount_amount: serverDiscountAmount,
            delivery_charge: serverDeliveryCharge,
            total: totalOrderValue,
            paid: paidNum,
            due: orderDueAmount,
            customer_id,
          },
        },
        tx
      );

      return {
        ...newOrder,
        sub_total: serverSubTotal,
        discount_amount: serverDiscountAmount,
        delivery_charge: serverDeliveryCharge,
        net_payable: serverNetPayable,
        paid_amount: serverPaidAmount,
        due_amount: serverDueAmount,
        has_tiles: hasTiles,
        challan_status: initialChallanStatus,
      };
    });

    return NextResponse.json({
      status: "success",
      message: "Order created successfully",
      invoice_id: Number(result.id),
      order_no: result.order_no,
      sub_total: result.sub_total,
      discount_amount: result.discount_amount,
      delivery_charge: result.delivery_charge,
      net_payable: result.net_payable,
      paid_amount: result.paid_amount,
      due_amount: result.due_amount,
      has_tiles: result.has_tiles,
      challan_status: result.challan_status,
    });
  } catch (error: unknown) {
    console.error("Order Creation Error:", error);
    return NextResponse.json(
      { status: "fail", message: getErrorMessage(error, "Order creation failed") },
      { status: 500 }
    );
  }
}
