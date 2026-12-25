export const statuses = ["UNPAID", "DUE_TODAY", "DUE_SOON", "OVERDUE", "PAID", "CANCELLED"] as const;
export type DisplayStatus = typeof statuses[number];
export const statusLabels: Record<DisplayStatus, string> = {
  UNPAID: "Belum dibayar", DUE_TODAY: "Jatuh tempo hari ini",
  DUE_SOON: "Segera jatuh tempo", OVERDUE: "Lewat jatuh tempo", PAID: "Lunas", CANCELLED: "Dibatalkan",
};
export type BillForm = {
  provider: string; reference: string; name: string; amount: string;
  currencyCode: string; dueDate: string; note: string;
};
export type Bill = Omit<BillForm, "note"> & {
  id: string; version: number; status: "UNPAID" | "PAID" | "CANCELLED";
  displayStatus: DisplayStatus; note: string | null;
};
type Bucket = { amount: string; count: number };
export type BillList = {
  asOf: string; through: string; data: Bill[]; currencies: { code: string; name: string }[];
  summary: { currencyCode: string; outstanding: Bucket; overdue: Bucket; dueSoon: Bucket }[];
  meta: { page: number; perPage: number; total: number };
};
export function formatBillAmount(code: string, amount: string) {
  // Avoid converting exact Decimal strings to IEEE floating point.
  const [integer, fraction = ""] = amount.split(".");
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return code + " " + grouped + (fraction && /[1-9]/.test(fraction) ? "," + fraction : "");
}
export function blankBill(currencies: BillList["currencies"]): BillForm {
  return { provider: "", reference: "", name: "", amount: "", currencyCode: currencies.some(c => c.code === "IDR") ? "IDR" : currencies[0]?.code ?? "", dueDate: "", note: "" };
}
export function canWrite(role: string | undefined, permissions: string[] | undefined, action: "create" | "update") {
  return role === "SUPER_ADMIN" || Boolean(permissions?.includes("read_finance") && permissions.includes(action + "_finance"));
}
export function toForm(bill: Bill): BillForm {
  const { provider, reference, name, amount, currencyCode, dueDate, note } = bill;
  return { provider, reference, name, amount, currencyCode, dueDate, note: note ?? "" };
}
export const dateLabel = (value: string) => new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", dateStyle: "medium" }).format(new Date(value + "T00:00:00Z"));
const money = (v: unknown) => typeof v === "string" && /^\d+\.\d{2}$/.test(v);
const date = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v + "T00:00:00Z")) && new Date(v + "T00:00:00Z").toISOString().slice(0,10) === v;
const count = (v: unknown) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const currency = (v: unknown) => typeof v === "string" && /^[A-Z0-9]{3,5}$/.test(v);
function obj(v: unknown): v is Record<string, unknown> { return Boolean(v && typeof v === "object" && !Array.isArray(v)); }
function bucket(v: unknown) { return obj(v) && money(v.amount) && count(v.count); }
export function isBill(v: unknown): v is Bill {
  return obj(v) && typeof v.id === "string" && count(v.version) && Number(v.version) > 0 &&
    ["provider","reference","name"].every(k => typeof v[k] === "string") && (v.note === null || typeof v.note === "string") &&
    money(v.amount) && currency(v.currencyCode) && date(v.dueDate) &&
    ["UNPAID","PAID","CANCELLED"].includes(String(v.status)) && statuses.includes(v.displayStatus as DisplayStatus);
}
export function decodeList(v: unknown, requestedPage: number): BillList {
  if (!obj(v) || !date(v.asOf) || !date(v.through) || !Array.isArray(v.data) || !v.data.every(isBill) ||
      !Array.isArray(v.currencies) || !v.currencies.every(c => obj(c) && currency(c.code) && typeof c.name === "string") ||
      !Array.isArray(v.summary) || !v.summary.every(s => obj(s) && currency(s.currencyCode) && bucket(s.outstanding) && bucket(s.overdue) && bucket(s.dueSoon)) ||
      !obj(v.meta) || v.meta.page !== requestedPage || v.meta.perPage !== 20 || !count(v.meta.total)) throw new Error("Respons tagihan tidak valid.");
  return v as unknown as BillList;
}
