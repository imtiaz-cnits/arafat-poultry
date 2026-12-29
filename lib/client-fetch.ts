// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Mirrors native Response.json(): Promise<any> for backward-compatible callers
export interface SafeFetchResult<T = any> {
  ok: boolean;
  status: number;
  aborted: boolean;
  data: T | null;
  errorMessage?: string;
}

/**
 * Safely parses JSON from fetch responses, guarding against HTML error pages
 * (500/502) and treating AbortError cleanly without false UI error toasts.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Mirrors native Response.json(): Promise<any> when generic T is omitted
export async function safeFetchJson<T = any>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<SafeFetchResult<T>> {
  try {
    const res = await fetch(input, init);
    const contentType = res.headers.get("content-type") || "";
    const text = await res.text();

    let parsed: T | null = null;
    if (text) {
      const trimmed = text.trim();
      if (contentType.includes("application/json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
        try {
          parsed = JSON.parse(trimmed) as T;
        } catch {
          parsed = null;
        }
      }
    }

    if (!res.ok) {
      const msg =
        (parsed && typeof parsed === "object" && "message" in parsed
          ? String((parsed as { message?: unknown }).message || "")
          : "") || `HTTP ${res.status}`;
      return {
        ok: false,
        status: res.status,
        aborted: false,
        data: parsed,
        errorMessage: msg,
      };
    }

    if (parsed === null && text.trim().length > 0) {
      return {
        ok: false,
        status: res.status,
        aborted: false,
        data: null,
        errorMessage: "সার্ভার থেকে অপ্রত্যাশিত রেসপন্স এসেছে",
      };
    }

    return {
      ok: true,
      status: res.status,
      aborted: false,
      data: parsed,
    };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, status: 0, aborted: true, data: null };
    }
    if (err && typeof err === "object" && (err as { name?: string }).name === "AbortError") {
      return { ok: false, status: 0, aborted: true, data: null };
    }
    return {
      ok: false,
      status: 0,
      aborted: false,
      data: null,
      errorMessage: err instanceof Error ? err.message : "নেটওয়ার্ক সংযোগ বিচ্ছিন্ন হয়েছে",
    };
  }
}
