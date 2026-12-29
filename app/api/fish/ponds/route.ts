import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { createPond, updatePond } from "@/lib/fish-service";
import { parseFiniteNonNegative, parsePositiveIntId } from "@/lib/financial-service";
import { recordActivity } from "@/lib/audit-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const ponds = await prisma.fish_ponds.findMany({
      orderBy: { id: "desc" },
      include: {
        fish_batches: {
          where: { status: { in: ["ACTIVE", "PARTIALLY_HARVESTED"] } },
          include: { fish_species: true },
        },
      },
    });

    return NextResponse.json({
      status: "success",
      data: ponds.map((p) => ({
        id: Number(p.id),
        pond_code: p.pond_code,
        pond_name: p.pond_name,
        location: p.location,
        area_decimal: Number(p.area_decimal),
        water_depth_feet: Number(p.water_depth_feet),
        status: p.status,
        note: p.note,
        active_batches: p.fish_batches.map((b) => ({
          id: Number(b.id),
          batch_no: b.batch_no,
          species_name: b.fish_species.species_name,
          current_fish_count: b.current_fish_count,
          estimated_biomass_kg: Number(b.estimated_biomass_kg),
        })),
      })),
    });
  } catch (error: unknown) {
    console.error("Fish Ponds GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: error instanceof Error ? error.message : "Failed to load fish ponds" },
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
    const { pond_code, pond_name, location, area_decimal, water_depth_feet, note } = body;

    if (!pond_code || !String(pond_code).trim() || !pond_name || !String(pond_name).trim()) {
      return NextResponse.json(
        { status: "fail", message: "পুকুর কোড ও নাম প্রদান করা আবশ্যক (Pond code and name are required)" },
        { status: 400 }
      );
    }

    const areaNum = parseFiniteNonNegative(area_decimal, 0);
    const depthNum = parseFiniteNonNegative(water_depth_feet, 5);
    if (areaNum === null || depthNum === null) {
      return NextResponse.json(
        { status: "fail", message: "পুকুরের আয়তন ও গভীরতা ০ বা তার বেশি সঠিক সংখ্যা হতে হবে" },
        { status: 400 }
      );
    }

    const pond = await createPond({
      pondCode: String(pond_code),
      pondName: String(pond_name),
      location,
      areaDecimal: areaNum,
      waterDepthFeet: depthNum,
      note,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "CREATE",
        module: "Fish Farming",
        entityId: String(pond.id),
        description: `Created fish pond "${pond.pond_name}" (${pond.pond_code}, Area: ${areaNum} decimal, Depth: ${depthNum} ft)`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      data: {
        id: Number(pond.id),
        pond_code: pond.pond_code,
        pond_name: pond.pond_name,
      },
      message: "পুকুর সফলভাবে তৈরি করা হয়েছে",
    });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { status: "fail", message: "এই পুকুর কোড ইতিমধ্যে বিদ্যমান রয়েছে" },
        { status: 409 }
      );
    }
    const err = error as Error & { statusCode?: number };
    console.error("Fish Ponds POST Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to create pond" },
      { status: err?.statusCode || 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) {
      return authResult.errorResponse;
    }

    const body = await req.json();
    const { id, pond_code, pond_name, location, area_decimal, water_depth_feet, status, note } = body;

    const pondId = parsePositiveIntId(id);
    if (!pondId || !pond_code || !String(pond_code).trim() || !pond_name || !String(pond_name).trim()) {
      return NextResponse.json(
        { status: "fail", message: "পুকুর আইডি, কোড এবং নাম প্রদান করা আবশ্যক" },
        { status: 400 }
      );
    }

    const areaNum =
      area_decimal !== undefined && area_decimal !== null && area_decimal !== ""
        ? parseFiniteNonNegative(area_decimal)
        : undefined;
    const depthNum =
      water_depth_feet !== undefined && water_depth_feet !== null && water_depth_feet !== ""
        ? parseFiniteNonNegative(water_depth_feet)
        : undefined;
    if (areaNum === null || depthNum === null) {
      return NextResponse.json(
        { status: "fail", message: "পুকুরের আয়তন ও গভীরতা ০ বা তার বেশি সঠিক সংখ্যা হতে হবে" },
        { status: 400 }
      );
    }

    const updated = await updatePond({
      id: pondId,
      pondCode: String(pond_code),
      pondName: String(pond_name),
      location,
      areaDecimal: areaNum,
      waterDepthFeet: depthNum,
      status,
      note,
      userId: authResult.user.id,
    });

    try {
      await recordActivity({
        req,
        userId: authResult.user.id,
        action: "UPDATE",
        module: "Fish Farming",
        entityId: String(updated.id),
        description: `Updated fish pond "${updated.pond_name}" (${updated.pond_code})`,
      });
    } catch {}

    return NextResponse.json({
      status: "success",
      data: {
        id: Number(updated.id),
        pond_code: updated.pond_code,
        pond_name: updated.pond_name,
      },
      message: "পুকুরের তথ্য সফলভাবে হালনাগাদ করা হয়েছে",
    });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { status: "fail", message: "এই পুকুর কোড ইতিমধ্যে অন্য পুকুরে ব্যবহৃত হয়েছে" },
        { status: 409 }
      );
    }
    const err = error as Error & { statusCode?: number };
    console.error("Fish Ponds PUT Error:", error);
    return NextResponse.json(
      { status: "fail", message: err?.message || "Failed to update pond" },
      { status: err?.statusCode || 500 }
    );
  }
}
