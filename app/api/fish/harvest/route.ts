import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { recordHarvest } from "@/lib/fish-service";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

function parseFishSaleMeta(note?: string | null) {
  if (!note) return null;
  const marker = "[FISH_SALE_META:";
  const idx = note.indexOf(marker);
  if (idx === -1) return null;
  const start = idx + marker.length;
  const end = note.lastIndexOf("]");
  if (end <= start) return null;
  try {
    return JSON.parse(note.slice(start, end));
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const { batch_id, product_id, harvest_type, fish_count, total_weight_kg, date, note } = body;

    if (
      !batch_id ||
      !product_id ||
      !fish_count ||
      Number(fish_count) <= 0 ||
      !total_weight_kg ||
      Number(total_weight_kg) <= 0
    ) {
      return NextResponse.json(
        {
          status: "fail",
          message: "ব্যাচ, বিক্রয়যোগ্য পণ্য, মাছের সংখ্যা এবং মোট ওজন প্রদান করা আবশ্যক",
        },
        { status: 400 }
      );
    }

    const result = await recordHarvest({
      batchId: batch_id,
      productId: product_id,
      harvestType: harvest_type === "FINAL" ? "FINAL" : "PARTIAL",
      fishCount: Number(fish_count),
      totalWeightKg: Number(total_weight_kg),
      date: date ? new Date(date) : new Date(),
      note,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "HARVEST",
        module: "Fish Farming",
        description: `Recorded fish harvest: ${total_weight_kg} kg (${fish_count} fish) from Batch #${batch_id} into inventory`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      data: {
        ...result,
        harvestId: Number(result.harvestId),
      },
      message: `${harvest_type === "FINAL" ? "চূড়ান্ত" : "আংশিক"} মাছ আহরণ সফলভাবে সম্পন্ন ও ইনভেন্টরিতে যুক্ত হয়েছে`,
    });
  } catch (error: any) {
    console.error("Fish Harvest POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: error?.message || "Failed to record fish harvest" },
      { status: 500 }
    );
  }
}

