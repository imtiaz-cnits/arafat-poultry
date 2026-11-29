import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  getStageAgeConfig,
  saveStageAgeConfig,
  DEFAULT_STAGE_AGE_CONFIG,
  StageAgeDomain,
} from "@/lib/age-stage-config";

export const dynamic = "force-dynamic";

function parseDomain(raw: string | null | undefined): StageAgeDomain | null {
  const val = String(raw || "").trim().toUpperCase();
  if (val === "POULTRY" || val === "CHICKEN") return "POULTRY";
  if (val === "FISH") return "FISH";
  return null;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const domain = parseDomain(searchParams.get("type"));

    if (domain) {
      const config = await getStageAgeConfig(domain);
      return NextResponse.json({ status: "success", data: config });
    }

    const [poultry, fish] = await Promise.all([
      getStageAgeConfig("POULTRY"),
      getStageAgeConfig("FISH"),
    ]);

    return NextResponse.json({
      status: "success",
      data: { poultry, fish },
    });
  } catch (error: any) {
    console.error("Stage Age Config GET Error:", error);
    return NextResponse.json(
      { status: "fail", message: error?.message || "বয়স নির্ধারণ তথ্য লোড করা যায়নি" },
      { status: 500 }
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
    const domain = parseDomain(body.type);
    if (!domain) {
      return NextResponse.json(
        { status: "fail", message: "সঠিক ধরন (POULTRY বা FISH) নির্বাচন করুন" },
        { status: 400 }
      );
    }

    if (body.reset) {
      const resetCfg = await saveStageAgeConfig(domain, DEFAULT_STAGE_AGE_CONFIG);
      return NextResponse.json({
        status: "success",
        data: resetCfg,
        message: "বয়সের ধাপ ডিফল্ট মানে রিসেট করা হয়েছে",
      });
    }

    const stage1MaxDays = Number(body.stage1MaxDays);
    const stage2MaxDays = Number(body.stage2MaxDays);

    if (!Number.isFinite(stage1MaxDays) || stage1MaxDays < 1) {
      return NextResponse.json(
        { status: "fail", message: "১ম ধাপের সর্বোচ্চ বয়স কমপক্ষে ১ দিন হতে হবে" },
        { status: 400 }
      );
    }
    if (!Number.isFinite(stage2MaxDays) || stage2MaxDays <= stage1MaxDays) {
      return NextResponse.json(
        { status: "fail", message: "২য় ধাপের সর্বোচ্চ বয়স অবশ্যই ১ম ধাপের চেয়ে বেশি হতে হবে" },
        { status: 400 }
      );
    }

    const saved = await saveStageAgeConfig(domain, {
      stage1MaxDays,
      stage2MaxDays,
    });

    return NextResponse.json({
      status: "success",
      data: saved,
      message: "বয়সের ধাপ সফলভাবে সংরক্ষণ করা হয়েছে!",
    });
  } catch (error: any) {
    console.error("Stage Age Config PUT Error:", error);
    return NextResponse.json(
      { status: "fail", message: error?.message || "বয়স নির্ধারণ সংরক্ষণ করা যায়নি" },
      { status: 500 }
    );
  }
}
