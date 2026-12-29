import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
  getFlockDetailsWithAnalytics,
  parseFlockNoteMetadata,
  computeThreeStagePoultryMetrics,
} from "@/lib/poultry-service";
import { recordStockMovement } from "@/lib/stock-service";
import { getStageAgeConfig } from "@/lib/age-stage-config";
import { calculateAgeInMonthsAndDays } from "@/lib/unit-service";
import {
  parseFiniteNonNegative,
  parsePositiveIntId,
  round2,
  toDhakaDateColumn,
} from "@/lib/financial-service";

export const dynamic = "force-dynamic";

function makeFlockRouteError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode?: number };
  err.statusCode = statusCode;
  return err;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const { id } = await params;
    const flockId = parsePositiveIntId(id);
    if (!flockId) {
      return NextResponse.json({ status: "fail", message: "সঠিক ফ্লক আইডি প্রদান করুন" }, { status: 400 });
    }

    const flock = await getFlockDetailsWithAnalytics(flockId);
    if (!flock) {
      return NextResponse.json(
        { status: "fail", message: "ফ্লক পাওয়া যায়নি" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      status: "success",
      data: flock,
    });
  } catch (error: unknown) {
    console.error("Flock Detail GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: error instanceof Error ? error.message : "Failed to load flock details" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    const { id } = await params;
    const flockId = parsePositiveIntId(id);
    if (!flockId) {
      return NextResponse.json({ status: "fail", message: "সঠিক ফ্লক আইডি প্রদান করুন" }, { status: 400 });
    }

    const body = await req.json();
    const {
      shed_name,
      breed,
      current_birds,
      initial_chicks_count,
      housing_date,
      status,
      note,
    } = body;

    const parsedInitial =
      initial_chicks_count !== undefined
        ? parseFiniteNonNegative(initial_chicks_count)
        : undefined;
    const parsedCurrent =
      current_birds !== undefined ? parseFiniteNonNegative(current_birds) : undefined;
    const parsedSellPrice =
      body.sell_price !== undefined && body.sell_price !== null && body.sell_price !== ""
        ? parseFiniteNonNegative(body.sell_price)
        : undefined;

    if (
      parsedInitial === null ||
      (parsedInitial !== undefined && !Number.isInteger(parsedInitial)) ||
      parsedCurrent === null ||
      (parsedCurrent !== undefined && !Number.isInteger(parsedCurrent)) ||
      parsedSellPrice === null
    ) {
      return NextResponse.json(
        { status: "fail", message: "মুরগির সংখ্যা ও বিক্রয় মূল্য ০ বা তার বেশি সঠিক সংখ্যা হতে হবে" },
        { status: 400 }
      );
    }
    if (housing_date && isNaN(new Date(housing_date).getTime())) {
      return NextResponse.json({ status: "fail", message: "সঠিক তারিখ প্রদান করুন" }, { status: 400 });
    }

    const poultryStageConfig = await getStageAgeConfig("POULTRY");

    const updated = await prisma.$transaction(async (tx) => {
      const lockedFlocks = await tx.$queryRaw<
        Array<{
          id: bigint;
          flock_code: string;
          shed_name: string;
          breed: string;
          initial_chicks_count: number;
          current_birds_count: number;
          housing_date: Date;
          status: string;
          note: string | null;
        }>
      >`SELECT id, flock_code, shed_name, breed, initial_chicks_count, current_birds_count, housing_date, status, note FROM poultry_flocks WHERE id = ${flockId} FOR UPDATE`;
      const existing = lockedFlocks[0];
      if (!existing) {
        throw makeFlockRouteError("ফ্লক পাওয়া যায়নি", 404);
      }

      const flockTag = `FLOCK:${flockId}`;
      const lockedProds = await tx.$queryRaw<
        Array<{ id: bigint; quantity: string | null; cost_price: string | null }>
      >`SELECT id, quantity, cost_price FROM products WHERE surface_finish = ${flockTag} AND status != 'deleted' ORDER BY id ASC FOR UPDATE`;

      const nextInitial =
        parsedInitial !== undefined ? Math.floor(parsedInitial) : existing.initial_chicks_count;
      const nextHousingDateCol = housing_date
        ? toDhakaDateColumn(housing_date)
        : existing.housing_date;
      const effectiveNote = note !== undefined ? note : existing.note;

      let nextCurrentBirds = existing.current_birds_count;
      if (parsedCurrent !== undefined) {
        nextCurrentBirds = Math.floor(parsedCurrent);
      } else if (parsedInitial !== undefined) {
        // Sum exact recorded mortality inside transaction
        const mortLogs = await tx.audit_logs.findMany({
          where: {
            entity_type: "POULTRY_MORTALITY",
            entity_id: String(flockId),
          },
          select: { new_values: true },
        });
        const recordedMortality = mortLogs.reduce((sum, log) => {
          try {
            const parsed =
              typeof log.new_values === "string"
                ? JSON.parse(log.new_values)
                : (log.new_values as Record<string, unknown> | null);
            return sum + Number(parsed?.mortality_count || 0);
          } catch {
            return sum;
          }
        }, 0);

        // Compute average bird weight to safely normalize legacy kg-unit sales without [SOLD_PCS:]
        const age = calculateAgeInMonthsAndDays(nextHousingDateCol, new Date());
        const noteMeta = parseFlockNoteMetadata(effectiveNote);
        const stageMetrics = computeThreeStagePoultryMetrics(
          age.totalDays,
          existing.current_birds_count,
          noteMeta.initWeightNum,
          poultryStageConfig
        );
        const avgBirdKg = Math.max(0.25, stageMetrics.avg_weight_g / 1000);

        // Count sold birds from [SOLD_PCS:<n>] metadata in stock_movements (NOT raw kg order_details.quantity!)
        const linkedProdIds = lockedProds.map((p) => p.id);
        const poultrySaleMovements = await tx.stock_movements.findMany({
          where: {
            movement_type: "SALE_OUTWARD",
            OR: [
              { note: { contains: `[FLOCK:${flockId}]` } },
              ...(linkedProdIds.length > 0 ? [{ product_id: { in: linkedProdIds } }] : []),
            ],
          },
          select: {
            quantity: true,
            note: true,
            reference_id: true,
          },
        });

        let soldBirds = 0;
        const movedOrderIds = new Set<string>();
        for (const m of poultrySaleMovements) {
          if (m.reference_id) movedOrderIds.add(String(m.reference_id));
          const noteStr = m.note || "";
          const pcsMatch = noteStr.match(/\[SOLD_PCS:(\d+)\]/);
          if (pcsMatch) {
            soldBirds += parseInt(pcsMatch[1], 10);
          } else if (/\(([\d.]+)\s*(kg|কেজি)/i.test(noteStr)) {
            soldBirds += Math.max(1, Math.round(Number(m.quantity || 0) / avgBirdKg));
          } else {
            soldBirds += Math.round(Number(m.quantity || 0));
          }
        }

        // Legacy fallback only for order_details whose order had zero SALE_OUTWARD stock movements
        if (linkedProdIds.length > 0) {
          const orphanDetails = await tx.order_details.findMany({
            where: {
              product_id: { in: linkedProdIds },
              ...(movedOrderIds.size > 0
                ? { order_id: { notIn: Array.from(movedOrderIds).map((oid) => BigInt(oid)) } }
                : {}),
            },
            select: { quantity: true },
          });
          for (const d of orphanDetails) {
            soldBirds += Math.round(parseFloat(String(d.quantity || "0")) || 0);
          }
        }

        nextCurrentBirds = Math.max(0, nextInitial - recordedMortality - soldBirds);
      }

      const flockRec = await tx.poultry_flocks.update({
        where: { id: flockId },
        data: {
          shed_name: shed_name !== undefined ? String(shed_name).trim() : existing.shed_name,
          breed: breed !== undefined ? String(breed).trim() : existing.breed,
          current_birds_count: nextCurrentBirds,
          initial_chicks_count: nextInitial,
          housing_date: nextHousingDateCol,
          status: status ?? existing.status,
          note: effectiveNote,
        },
      });

      // Sync linked commercial products via recordStockMovement
      if (lockedProds.length > 0) {
        const poultryBu = await tx.business_units.findUnique({ where: { code: "POULTRY" } });
        const todayCol = toDhakaDateColumn(new Date());
        for (const prod of lockedProds) {
          const curProdQty = Math.round(parseFloat(prod.quantity || "0") || 0);
          const diff = nextCurrentBirds - curProdQty;
          if (diff !== 0) {
            await recordStockMovement(
              {
                productId: prod.id,
                businessUnitId: poultryBu?.id || null,
                movementType: "ADJUSTMENT",
                adjustmentDirection: diff > 0 ? "IN" : "OUT",
                quantity: Math.abs(diff),
                unitPrice: round2(parseFloat(prod.cost_price || "0") || 0),
                referenceType: "ADJUSTMENT",
                referenceNo: `FLKSYNC-${existing.flock_code}`,
                date: todayCol,
                note: `Flock update sync (${flockRec.shed_name}): ${curProdQty} -> ${nextCurrentBirds} birds`,
                userId: authResult.user.id,
              },
              tx
            );
          }
          if (body.weight_display || parsedSellPrice !== undefined) {
            await tx.products.update({
              where: { id: prod.id },
              data: {
                ...(body.weight_display ? { door_side: String(body.weight_display).trim() } : {}),
                ...(parsedSellPrice !== undefined && parsedSellPrice > 0
                  ? { sell_price: round2(parsedSellPrice).toFixed(2) }
                  : {}),
              },
            });
          }
        }
      }

      return flockRec;
    });

    return NextResponse.json({
      status: "success",
      message: "মুরগির শেড সফলভাবে আপডেট করা হয়েছে",
      data: {
        ...updated,
        id: Number(updated.id),
      },
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    return NextResponse.json(
      { status: "fail", message: err?.message || "আপডেট করা যায়নি" },
      { status: err?.statusCode || 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    const { id } = await params;
    const flockId = parsePositiveIntId(id);
    if (!flockId) {
      return NextResponse.json({ status: "fail", message: "সঠিক ফ্লক আইডি প্রদান করুন" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      const lockedFlocks = await tx.$queryRaw<
        Array<{ id: bigint }>
      >`SELECT id FROM poultry_flocks WHERE id = ${flockId} FOR UPDATE`;
      if (!lockedFlocks[0]) {
        throw makeFlockRouteError("ফ্লক পাওয়া যায়নি", 404);
      }

      const eggCollCount = await tx.egg_collections.count({ where: { flock_id: flockId } });
      if (eggCollCount > 0) {
        throw makeFlockRouteError(
          "এই শেড/ফ্লকে ডিম সংগ্রহের রেকর্ড বিদ্যমান থাকায় মুছে ফেলা সম্ভব নয়!",
          400
        );
      }

      await tx.poultry_flocks.delete({ where: { id: flockId } });
    });

    return NextResponse.json({
      status: "success",
      message: "মুরগির শেড/ফ্লক সফলভাবে মুছে ফেলা হয়েছে",
    });
  } catch (error: unknown) {
    const err = error as Error & { statusCode?: number };
    return NextResponse.json(
      { status: "fail", message: err?.message || "মুছে ফেলা যায়নি" },
      { status: err?.statusCode || 500 }
    );
  }
}

