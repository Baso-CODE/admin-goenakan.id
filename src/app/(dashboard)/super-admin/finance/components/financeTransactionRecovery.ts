import type { FinanceTransactionFormValues } from "./financeTransactionForm";

export type FinanceCategory = { id: string; name: string; type: "INCOME" | "EXPENSE"; isActive?: boolean };
export type FinanceCurrency = { code: string; symbol: string; name: string };
export type FinanceRecord = {
  id: string;
  transactionDate: string;
  type: "INCOME" | "EXPENSE";
  amount: string | number;
  currencyCode: string;
  categoryId: string;
  description: string;
  method: string | null;
  referenceNumber: string | null;
  category: FinanceCategory;
  currency: FinanceCurrency;
  user?: { name?: string | null } | null;
  sales?: { name?: string | null } | null;
};
export function isMidtransReference(reference: unknown): boolean {
  return typeof reference === "string" && /^MIDTRANS:/i.test(reference.trim());
}
export function canEditFinance(role?: string, permissions?: string[]): boolean {
  return role === "SUPER_ADMIN" || Boolean(permissions?.includes("read_finance") && permissions.includes("update_finance"));
}
export function formatFinanceAmount(code: string, amount: string | number): string {
  const raw = String(amount);
  const match = /^(-?\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match) return code + " " + raw;
  const fraction = (match[2] || "").replace(/0+$/, "");
  return code + " " + match[1].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (fraction ? "," + fraction : "");
}
export function readFinanceRecord(value: unknown, id: string): FinanceRecord {
  const row = value as FinanceRecord | null;
  if (!row || row.id !== id || !["INCOME", "EXPENSE"].includes(row.type) ||
      typeof row.transactionDate !== "string" || !Number.isFinite(Date.parse(row.transactionDate)) ||
      (typeof row.amount !== "string" && typeof row.amount !== "number") ||
      !/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(String(row.amount)) ||
      typeof row.description !== "string" || typeof row.currencyCode !== "string" ||
      !row.category || row.category.id !== row.categoryId || typeof row.category.name !== "string" ||
      !row.currency || row.currency.code !== row.currencyCode || typeof row.currency.name !== "string" ||
      (row.method !== null && !["BANK_TRANSFER", "CASH", "CREDIT_CARD", "QRIS"].includes(row.method)) ||
      (row.referenceNumber !== null && typeof row.referenceNumber !== "string")) {
    throw new Error("Respons transaksi tidak valid.");
  }
  return row;
}
export function toFinanceForm(row: FinanceRecord): FinanceTransactionFormValues {
  const amount = Number(row.amount);
  if (!Number.isFinite(amount)) throw new Error("Nominal transaksi tidak dapat diedit.");
  return {
    transactionDate: new Date(row.transactionDate).toISOString().slice(0, 10),
    type: row.type, amount, categoryId: row.categoryId, currencyCode: row.currencyCode,
    description: row.description, method: row.method ?? undefined, referenceNumber: row.referenceNumber ?? "",
  };
}
export function financePatch(initial: FinanceTransactionFormValues, next: FinanceTransactionFormValues): Partial<FinanceTransactionFormValues> {
  if (isMidtransReference(next.referenceNumber)) throw new Error("Referensi MIDTRANS dicadangkan untuk pembayaran otomatis.");
  // Unchanged Decimal amount/date and optional fields are never re-serialized to the ledger.
  const patch: Partial<FinanceTransactionFormValues> = {};
  if (next.transactionDate !== initial.transactionDate) patch.transactionDate = next.transactionDate;
  if (next.type !== initial.type) patch.type = next.type;
  if (next.amount !== initial.amount) patch.amount = next.amount;
  if (next.categoryId !== initial.categoryId) patch.categoryId = next.categoryId;
  if (next.currencyCode !== initial.currencyCode) patch.currencyCode = next.currencyCode;
  if (next.description !== initial.description) patch.description = next.description;
  if (next.method && next.method !== initial.method) patch.method = next.method;
  if ((next.referenceNumber ?? "") !== (initial.referenceNumber ?? "")) patch.referenceNumber = next.referenceNumber ?? "";
  return patch;
}
