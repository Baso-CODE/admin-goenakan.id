"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useApi } from "@/hooks/useApi";
import FinanceTransactionForm, { type FinanceTransactionFormValues } from "./financeTransactionForm";
import { canEditFinance, financePatch, formatFinanceAmount, isMidtransReference, readFinanceRecord, toFinanceForm,
  type FinanceCategory, type FinanceCurrency, type FinanceRecord } from "./financeTransactionRecovery";

const list = "/super-admin/finance";
async function jsonResponse(res: Response, fallback: string) {
  if (!res.ok) {
    if (res.status === 404) throw new Error(fallback);
    if (res.status === 403) throw new Error("Anda tidak memiliki izin untuk tindakan ini.");
    if (res.status === 401) throw new Error("Sesi berakhir. Silakan login kembali.");
    const body = await res.json().catch(() => null);
    throw new Error(res.status < 500 && typeof body?.message === "string" ? body.message : "Gagal memproses permintaan Finance.");
  }
  return await res.json();
}
type Loaded = { row: FinanceRecord; initial?: FinanceTransactionFormValues; categories: FinanceCategory[]; currencies: FinanceCurrency[] };

export default function FinanceTransactionPage({ edit = false }: { edit?: boolean }) {
  const { id } = useParams<{ id: string }>();
  return <TransactionBody key={id} id={id} edit={edit} />;
}

