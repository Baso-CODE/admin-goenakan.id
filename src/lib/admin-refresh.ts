// ADR4: only same-origin admin paths may be used as login return targets.
const ADMIN_PREFIXES = ["/admin-sales", "/admin-invoice", "/admin-article", "/super-admin"];

export function safeAdminReturnPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 4096 || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value, "https://admin.invalid");
    if (url.origin !== "https://admin.invalid" || /%2f|%5c|%00/i.test(url.pathname)) return null;
    if (!ADMIN_PREFIXES.some((prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`))) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return null; }
}

export function adminLoginUrl(returnPath: unknown): string {
  const safe = safeAdminReturnPath(returnPath);
  return safe ? `/login?${new URLSearchParams({ returnTo: safe })}` : "/login";
}

export function currentAdminLoginUrl(): string {
  if (typeof window === "undefined") return "/login";
  return adminLoginUrl(window.location.pathname + window.location.search + window.location.hash);
}

export function readAdminPageState(key: string): unknown {
  try { return JSON.parse(sessionStorage.getItem(key) ?? "null"); } catch { return null; }
}

export function writeAdminPageState(key: string, value: unknown): void {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* Storage may be unavailable. */ }
}

export function parseClientListState(value: unknown) {
  const v = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const date = (x: unknown) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x)) ? x : "";
  return {
    page: typeof v.page === "number" && Number.isSafeInteger(v.page) && v.page > 0 && v.page <= 100000 ? v.page : 1,
    search: typeof v.search === "string" ? v.search.slice(0, 500) : "",
    type: typeof v.type === "string" && ["ALL", "B2B", "B2C"].includes(v.type) ? v.type : "ALL",
    status: typeof v.status === "string" && ["ALL", "OFFICIAL", "POTENTIAL"].includes(v.status) ? v.status : "ALL",
    startDate: date(v.startDate),
    endDate: date(v.endDate),
  };
}

export function parseClientEditTab(value: unknown, clientType: string): string {
  const allowed = clientType === "B2B" ? ["info-dasar", "detail", "alamat", "brand", "pic"] : ["info-dasar", "detail", "alamat"];
  return typeof value === "string" && allowed.includes(value) ? value : "info-dasar";
}
