"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ArrowLeft, RefreshCw, ReceiptText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DateOnlyPicker } from "@/components/ui/date-only-picker";
import { Label } from "@/components/ui/label";
import { useApi } from "@/hooks/useApi";
import { dateOnlyInBounds } from "@/lib/dateOnly";
import { blankBill, canWrite, dateLabel, decodeList, formatBillAmount, isBill, statusLabels, toForm, type Bill, type BillForm, type BillList } from "./operationalBillingModel";

const endpoint = "/finance/operational-bills";
const selectClass = "h-10 rounded-md border border-input bg-background px-3 text-sm w-full";
const filters = { OPEN: "Belum dibayar (semua)", OVERDUE: "Lewat jatuh tempo", DUE_SOON: "Jatuh tempo dalam 7 hari", PAID: "Lunas", CANCELLED: "Dibatalkan", ALL: "Semua status" };
type Filter = keyof typeof filters;
type Action = "MARK_PAID" | "CANCEL" | "REOPEN";
type Editor = { row?: Bill; form: BillForm };
type HistoryEvent = { id: string; action: string; actorId: string; createdAt: string; snapshot: Bill };
async function responseData(res: Response) {
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = [400, 404, 409].includes(res.status) && typeof data?.message === "string" ? data.message : "Permintaan tagihan gagal. Periksa koneksi, akses, dan konfigurasi database.";
    throw new Error(message);
  }
  return data;
}