function TransactionBody({ id, edit }: { id: string; edit: boolean }) {
  const { fetchApi, status } = useApi();
  const { data: session } = useSession();
  const router = useRouter();
  const canEdit = canEditFinance(session?.user?.role, session?.user?.permissions);
  const canReadCurrency = session?.user?.role === "SUPER_ADMIN" || Boolean(session?.user?.permissions?.includes("read_currency"));
  const canCreateCurrency = session?.user?.role === "SUPER_ADMIN" || Boolean(session?.user?.permissions?.includes("create_currency"));
  const endpoint = "/finance/transactions/" + encodeURIComponent(id);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [currencies, setCurrencies] = useState<FinanceCurrency[]>([]);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    if (status !== "authenticated") return;
    const abort = new AbortController();
    const options = { signal: abort.signal, cache: "no-store" as const };
    setLoading(true); setLoaded(null); setError("");
    void (async () => {
      try {
        const response = await jsonResponse(await fetchApi(endpoint, options), "Transaksi tidak ditemukan.");
        const row = readFinanceRecord(response?.data, id);
        if (!edit || !canEdit || isMidtransReference(row.referenceNumber)) {
          if (!abort.signal.aborted) setLoaded({ row, categories: [], currencies: [] });
          return;
        }
        const [categoryResponse, currencyResponse] = await Promise.all([
          fetchApi("/finance/categories?isActive=true", options),
          canReadCurrency ? fetchApi("/currencies", options) : Promise.resolve(null),
        ]);
        const catData = await jsonResponse(categoryResponse, "Master kategori tidak ditemukan.");
        const curData = currencyResponse ? await jsonResponse(currencyResponse, "Master mata uang tidak ditemukan.") : { data: [row.currency] };
        const categories: FinanceCategory[] = catData?.data;
        const master: FinanceCurrency[] = curData?.data ?? curData;
        if (!Array.isArray(categories) || !Array.isArray(master)) throw new Error("Respons data master tidak valid.");
        const withCategory = categories.some(c => c.id === row.categoryId)
          ? categories : [...categories, row.category];
        const withCurrency = master.some(c => c.code === row.currencyCode)
          ? master : [...master, row.currency];
        if (!abort.signal.aborted) {
          setCurrencies(withCurrency);
          setLoaded({ row, initial: toFinanceForm(row), categories: withCategory, currencies: withCurrency });
        }
      } catch (e) {
        if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Gagal memuat transaksi.");
      } finally { if (!abort.signal.aborted) setLoading(false); }
    })();
    return () => abort.abort();
  }, [id, endpoint, edit, canEdit, canReadCurrency, status, fetchApi, revision]);

  const submit = async (values: FinanceTransactionFormValues) => {
    if (lock.current || status !== "authenticated" || !canEdit || !loaded?.initial || isMidtransReference(loaded.row.referenceNumber)) return;
    lock.current = true; setSubmitting(true);
    try {
      const patch = financePatch(loaded.initial, values);
      if (Object.keys(patch).length) {
        await jsonResponse(await fetchApi(endpoint, { method: "PATCH", body: JSON.stringify(patch) }), "Transaksi atau data terkait tidak ditemukan.");
        toast.success("Transaksi berhasil diperbarui.");
      } else toast.info("Tidak ada perubahan.");
      router.push(list);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan transaksi.");
      lock.current = false; setSubmitting(false);
    }
  };

  const row = loaded?.row;
  const protectedRow = isMidtransReference(row?.referenceNumber);
  const showForm = edit && canEdit && !protectedRow && !!loaded?.initial;
  return <div className="space-y-6 w-full pb-20">
    <div className="flex items-center gap-3">
      <Button asChild variant="ghost" size="icon"><Link href={list} aria-label="Kembali ke Buku Kas"><ArrowLeft className="h-5 w-5" /></Link></Button>
      <div><h2 className="text-xl font-bold tracking-tight">{edit ? "Edit Transaksi" : "Detail Transaksi"}</h2><p className="text-sm text-muted-foreground">Buku Kas Operasional</p></div>
    </div>
    {status !== "authenticated" || loading ? <div role="status" className="flex items-center justify-center gap-2 py-16"><Loader2 className="h-5 w-5 animate-spin"/> Memuat transaksi...</div>
      : error ? <Card><CardContent className="space-y-4 pt-6"><p role="alert" className="text-destructive">{error}</p><Button variant="outline" onClick={() => setRevision(v => v + 1)}>Coba lagi</Button></CardContent></Card>
      : row && <>{showForm && loaded?.initial ? <>
        {!canReadCurrency && <p className="text-sm text-muted-foreground">Mata uang transaksi dipertahankan karena Anda tidak memiliki izin melihat master currency.</p>}
        <FinanceTransactionForm allowCreateCurrency={canCreateCurrency && canReadCurrency} initialData={loaded.initial} categories={loaded.categories} currencies={currencies} setCurrencies={setCurrencies} onSubmit={submit} isSubmitting={submitting}/>
        <Button asChild variant="outline"><Link href={list}>Batal</Link></Button>
      </> : <Card><CardHeader className="gap-3"><CardTitle className="flex flex-wrap items-center gap-2">Informasi transaksi <Badge variant={row.type === "INCOME" ? "secondary" : "outline"}>{row.type}</Badge>{protectedRow && <Badge variant="outline">Midtrans · Read-only</Badge>}</CardTitle>
        {edit && <p role="status" className="text-sm text-muted-foreground">{protectedRow ? "Transaksi pembayaran otomatis tidak dapat diubah atau dihapus." : "Anda tidak memiliki izin untuk mengedit transaksi."}</p>}
      </CardHeader><CardContent className="space-y-6">
        <div className="rounded-lg bg-muted/50 p-4"><p className="text-sm text-muted-foreground">Nominal</p><p className="text-2xl font-semibold break-all">{formatFinanceAmount(row.currencyCode, row.amount)}</p></div>
        <dl className="grid gap-5 sm:grid-cols-2">
          {[
            ["Tanggal", new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date(row.transactionDate))],
            ["Kategori", row.category.name],
            ["Mata uang", row.currencyCode + " — " + row.currency.name],
            ["Metode pembayaran", row.method ?? "—"],
            ["Nomor referensi", row.referenceNumber || "—"],
            ["Dicatat oleh", row.user?.name ?? "—"],
            ["Sales", row.sales?.name ?? "—"],
            ["Deskripsi", row.description],
          ].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="font-medium break-words whitespace-pre-wrap">{value}</dd></div>)}
        </dl>
        {!edit && canEdit && !protectedRow && <Button asChild><Link href={list + "/edit/" + encodeURIComponent(id)}><Pencil className="mr-2 h-4 w-4"/>Edit transaksi</Link></Button>}
      </CardContent></Card>}</>}
  </div>;
}
