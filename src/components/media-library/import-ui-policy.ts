export const IMPORT_SOURCES = [
  { value: "all", label: "All sources" },
  { value: "products", label: "Products" },
  { value: "articles", label: "Articles" },
  { value: "website-content", label: "Hero & banners" },
  { value: "portfolio", label: "Portfolio & events" },
  { value: "success-stories", label: "Success stories" },
  { value: "brand-logos", label: "Brand & client logos" },
  { value: "other-content", label: "Other website content" },
] as const;
export type ImportSource = typeof IMPORT_SOURCES[number]["value"];
export type ImportRow = {
  status: "ready" | "existing" | "skipped" | "error";
  groups: string[]; models: string[]; references: number;
  reason?: string; archived?: boolean; publicId?: string; selectionToken?: string;
  metadata?: { url: string; originalName: string; width: number; height: number; bytes: number; format: string; altText: string | null };
};
export type Preview = { data: ImportRow[]; meta: { page: number; totalPages: number; totalCandidates: number; hasNext: boolean; unsupportedReferences: number; ready: number; existing: number; skipped: number; errors: number } };
export type ImportResult = { data: { index: number; status: "imported" | "existing" | "skipped"; reason?: string }[]; meta: { requested: number; imported: number; existing: number; skipped: number; dbWrites: number; cloudinaryWrites: number } };
export const PAGE_SIZE = 5;
export const COOLDOWN_MS = 2200;
// A conservative local expiry; the server remains authoritative.
export const REVIEW_WINDOW_MS = 9 * 60 * 1000;
export function safeImageUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  try { const u = new URL(url); return u.origin === "https://res.cloudinary.com" && !u.username && !u.password && !u.search && !u.hash && /^\/[a-zA-Z0-9_-]+\/image\/upload\/v\d+\//.test(u.pathname); }
  catch { return false; }
}
export function selectable(row: ImportRow) {
  return row.status === "ready" && typeof row.selectionToken === "string" && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(row.selectionToken) && safeImageUrl(row.metadata?.url);
}
export function eligibleIndices(rows: ImportRow[]) { return rows.map((r,i)=>selectable(r)?i:-1).filter(i=>i>=0).slice(0,PAGE_SIZE); }
export function importBody(rows: ImportRow[], selected: number[], reviewed: boolean, expiresAt: number, now = Date.now()) {
  if (!reviewed || now >= expiresAt || !selected.length || selected.length > PAGE_SIZE || new Set(selected).size !== selected.length || selected.some(i=>!Number.isInteger(i)||!rows[i]||!selectable(rows[i]))) throw new Error("Review 1–5 eligible images and refresh an expired preview.");
  return { confirmReviewed: true, selectionTokens: selected.map(i=>rows[i].selectionToken!) };
}
export function previewPath(source: ImportSource, page: number, q: string) {
  return "/admin/media-library/import/preview?"+new URLSearchParams({source,page:String(page),limit:String(PAGE_SIZE),q:q.trim()});
}
