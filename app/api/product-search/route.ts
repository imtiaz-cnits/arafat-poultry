import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/error-utils";

export const dynamic = "force-dynamic";

type SearchableProduct = Prisma.productsGetPayload<{
  include: {
    categories: true;
    brands: true;
    units: true;
  };
}>;

function formatProduct(p: SearchableProduct) {
  let codes: string[] = [];
  if (p.product_code) {
    try {
      codes = Array.isArray(p.product_code)
        ? p.product_code.map(String)
        : JSON.parse(String(p.product_code));
      if (!Array.isArray(codes)) codes = [String(p.product_code)];
    } catch {
      codes = [String(p.product_code)];
    }
  }

  return {
    id: Number(p.id),
    name: p.product_name,
    product_name: p.product_name,
    primary_code: codes[0] || "",
    display_codes: codes.join(", "),
    all_codes: codes,
    cost_price: parseFloat(p.cost_price || "0"),
    sell_price: parseFloat(p.sell_price || "0"),
    quantity: parseFloat(p.quantity || "0"),
    category_id: p.category_id ? Number(p.category_id) : null,
    brand_id: p.brand_id ? Number(p.brand_id) : null,
    unit_id: p.unit_id ? Number(p.unit_id) : null,
    category: p.categories?.category_name || "N/A",
    brand: p.brands?.name || "N/A",
    unit: p.units?.unit_name || "Pcs",
    tile_size: p.tile_size || null,
    sqft_per_box: p.sqft_per_box ? parseFloat(p.sqft_per_box) : null,
    pcs_per_box: p.pcs_per_box ? parseInt(p.pcs_per_box) : null,
    grade: p.grade || null,
    surface_finish: p.surface_finish || null,
    img_url: p.img_url || null,
    status: p.status,
  };
}

async function handleBarcodeSearch(query: string, allowNameFallback: boolean = false) {
  if (!query || !query.trim()) {
    return NextResponse.json({ status: "fail", message: "Search code required" }, { status: 400 });
  }

  const trimmed = query.trim().toLowerCase();
  const escapedLike = trimmed.replace(/[\\%_]/g, "\\$&");
  const likePattern = `%${escapedLike}%`;

  const extractCodes = (rawCode: unknown): string[] => {
    if (!rawCode) return [];
    try {
      const parsed = Array.isArray(rawCode) ? rawCode : JSON.parse(String(rawCode));
      return Array.isArray(parsed) ? parsed.map((c) => String(c)) : [String(rawCode)];
    } catch {
      return [String(rawCode)];
    }
  };

  // Fast-path exact primary key lookup when numeric ID matches directly
  if (/^\d+$/.test(trimmed)) {
    const byId = await prisma.products.findFirst({
      where: {
        id: BigInt(trimmed),
        status: "active",
      },
      include: {
        categories: true,
        brands: true,
        units: true,
      },
    });
    if (byId) {
      const formatted = formatProduct(byId);
      return NextResponse.json({
        status: "success",
        product: formatted,
        ...(allowNameFallback ? { data: [formatted] } : {}),
      });
    }
  }

  // Bounded SQL candidate lookup: avoids loading all active products + relations into memory
  const candidateRows = allowNameFallback
    ? await prisma.$queryRaw<Array<{ id: bigint }>>`
        SELECT id
        FROM products
        WHERE status = 'active'
          AND (
            CAST(id AS CHAR) = ${trimmed}
            OR LOWER(CAST(product_code AS CHAR)) LIKE ${likePattern}
            OR LOWER(product_name) LIKE ${likePattern}
          )
        ORDER BY id DESC
        LIMIT 25
      `
    : await prisma.$queryRaw<Array<{ id: bigint }>>`
        SELECT id
        FROM products
        WHERE status = 'active'
          AND (
            CAST(id AS CHAR) = ${trimmed}
            OR LOWER(CAST(product_code AS CHAR)) LIKE ${likePattern}
          )
        ORDER BY id DESC
        LIMIT 25
      `;

  const candidateIds = candidateRows.map((r) => r.id);
  const candidates =
    candidateIds.length > 0
      ? await prisma.products.findMany({
          where: {
            id: { in: candidateIds },
            status: "active",
          },
          include: {
            categories: true,
            brands: true,
            units: true,
          },
          orderBy: { id: "desc" },
        })
      : [];

  let matched =
    candidates.find((p) => String(p.id) === trimmed) ||
    candidates.find((p) => extractCodes(p.product_code).some((c) => c.toLowerCase() === trimmed)) ||
    candidates.find((p) => extractCodes(p.product_code).some((c) => c.toLowerCase().includes(trimmed)));

  if (!matched && allowNameFallback && candidates.length > 0) {
    matched =
      candidates.find((p) => p.product_name.toLowerCase() === trimmed) ||
      candidates[0];
  }

  if (matched) {
    const formattedMatch = formatProduct(matched);
    return NextResponse.json({
      status: "success",
      product: formattedMatch,
      ...(allowNameFallback ? { data: candidates.map(formatProduct) } : {}),
    });
  }

  return NextResponse.json({ status: "error", message: "Product not found" }, { status: 404 });
}

export async function GET(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const { searchParams } = new URL(req.url);
    const strictCode =
      searchParams.get("code") ||
      searchParams.get("barcode") ||
      searchParams.get("product_id");
    const keywordQuery = searchParams.get("query") || searchParams.get("q");
    const query = strictCode || keywordQuery || "";

    return await handleBarcodeSearch(query, !strictCode && Boolean(keywordQuery));
  } catch (error: unknown) {
    return NextResponse.json({ status: "fail", message: getErrorMessage(error) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (authResult.errorResponse) return authResult.errorResponse;
    const body = await req.json().catch(() => ({}));
    const strictCode =
      body.code ||
      body.barcode ||
      body.product_id;
    const keywordQuery = body.query || body.q;
    const query = strictCode || keywordQuery || "";

    return await handleBarcodeSearch(String(query), !strictCode && Boolean(keywordQuery));
  } catch (error: unknown) {
    return NextResponse.json({ status: "fail", message: getErrorMessage(error) }, { status: 500 });
  }
}