export default function OperationalBilling() {
  const { fetchApi, status } = useApi();
  const { data: session } = useSession();
  const createAllowed = canWrite(session?.user?.role, session?.user?.permissions, "create");
  const updateAllowed = canWrite(session?.user?.role, session?.user?.permissions, "update");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("OPEN");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const requestKey = JSON.stringify([search, filter, page, revision]);
  const [loaded, setLoaded] = useState<{ key: string; data: BillList } | null>(null);
  const list = loaded?.key === requestKey ? loaded.data : null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [transition, setTransition] = useState<{ row: Bill; action: Action } | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [mutationError, setMutationError] = useState("");
  const [history, setHistory] = useState<Bill | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [events, setEvents] = useState<HistoryEvent[] | null>(null);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyError, setHistoryError] = useState("");
  const reload = () => setRevision(r => r + 1);

  useEffect(() => {
    if (status !== "authenticated") { setLoaded(null); return; }
    const abort = new AbortController();
    setLoading(true); setError(""); setLoaded(null);
    const params = new URLSearchParams({ page: String(page), status: filter, search });
    void (async () => {
      try {
        const result = decodeList(await responseData(await fetchApi(endpoint + "?" + params, { signal: abort.signal, cache: "no-store" })), page);
        if (abort.signal.aborted) return;
        if (page > 1 && result.meta.total <= (page - 1) * result.meta.perPage) {
          setPage(Math.max(1, Math.ceil(result.meta.total / result.meta.perPage))); return;
        }
        setLoaded({ key: requestKey, data: result });
      } catch (e) {
        if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Gagal memuat tagihan.");
      } finally { if (!abort.signal.aborted) setLoading(false); }
    })();
    return () => abort.abort();
  }, [status, fetchApi, search, filter, page, requestKey]);

  useEffect(() => {
    if (!history || status !== "authenticated") return;
    const abort = new AbortController();
    setEvents(null); setHistoryError("");
    void (async () => {
      try {
        const result = await responseData(await fetchApi(endpoint + "/" + encodeURIComponent(history.id) + "/history?page=" + historyPage, { signal: abort.signal, cache: "no-store" }));
        if (!Array.isArray(result?.data) || !result.data.every((e: HistoryEvent) => e && typeof e.id === "string" && typeof e.actorId === "string" && typeof e.action === "string" && Number.isFinite(Date.parse(e.createdAt)) && isBill(e.snapshot)) || result.meta?.page !== historyPage || !Number.isSafeInteger(result.meta?.total) || result.meta.total < 0) throw new Error("Respons riwayat tidak valid.");
        if (!abort.signal.aborted) { setEvents(result.data); setHistoryTotal(result.meta.total); }
      } catch (e) { if (!abort.signal.aborted) setHistoryError(e instanceof Error ? e.message : "Gagal memuat riwayat."); }
    })();
    return () => abort.abort();
  }, [history, historyPage, status, fetchApi]);

  const mutate = async (url: string, method: "POST" | "PATCH", body: unknown) => {
    if (lock.current || status !== "authenticated") return;
    lock.current = true; setBusy(true); setMutationError("");
    try {
      await responseData(await fetchApi(url, { method, body: JSON.stringify(body) }));
      toast.success("Tagihan berhasil diperbarui.");
      setEditor(null); setTransition(null); reload();
    } catch (e) {
      setMutationError(e instanceof Error ? e.message : "Gagal menyimpan tagihan.");
    } finally { lock.current = false; setBusy(false); }
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!editor || !(editor.row ? updateAllowed : createAllowed)) return;
    if (!dateOnlyInBounds(editor.form.dueDate, "1000-01-01", "9999-12-31")) {
      setMutationError("Tanggal jatuh tempo wajib valid (tahun 1000–9999).");
      return;
    }
    void mutate(editor.row ? endpoint + "/" + editor.row.id : endpoint, editor.row ? "PATCH" : "POST",
      editor.row ? { action: "EDIT", version: editor.row.version, bill: editor.form } : editor.form);
  };
  const openEditor = (row?: Bill) => {
    if (!list || !(row ? updateAllowed : createAllowed)) return;
    setMutationError(""); setEditor({ row, form: row ? toForm(row) : blankBill(list.currencies) });
  };
  const change = (key: keyof BillForm, value: string) => setEditor(e => e ? { ...e, form: { ...e.form, [key]: value } } : e);
  const ask = (row: Bill, action: Action) => { setMutationError(""); setTransition({ row, action }); };
  const labels: Record<Action, string> = { MARK_PAID: "Tandai lunas", CANCEL: "Batalkan tagihan", REOPEN: "Buka kembali" };
  const showHistory = (row: Bill) => { setEvents(null); setHistoryError(""); setHistoryPage(1); setHistory(row); };

  return (
    <div className="space-y-5 pb-10">
      <Button variant="ghost" asChild className="gap-2"><Link href="/super-admin/finance"><ArrowLeft className="h-4 w-4" /> Buku Kas Operasional</Link></Button>
      <Card className="border-l-4 border-l-primary">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><CardTitle className="flex items-center gap-2 text-xl"><ReceiptText className="h-5 w-5" /> Tagihan Operasional</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">Catat invoice atau pemberitahuan pembayaran yang telah diverifikasi. Tidak melakukan pembayaran otomatis.</p></div>
          <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={reload} disabled={loading || busy}><RefreshCw className="mr-2 h-4 w-4" /> Refresh</Button>
            {createAllowed && <Button onClick={() => openEditor()} disabled={!list || loading || busy || !list.currencies.length}>+ Tambah tagihan</Button>}</div>
        </CardHeader>
      </Card>
      {error && <div role="alert" className="rounded-md border border-destructive p-4 text-sm text-destructive">{error} <Button onClick={reload} variant="outline" size="sm">Coba lagi</Button></div>}
      <Card>
        <CardHeader><CardTitle className="text-base">Total tagihan perlu dibayar</CardTitle>
          <p className="text-sm text-muted-foreground">Seluruh tagihan belum lunas, tidak dipengaruhi filter tabel. Nominal dipisah per mata uang.{list ? " Per " + dateLabel(list.asOf) + " (WIB)." : ""}</p></CardHeader>
        <CardContent>
          {loading ? <p role="status">Memuat total...</p> : !list ? <p>Data tidak tersedia.</p> : !list.summary.length ? <p>Tidak ada tagihan yang perlu dibayar.</p> :
            <div className="grid gap-3 lg:grid-cols-2">{list.summary.map(s => <div key={s.currencyCode} className="rounded-lg border p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-medium">{s.currencyCode} · {s.outstanding.count} tagihan</span><strong className="text-xl break-all">{formatBillAmount(s.currencyCode, s.outstanding.amount)}</strong></div>
              <div className="grid gap-2 sm:grid-cols-2 text-sm"><div className="rounded bg-muted/50 p-3"><span className="text-muted-foreground">Lewat jatuh tempo ({s.overdue.count})</span><p className="font-semibold break-all text-destructive">{formatBillAmount(s.currencyCode, s.overdue.amount)}</p></div><div className="rounded bg-muted/50 p-3"><span className="text-muted-foreground">Hari ini–{dateLabel(list.through)} ({s.dueSoon.count})</span><p className="font-semibold break-all">{formatBillAmount(s.currencyCode, s.dueSoon.amount)}</p></div></div>
            </div>)}</div>}
        </CardContent>
      </Card>
      <Card><CardContent className="space-y-4 pt-5">
        <form className="flex flex-col gap-3 md:flex-row md:items-end" onSubmit={e => { e.preventDefault(); setSearch(searchDraft.trim()); setPage(1); }}>
          <div className="flex-1 space-y-1"><Label htmlFor="bill-search">Cari tagihan</Label><Input id="bill-search" maxLength={120} value={searchDraft} onChange={e => setSearchDraft(e.target.value)} placeholder="Penyedia, nama layanan, atau nomor invoice" /></div>
          <div className="space-y-1"><Label htmlFor="bill-status">Status</Label><select id="bill-status" className={selectClass} value={filter} onChange={e => { setFilter(e.target.value as Filter); setPage(1); }}>{Object.entries(filters).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></div>
          <Button type="submit">Cari</Button><Button type="button" variant="outline" onClick={() => { setSearchDraft(""); setSearch(""); setFilter("OPEN"); setPage(1); }}>Reset</Button>
        </form>
        {list && !list.currencies.length && <p className="text-sm text-destructive">Master Currency kosong atau tidak valid. Tambahkan mata uang yang sah terlebih dahulu.</p>}
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm"><thead className="bg-muted/50 text-left"><tr>{["Nama tagihan / Penyedia","Referensi invoice","Nominal","Jatuh tempo","Status","Aksi"].map(h => <th key={h} className="p-3 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
            <tbody>{loading ? <tr><td colSpan={6} className="p-8 text-center" role="status">Memuat tagihan...</td></tr> : !list ? <tr><td colSpan={6} className="p-8 text-center">Data tidak tersedia.</td></tr> : !list.data.length ? <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Tidak ada tagihan untuk filter ini.</td></tr> : list.data.map(row => <tr key={row.id} className="border-t align-top">
              <td className="p-3 min-w-48 break-words"><strong>{row.name}</strong><div className="text-muted-foreground">{row.provider}</div>{row.note && <div className="mt-1 text-xs text-muted-foreground">{row.note}</div>}</td>
              <td className="p-3 break-words min-w-28">{row.reference}</td><td className="p-3 font-medium whitespace-nowrap">{formatBillAmount(row.currencyCode,row.amount)}</td><td className="p-3 whitespace-nowrap">{dateLabel(row.dueDate)}</td>
              <td className="p-3"><Badge variant={row.displayStatus === "OVERDUE" ? "destructive" : row.status === "PAID" ? "secondary" : "outline"}>{statusLabels[row.displayStatus]}</Badge></td>
              <td className="p-3"><div className="flex flex-wrap gap-1 min-w-32"><Button size="sm" variant="ghost" onClick={() => showHistory(row)}>Riwayat</Button>{updateAllowed && (row.status === "UNPAID" ? <><Button size="sm" variant="outline" disabled={busy} onClick={() => openEditor(row)}>Edit</Button><Button size="sm" disabled={busy} onClick={() => ask(row,"MARK_PAID")}>Lunas</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => ask(row,"CANCEL")}>Batalkan</Button></> : <Button size="sm" variant="outline" disabled={busy} onClick={() => ask(row,"REOPEN")}>Buka kembali</Button>)}</div></td>
            </tr>)}</tbody></table>
        </div>
        {list && <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{list.meta.total} tagihan · Halaman {page} / {Math.max(1, Math.ceil(list.meta.total / list.meta.perPage))}</p><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>Sebelumnya</Button><Button size="sm" variant="outline" disabled={page * list.meta.perPage >= list.meta.total || loading} onClick={() => setPage(p => p + 1)}>Berikutnya</Button></div></div>}
      </CardContent></Card>

      <Dialog open={!!editor} onOpenChange={v => { if (!v && !busy) setEditor(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>{editor?.row ? "Edit tagihan" : "Tambah tagihan"}</DialogTitle><DialogDescription>Gunakan nominal dan jatuh tempo dari dokumen pembayaran yang valid; bukan perkiraan perpanjangan.</DialogDescription></DialogHeader>
          {editor && <form onSubmit={save} className="space-y-4">
            {([["provider","Penyedia (contoh: Hostinger)",120],["name","Nama layanan",180],["reference","Nomor invoice / referensi resmi",120]] as const).map(([key,label,max]) => <div key={key} className="space-y-1"><Label htmlFor={"bill-"+key}>{label}</Label><Input id={"bill-"+key} required maxLength={max} value={editor.form[key]} onChange={e => change(key,e.target.value)} disabled={busy}/></div>)}
            <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><Label htmlFor="bill-amount">Nominal (tanpa pemisah ribuan)</Label><Input id="bill-amount" required inputMode="decimal" pattern="(0|[1-9][0-9]{0,15})([.][0-9]{1,2})?" placeholder="150000.50" value={editor.form.amount} onChange={e => change("amount",e.target.value)} disabled={busy}/></div>
              <div className="space-y-1"><Label htmlFor="bill-currency">Mata uang</Label><select id="bill-currency" className={selectClass} required value={editor.form.currencyCode} onChange={e => change("currencyCode",e.target.value)} disabled={busy}><option value="" disabled>Pilih mata uang</option>{list?.currencies.map(c => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}</select></div></div>
            <div className="space-y-1"><Label htmlFor="bill-due">Tanggal jatuh tempo</Label><DateOnlyPicker id="bill-due" required clearable={false} locale="id" min="1000-01-01" max="9999-12-31" value={editor.form.dueDate} onChange={date => change("dueDate",date)} disabled={busy}/></div>
            <div className="space-y-1"><Label htmlFor="bill-note">Catatan / lokasi dokumen (opsional)</Label><Input id="bill-note" maxLength={1000} value={editor.form.note} onChange={e => change("note",e.target.value)} disabled={busy} placeholder="Jangan masukkan password atau token"/></div>
            {mutationError && <p role="alert" className="text-sm text-destructive">{mutationError}</p>}
            <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={() => setEditor(null)}>Batal</Button><Button type="submit" disabled={busy || !(editor.row ? updateAllowed : createAllowed)}>{busy ? "Menyimpan..." : "Simpan"}</Button></div>
          </form>}
        </DialogContent>
      </Dialog>
      <Dialog open={!!transition} onOpenChange={v => { if (!v && !busy) setTransition(null); }}>
        <DialogContent><DialogHeader><DialogTitle>{transition && labels[transition.action]}</DialogTitle><DialogDescription>Perubahan hanya mencatat status di portal, bukan pembayaran atau perubahan pada provider atau buku kas.</DialogDescription></DialogHeader>
          {transition && <><p className="text-sm font-medium">{transition.row.name} · {formatBillAmount(transition.row.currencyCode, transition.row.amount)}</p>
            {mutationError && <p role="alert" className="text-sm text-destructive">{mutationError}</p>}
            <div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={() => setTransition(null)}>Batal</Button><Button disabled={busy || !updateAllowed} onClick={() => void mutate(endpoint + "/" + transition.row.id, "PATCH", { action: transition.action, version: transition.row.version })}>{busy ? "Menyimpan..." : "Konfirmasi"}</Button></div></>}
        </DialogContent>
      </Dialog>
      <Dialog open={!!history} onOpenChange={v => { if (!v) setHistory(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>Riwayat tagihan</DialogTitle><DialogDescription>{history?.name} · {history?.reference}</DialogDescription></DialogHeader>
          {historyError ? <p role="alert" className="text-destructive text-sm">{historyError}</p> : !events ? <p role="status">Memuat riwayat...</p> : <><div className="space-y-2">{events.map(e => <div key={e.id} className="rounded border p-3 text-sm"><div className="flex flex-wrap justify-between gap-1"><strong>{e.action} · {statusLabels[e.snapshot.status]}</strong><span>{new Date(e.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB</span></div><div>{e.snapshot.provider} · {e.snapshot.name} · {e.snapshot.reference}</div><div>{formatBillAmount(e.snapshot.currencyCode, e.snapshot.amount)} · {dateLabel(e.snapshot.dueDate)}</div>{e.snapshot.note && <p className="break-words">{e.snapshot.note}</p>}<p className="text-xs text-muted-foreground break-all">User ID: {e.actorId} · Versi {e.snapshot.version}</p></div>)}</div><div className="flex justify-end gap-2"><Button variant="outline" size="sm" disabled={historyPage <= 1} onClick={() => setHistoryPage(p => p-1)}>Sebelumnya</Button><Button variant="outline" size="sm" disabled={historyPage*20 >= historyTotal} onClick={() => setHistoryPage(p => p+1)}>Berikutnya</Button></div></>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