/**
 * PUT: Edit a Fish Sale / Ledger Record from মাছের হিসাব page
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
      fish_name,
      pond_name,
      age,
      weight,
      qty,
      unit = "Kg",
      rate,
      date,
      note,
    } = body;

    if (!id) {
      return NextResponse.json({ status: "fail", message: "রেকর্ড আইডি আবশ্যক" }, { status: 400 });
    }

    const harvest = await prisma.fish_harvests.findUnique({
      where: { id: BigInt(id) },
      include: {
        fish_batches: { include: { fish_ponds: true, fish_species: true } },
      },
    });
    if (!harvest) {
      return NextResponse.json({ status: "fail", message: "মাছের হিসাব রেকর্ড পাওয়া যায়নি" }, { status: 404 });
    }

    const existingMeta = parseFishSaleMeta(harvest.note) || {};
    const nextFishName = String(fish_name ?? existingMeta.fish_name ?? harvest.fish_batches.fish_species.species_name).trim();
    const nextPondName = String(pond_name ?? existingMeta.pond_name ?? harvest.fish_batches.fish_ponds.pond_name).trim();
    const nextAge = String(age ?? existingMeta.age ?? "—").trim();
    const nextWeight = String(weight ?? existingMeta.weight ?? "—").trim();
    const nextQty = Number(qty ?? existingMeta.qty ?? Number(harvest.total_weight_kg));
    const nextUnit = String(unit ?? existingMeta.unit ?? "Kg");
    const nextRate = Number(rate ?? existingMeta.rate ?? Number(harvest.cost_per_kg));
    const uLower = nextUnit.toLowerCase();

    let kgEquivalent = 0;
    let fishCount = 0;
    if (uLower === "mon" || uLower === "মণ") {
      kgEquivalent = Number((nextQty * 40).toFixed(3));
    } else if (uLower === "kg" || uLower === "কেজি") {
      kgEquivalent = Number(nextQty.toFixed(3));
    } else if (uLower === "gram" || uLower === "গ্রাম") {
      kgEquivalent = Number((nextQty / 1000).toFixed(3));
    } else {
      fishCount = Math.max(1, Math.round(nextQty));
    }
    const monEquivalent = Number((kgEquivalent / 40).toFixed(3));
    const totalAmount = Number((nextQty * nextRate).toFixed(2));

    const updatedMeta = {
      ...existingMeta,
      fish_name: nextFishName,
      pond_name: nextPondName,
      age: nextAge,
      weight: nextWeight,
      qty: nextQty,
      unit: nextUnit,
      rate: nextRate,
      total_amount: totalAmount,
      kg_equivalent: kgEquivalent,
      mon_equivalent: monEquivalent,
      note: note !== undefined ? String(note).trim() : (existingMeta.note || ""),
    };

    await prisma.fish_harvests.update({
      where: { id: BigInt(id) },
      data: {
        fish_count: fishCount,
        total_weight_kg: new Prisma.Decimal(kgEquivalent.toFixed(3)),
        cost_allocated: new Prisma.Decimal(totalAmount.toFixed(2)),
        cost_per_kg: new Prisma.Decimal((kgEquivalent > 0 ? totalAmount / kgEquivalent : nextRate).toFixed(2)),
        date: date ? new Date(date) : harvest.date,
        note: `বিক্রয় মেমো #${harvest.harvest_no} | [FISH_SALE_META:${JSON.stringify(updatedMeta)}]`,
      },
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "UPDATE",
        module: "Fish Farming",
        entityId: String(id),
        description: `Updated fish record #${id}: ${nextFishName} (${nextPondName}) - ${nextQty} ${nextUnit} = ৳${totalAmount}`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      message: "মাছের হিসাব সফলভাবে হালনাগাদ করা হয়েছে!",
    });
  } catch (error: any) {
    console.error("Fish Harvest PUT Error:", error);
    return NextResponse.json(
      { status: "fail", message: error?.message || "আপডেট করা যায়নি" },
      { status: 500 }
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
    if (!id) {
      return NextResponse.json({ status: "fail", message: "Harvest ID is required" }, { status: 400 });
    }

    const harvest = await prisma.fish_harvests.findUnique({
      where: { id: BigInt(id) },
    });

    if (!harvest) {
      return NextResponse.json({ status: "fail", message: "রেকর্ড পাওয়া যায়নি" }, { status: 404 });
    }

    const isManualSale = Boolean(parseFishSaleMeta(harvest.note));

    await prisma.$transaction(async (tx) => {
      if (!isManualSale) {
        // Revert product stock and batch stats for legacy harvest records
        const prod = await tx.products.findUnique({ where: { id: harvest.product_id } });
        if (prod) {
          const currentQty = parseFloat(prod.quantity || "0");
          const newQty = Math.max(0, currentQty - Number(harvest.total_weight_kg));
          await tx.products.update({
            where: { id: harvest.product_id },
            data: { quantity: newQty.toString() },
          });
        }

        const batch = await tx.fish_batches.findUnique({ where: { id: harvest.batch_id } });
        if (batch) {
          await tx.fish_batches.update({
            where: { id: harvest.batch_id },
            data: {
              current_fish_count: batch.current_fish_count + harvest.fish_count,
              total_harvested_count: Math.max(0, batch.total_harvested_count - harvest.fish_count),
              total_harvested_kg: new Prisma.Decimal(
                Math.max(0, Number(batch.total_harvested_kg) - Number(harvest.total_weight_kg)).toFixed(3)
              ),
              total_harvested_cost: new Prisma.Decimal(
                Math.max(0, Number(batch.total_harvested_cost) - Number(harvest.cost_allocated)).toFixed(2)
              ),
              status: "ACTIVE",
            },
          });
        }
      }

      await tx.fish_harvests.delete({
        where: { id: BigInt(id) },
      });
    });

    return NextResponse.json({
      status: "success",
      message: "মাছের হিসাব রেকর্ড সফলভাবে মুছে ফেলা হয়েছে!",
    });
  } catch (error: any) {
    console.error("Fish Harvest DELETE Error:", error);
    return NextResponse.json(
      { status: "fail", message: error?.message || "মুছে ফেলা যায়নি" },
      { status: 500 }
    );
  }
}
