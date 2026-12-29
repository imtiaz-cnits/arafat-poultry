import { NextRequest, NextResponse } from "next/server";

function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const bytes = base64UrlToUint8Array(segment);
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function isValidToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) return false;

  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;

    const [headerB64, payloadB64, signatureB64] = parts;
    const header = decodeBase64UrlJson<{ alg?: string }>(headerB64);
    if (!header || header.alg !== "HS256") return false;

    const payload = decodeBase64UrlJson<{ userId?: unknown; id?: unknown; exp?: unknown }>(payloadB64);
    const userId = Number(payload?.userId ?? payload?.id);
    if (!payload || !Number.isInteger(userId) || userId <= 0) return false;

    if (typeof payload.exp !== "number" || Date.now() >= payload.exp * 1000) {
      return false;
    }

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const signatureBytes = base64UrlToUint8Array(signatureB64);
    const dataBytes = encoder.encode(`${headerB64}.${payloadB64}`);
    return await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes as BufferSource,
      dataBytes as BufferSource
    );
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip static resources and API calls
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".") // file extensions like .png, .ico, .css
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get("token")?.value;
  const authenticated = await isValidToken(token);

  // If user is already authenticated and visits /login, redirect to /dashboard
  if (pathname === "/login") {
    if (authenticated) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.next();
  }

  // Allow direct access to the unlinked user registration route
  if (pathname === "/signup") {
    return NextResponse.next();
  }

  // If unauthenticated, redirect ANY protected page to /login immediately
  if (!authenticated) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // If authenticated and visiting root /, redirect to /dashboard
  if (pathname === "/") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, images, etc.
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
