import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { Prisma } from "@prisma/client";
import { calculateAgeInMonthsAndDays } from "@/lib/unit-service";
import { deductUnifiedEggStock } from "@/lib/egg-service";
import { getStageAgeConfig } from "@/lib/age-stage-config";
import {
  parseFiniteNonNegative,
  parseFinitePositive,
  parsePositiveIntId,
  round2,
  toDhakaDateColumn,
} from "@/lib/financial-service";

export const dynamic = "force-dynamic";

function round3(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const rounded = sign * (Math.round((Math.abs(value) + Number.EPSILON) * 1000) / 1000);
  return Object.is(rounded, -0) ? 0 : rounded;
}

function makeConvertError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode?: number };
  err.statusCode = statusCode;
  return err;
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req, { requiredPermission: "stock" });
    if (authResult.errorResponse) return authResult.errorResponse;
    const userId = BigInt(authResult.user.id);

    const body = await req.json();
    const {
      type, // "EGG" | "CHICKEN" | "FISH"
      source_id,
      product_name,
      quantity,
      unit, // "Pcs" | "Hali" | "Khacha" | "Tray" | "Dozen" | "Kg" | "Gram" | "Mon"
      sell_price,
      cost_price,
      metadata,
    } = body;

    const normalizedType = String(type || "").trim().toUpperCase();
    if (!["EGG", "CHICKEN", "FISH"].includes(normalizedType)) {
      return NextResponse.json(
        { status: "fail", message: "সঠিক রূপান্তর ধরন (EGG, CHICKEN বা FISH) দিন" },
        { status: 400 }
      );
    }

    const trimmedName = String(product_name || "").trim();
    const qtyNum = parseFinitePositive(quantity);
    if (!trimmedName || qtyNum === null) {
      return NextResponse.json(
        { status: "fail", message: "সঠিক পণ্যের নাম ও ধনাত্মক পরিমাণ প্রদান করুন" },
        { status: 400 }
      );
    }

    const sellPriceNum = parseFiniteNonNegative(sell_price, 0);
    const costPriceNum = parseFiniteNonNegative(cost_price, 0);
    if (sellPriceNum === null || costPriceNum === null) {
      return NextResponse.json(
        { status: "fail", message: "ক্রয় ও বিক্রয় মূল্য ০ বা তার বেশি সঠিক সংখ্যা হতে হবে" },
        { status: 400 }
      );
    }

    let sourceId: bigint | null = null;
    if (source_id !== undefined && source_id !== null && source_id !== "") {
      sourceId = parsePositiveIntId(source_id);
      if (!sourceId) {
        return NextResponse.json(
          { status: "fail", message: "সঠিক সোর্স আইডি প্রদান করুন" },
          { status: 400 }
        );
      }
    }

    const poultryStageCfg =
      normalizedType === "CHICKEN" ? await getStageAgeConfig("POULTRY") : null;

    // Run within an atomic Prisma transaction with FOR UPDATE locks
    const result = await prisma.$transaction(async (tx) => {
      const cnvNo = `CNV-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
      const cnvDateCol = toDhakaDateColumn(new Date());
      const unitLower = String(unit || "Pcs").trim().toLowerCase();

      // 1. Deduct/validate stock from source under row-level locks
      let lockedFlockMaxBirds = Infinity;
      let eggDeductedProductId: bigint | null = null;

      if (normalizedType === "EGG") {
        const trayCapRaw =
          metadata?.tray_capacity !== undefined && metadata?.tray_capacity !== ""
            ? parseFinitePositive(metadata.tray_capacity)
            : 30;
        const trayCap = trayCapRaw ? Math.max(1, Math.floor(trayCapRaw)) : 30;

        let piecesToDeduct = qtyNum;
        if (unitLower === "hali" || unitLower === "হালি") {
          piecesToDeduct = qtyNum * 4;
        } else if (unitLower === "khacha" || unitLower === "খাঁচা" || unitLower === "tray") {
          piecesToDeduct = qtyNum * trayCap;
        } else if (unitLower === "dozen" || unitLower === "ডজন") {
          piecesToDeduct = qtyNum * 12;
        }
        const roundedPieces = Math.round(piecesToDeduct);
        if (!Number.isFinite(roundedPieces) || roundedPieces <= 0) {
          throw makeConvertError("ডিমের সঠিক পরিমাণ প্রদান করুন", 400);
        }

        // Prevent self-conversion onto the EGG_UNIFIED master row
        const preTarget = await tx.products.findFirst({
          where: { product_name: { equals: trimmedName }, status: { not: "deleted" } },
          select: { id: true, surface_finish: true },
        });
        if (preTarget?.surface_finish === "EGG_UNIFIED") {
          throw makeConvertError(
            "একক ডিমের স্টক ইতিমধ্যেই বিক্রয়যোগ্য পণ্য হিসেবে রয়েছে",
            400
          );
        }

        const eggRes = await deductUnifiedEggStock(tx, {
          pieces: roundedPieces,
          unitPrice: round2(costPriceNum),
          referenceType: "ADJUSTMENT",
          referenceNo: cnvNo,
          date: cnvDateCol,
          note: `স্টক রূপান্তর (${trimmedName}): -${roundedPieces} পিস`,
          userId,
          allowNegativeStock: false,
        });
        eggDeductedProductId = eggRes.productId;
      } else if (normalizedType === "CHICKEN") {
        if (sourceId) {
          const lockedFlocks = await tx.$queryRaw<
            Array<{ id: bigint; housing_date: Date; current_birds_count: number }>
          >`SELECT id, housing_date, current_birds_count FROM poultry_flocks WHERE id = ${sourceId} FOR UPDATE`;
          const flock = lockedFlocks[0];
          if (!flock) {
            throw makeConvertError("নির্বাচিত মুরগির শেড পাওয়া যায়নি!", 404);
          }
          const age = calculateAgeInMonthsAndDays(flock.housing_date, new Date());
          const minAdultOrMediumDays = (poultryStageCfg?.stage1MaxDays ?? 44) + 1;
          if (age.totalDays < minAdultOrMediumDays) {
            throw makeConvertError(
              "বাচ্চা মুরগি প্রোডাক্টে যুক্ত করা যাবে না! শুধুমাত্র মাঝারি ও বড় মুরগি যুক্ত করা যাবে।",
              400
            );
          }
          if (qtyNum > flock.current_birds_count) {
            throw makeConvertError(
              `শেডে বর্তমান মুরগি আছে ${flock.current_birds_count} টি, এর বেশি প্রোডাক্টে যোগ করা সম্ভব নয়!`,
              400
            );
          }
          lockedFlockMaxBirds = flock.current_birds_count;
        }
      } else if (normalizedType === "FISH") {
        if (sourceId) {
          const lockedBatches = await tx.$queryRaw<
            Array<{
              id: bigint;
              current_fish_count: number;
              estimated_biomass_kg: Prisma.Decimal;
              latest_avg_weight_g: Prisma.Decimal;
              product_id: bigint | null;
            }>
          >`SELECT id, current_fish_count, estimated_biomass_kg, latest_avg_weight_g, product_id FROM fish_batches WHERE id = ${sourceId} FOR UPDATE`;
          const batch = lockedBatches[0];
          if (!batch) {
            throw makeConvertError("নির্বাচিত মাছের ব্যাচ পাওয়া যায়নি!", 404);
          }

          let kgToDeduct = qtyNum;
          if (unitLower === "gram" || unitLower === "গ্রাম") {
            kgToDeduct = round3(qtyNum / 1000);
          } else if (unitLower === "mon" || unitLower === "মণ") {
            kgToDeduct = round3(qtyNum * 40);
          } else if (unitLower === "pcs" || unitLower === "piece" || unitLower === "পিস") {
            const avgG = Number(batch.latest_avg_weight_g || 500);
            kgToDeduct = round3((qtyNum * avgG) / 1000);
          } else {
            kgToDeduct = round3(qtyNum);
          }

          const currentBiomass = round3(Number(batch.estimated_biomass_kg || 0));
          if (kgToDeduct <= 0 || kgToDeduct > currentBiomass + 0.0005) {
            throw makeConvertError(
              `পর্যাপ্ত মাছের বায়োমাস নেই! বর্তমান আনুমানিক ওজন: ${currentBiomass} কেজি, চাওয়া হয়েছে: ${kgToDeduct} কেজি`,
              400
            );
          }

          const fishCountToDeduct =
            unitLower === "pcs" || unitLower === "piece" || unitLower === "পিস"
              ? Math.round(qtyNum)
              : currentBiomass > 0
              ? Math.round((kgToDeduct / currentBiomass) * (batch.current_fish_count || 0))
              : Math.round(qtyNum);

          if (
            (unitLower === "pcs" || unitLower === "piece" || unitLower === "পিস") &&
            fishCountToDeduct > batch.current_fish_count
          ) {
            throw makeConvertError(
              `পুকুরে বর্তমান মাছ আছে ${batch.current_fish_count} টি, এর বেশি রূপান্তর করা সম্ভব নয়!`,
              400
            );
          }

          const newBiomass = round3(Math.max(0, currentBiomass - kgToDeduct));
          const newCount = Math.max(0, (batch.current_fish_count || 0) - fishCountToDeduct);

          await tx.fish_batches.update({
            where: { id: batch.id },
            data: {
              estimated_biomass_kg: new Prisma.Decimal(newBiomass.toFixed(3)),
              current_fish_count: newCount,
            },
          });

          // Sync any separate linked live FISH_BATCH:<id> product if present
          const batchProdRows = await tx.$queryRaw<
            Array<{ id: bigint; product_name: string }>
          >`SELECT id, product_name FROM products WHERE surface_finish = ${`FISH_BATCH:${batch.id}`} AND status != 'deleted' ORDER BY id ASC FOR UPDATE`;
          for (const bp of batchProdRows) {
            if (bp.product_name.trim().toLowerCase() !== trimmedName.toLowerCase()) {
              await tx.products.update({
                where: { id: bp.id },
                data: { quantity: newBiomass.toFixed(3) },
              });
            }
          }
        }
      }

      // 2. Determine target Category, Unit & Brand safely
      const [allCategories, allUnits, firstBrand] = await Promise.all([
        tx.categories.findMany({ select: { id: true, category_name: true } }),
        tx.units.findMany({ select: { id: true, unit_name: true } }),
        tx.brands.findFirst({ select: { id: true } }),
      ]);

      let brandId = firstBrand?.id;
      if (!brandId) {
        const createdBrand = await tx.brands.create({
          data: { name: "General", status: "active", user_id: userId },
          select: { id: true },
        });
        brandId = createdBrand.id;
      }

      const matchedCat = allCategories.find((c) => {
        const n = (c.category_name || "").toLowerCase();
        if (normalizedType === "CHICKEN")
          return n.includes("chick") || n.includes("poultry") || n.includes("মুরগি");
        if (normalizedType === "FISH")
          return n.includes("fish") || n.includes("মাছ") || n.includes("aqua");
        return n.includes("egg") || n.includes("ডিম");
      });
      let targetCategoryId = matchedCat?.id || allCategories[0]?.id;
      if (!targetCategoryId) {
        const catName =
          normalizedType === "CHICKEN"
            ? "মুরগি ও বাচ্চা (Poultry)"
            : normalizedType === "FISH"
            ? "মাছ (Fisheries)"
            : "ডিম (Poultry Eggs)";
        const createdCat = await tx.categories.create({
          data: { category_name: catName, status: "active", user_id: userId },
          select: { id: true },
        });
        targetCategoryId = createdCat.id;
      }

      const matchedUnit = allUnits.find((u) => {
        const n = (u.unit_name || "").toLowerCase();
        if (unitLower === "kg" || unitLower === "gram") return n.includes("kg") || n.includes("কেজি");
        if (unitLower === "hali") return n.includes("hali") || n.includes("হালি");
        if (unitLower === "khacha" || unitLower === "tray")
          return n.includes("tray") || n.includes("খাঁচা") || n.includes("ট্রে");
        if (unitLower === "dozen") return n.includes("dozen") || n.includes("ডজন");
        return n.includes("piece") || n.includes("pcs") || n.includes("পিস");
      });
      let targetUnitId = matchedUnit?.id || allUnits[0]?.id;
      if (!targetUnitId) {
        const unitLabel =
          unitLower === "kg" || unitLower === "gram"
            ? "কেজি (Kg)"
            : unitLower === "hali"
            ? "হালি (Hali)"
            : unitLower === "khacha" || unitLower === "tray"
            ? "খাঁচা / ট্রে (Tray)"
            : "পিস (Piece)";
        const createdUnit = await tx.units.create({
          data: { unit_name: unitLabel, status: "active", user_id: userId },
          select: { id: true },
        });
        targetUnitId = createdUnit.id;
      }

      // Commercial quantity preserving exact 3-decimal gram precision
      const addedCommercialQty = round3(unitLower === "gram" ? qtyNum / 1000 : qtyNum);

      // 3. Find & lock Target Product FOR UPDATE
      const flockTag = normalizedType === "CHICKEN" && sourceId ? `FLOCK:${sourceId}` : null;
      const chickenSizeGroup =
        normalizedType === "CHICKEN" ? String(metadata?.size_group || "LARGE") : null;
      const chickenWeight =
        normalizedType === "CHICKEN" && metadata?.weight ? String(metadata.weight).trim() : null;
      const chickenImg =
        normalizedType === "CHICKEN"
          ? chickenSizeGroup === "MEDIUM"
            ? "/images/products/chicken-medium.svg"
            : "/images/products/chicken-large.svg"
          : undefined;

      let existingProdRows = flockTag
        ? await tx.$queryRaw<
            Array<{
              id: bigint;
              quantity: string | null;
              sell_price: string | null;
              cost_price: string | null;
            }>
          >`SELECT id, quantity, sell_price, cost_price FROM products WHERE surface_finish = ${flockTag} AND status != 'deleted' ORDER BY id ASC LIMIT 1 FOR UPDATE`
        : [];

      if (existingProdRows.length === 0) {
        existingProdRows = await tx.$queryRaw<
          Array<{
            id: bigint;
            quantity: string | null;
            sell_price: string | null;
            cost_price: string | null;
          }>
        >`SELECT id, quantity, sell_price, cost_price FROM products WHERE product_name = ${trimmedName} AND status != 'deleted' ORDER BY id ASC LIMIT 1 FOR UPDATE`;
      }

      const existingProduct = existingProdRows[0] || null;
      if (existingProduct && eggDeductedProductId && existingProduct.id === eggDeductedProductId) {
        throw makeConvertError(
          "একক ডিমের স্টক ইতিমধ্যেই বিক্রয়যোগ্য পণ্য হিসেবে রয়েছে",
          400
        );
      }

      let productRecord;
      let finalStock = addedCommercialQty;
      if (existingProduct) {
        const currentQty = round3(parseFloat(existingProduct.quantity || "0") || 0);
        finalStock =
          normalizedType === "CHICKEN"
            ? round3(
                Math.min(
                  lockedFlockMaxBirds,
                  metadata?.replace_qty ? addedCommercialQty : currentQty + addedCommercialQty
                )
              )
            : round3(currentQty + addedCommercialQty);
        productRecord = await tx.products.update({
          where: { id: existingProduct.id },
          data: {
            product_name: trimmedName,
            quantity: String(finalStock),
            sell_price: String(
              sellPriceNum > 0 ? round2(sellPriceNum) : existingProduct.sell_price || "0"
            ),
            cost_price: String(
              costPriceNum > 0 ? round2(costPriceNum) : existingProduct.cost_price || "0"
            ),
            ...(flockTag ? { surface_finish: flockTag } : {}),
            ...(chickenSizeGroup ? { grade: chickenSizeGroup } : {}),
            ...(chickenWeight ? { door_side: chickenWeight } : {}),
            ...(chickenImg ? { img_url: chickenImg } : {}),
            status: "active",
            updated_at: new Date(),
          },
        });
      } else {
        const codeSuffix = Math.floor(1000 + Math.random() * 9000);
        const prefix =
          normalizedType === "EGG" ? "EGG" : normalizedType === "CHICKEN" ? "CHK" : "FSH";
        const generatedCode = [`PRD-${prefix}-${codeSuffix}`];
        finalStock =
          normalizedType === "CHICKEN"
            ? round3(Math.min(lockedFlockMaxBirds, addedCommercialQty))
            : addedCommercialQty;

        productRecord = await tx.products.create({
          data: {
            product_name: trimmedName,
            product_code: generatedCode,
            quantity: String(finalStock),
            cost_price: String(round2(costPriceNum)),
            sell_price: String(round2(sellPriceNum)),
            status: "active",
            category_id: targetCategoryId,
            unit_id: targetUnitId,
            brand_id: brandId,
            user_id: userId,
            ...(flockTag ? { surface_finish: flockTag } : {}),
            ...(chickenSizeGroup ? { grade: chickenSizeGroup } : {}),
            ...(chickenWeight ? { door_side: chickenWeight } : {}),
            ...(chickenImg ? { img_url: chickenImg } : {}),
          },
        });
      }

      // 4. Record Stock Movement preserving 3-decimal gram precision (.toFixed(3))
      const buCode = normalizedType === "EGG" || normalizedType === "CHICKEN" ? "POULTRY" : "FISH";
      const bu = await tx.business_units.findUnique({ where: { code: buCode } });

      await tx.stock_movements.create({
        data: {
          product_id: productRecord.id,
          business_unit_id: bu ? bu.id : null,
          movement_type: "STOCK_CONVERSION_INWARD",
          quantity: new Prisma.Decimal(addedCommercialQty.toFixed(3)),
          unit_price: new Prisma.Decimal(round2(costPriceNum).toFixed(2)),
          total_value: new Prisma.Decimal(round2(addedCommercialQty * costPriceNum).toFixed(2)),
          stock_after: new Prisma.Decimal(finalStock.toFixed(3)),
          reference_type: "STOCK_TO_PRODUCT_CONVERSION",
          reference_no: cnvNo,
          date: cnvDateCol,
          note: `খামার স্টক হতে বিক্রয়যোগ্য পণ্যে রূপান্তর: ${qtyNum} ${unit || "Pcs"} (${trimmedName})`,
          user_id: userId,
        },
      });

      return productRecord;
    });

    return NextResponse.json({
      status: "success",
      message: `${trimmedName} সফলভাবে বিক্রয়যোগ্য পণ্যে যুক্ত করা হয়েছে এবং স্টক থেকে সমন্বয় করা হয়েছে!`,
      data: {
        product_id: Number(result.id),
        product_name: result.product_name,
        total_quantity: result.quantity,
      },
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    console.error("Stock Convert to Product Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "পণ্য হিসেবে যুক্ত করতে ব্যর্থ হয়েছে" },
      { status: err?.statusCode || 400 }
    );
  }
}
