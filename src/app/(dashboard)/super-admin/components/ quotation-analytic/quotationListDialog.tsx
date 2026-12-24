"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi } from "@/hooks/useApi";
import { ChevronLeft, ChevronRight, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatWibPeriod, type AnalyticsPeriodData } from "../shared/periodComparison";
import { fetchQuotationList, formatQuotationDuration, STATUS_LABELS, type QuotationListData, type QuotationListStatus } from "./quotationDrilldown";

const formatDate = (date: string) => new Intl.DateTimeFormat("en-GB", {
  day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Jakarta",
}).format(new Date(date));

function ListContent({status: listStatus, period, expectedCount}: {
  status: QuotationListStatus;
  period: AnalyticsPeriodData["period"];
  expectedCount: number;
}) {
  const {fetchApi, status} = useApi();
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<QuotationListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (status !== "authenticated") return;
    const controller = new AbortController();
    let active = true;
    setData(null);
    setLoading(true);
    setError(null);
    void fetchQuotationList(fetchApi, listStatus, period, page, controller.signal)
      .then(result => { if (active) setData(result); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat quotation."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [fetchApi, status, listStatus, period, page, revision]);

  const pending = status === "loading" || (status === "authenticated" && loading);
  const failure = status === "unauthenticated" ? "Sesi berakhir. Silakan login kembali." : error;
  const changePage = (next: number) => { setData(null); setLoading(true); setPage(next); };
  const refresh = () => { setData(null); setLoading(true); setRevision(n => n + 1); };

  return <div className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-sm text-muted-foreground">{data ? "Total Quotations: " + data.pagination.total.toLocaleString("id-ID") : "Daftar quotation"}</span>
      <Button type="button" variant="outline" size="sm" onClick={refresh} disabled={pending || status !== "authenticated"} className="gap-1.5"><RefreshCw className="h-4 w-4" /> Refresh</Button>
    </div>
    {pending && <p role="status" className="flex min-h-[160px] items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Memuat quotation...</p>}
    {!pending && failure && <p role="alert" className="rounded-lg border border-red-200 p-4 text-sm text-destructive">{failure}</p>}
    {!pending && !failure && data && <>
      {data.pagination.total !== expectedCount && <p className="rounded-md border p-3 text-xs text-muted-foreground">Data telah berubah sejak kartu dimuat (kartu {expectedCount}, daftar {data.pagination.total}). Refresh dashboard untuk menyamakan angka.</p>}
      {data.items.length === 0 ? <p className="flex min-h-[160px] items-center justify-center rounded-lg border p-4 text-center text-sm text-muted-foreground">
        {data.pagination.total === 0 ? "Tidak ada quotation pada status dan periode ini." : "Halaman ini kosong. Kembali ke halaman sebelumnya atau refresh."}
      </p> : <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-muted/40"><tr>
            <th scope="col" className="p-3">Quotation</th><th scope="col" className="p-3">Customer</th>
            <th scope="col" className="p-3">Created (WIB)</th><th scope="col" className="p-3">Status</th>
            <th scope="col" className="p-3">Linked Sample / Sales</th><th scope="col" className="p-3">Lead time (days)</th>
            <th scope="col" className="p-3">Action</th>
          </tr></thead>
          <tbody>{data.items.map(row => <tr key={row.id} className="border-t align-top">
            <td className="p-3 font-medium">{row.quotationNumber || "—"}<span className="block text-xs font-normal text-muted-foreground">Doc: {formatDate(row.date)}</span></td>
            <td className="p-3">{row.customerName || "—"}<span className="block text-xs text-muted-foreground">{row.customerCode || "—"}</span></td>
            <td className="p-3 whitespace-nowrap">{formatDate(row.createdAt)}</td>
            <td className="p-3">{STATUS_LABELS[row.status]}</td>
            <td className="p-3 tabular-nums">{row.sampleOrders} / {row.salesOrders}</td>
            <td className="p-3 whitespace-nowrap text-xs">Sending: {formatQuotationDuration(row.sendingDays)}<br />Sample: {formatQuotationDuration(row.sampleDays)}<br />Sales: {formatQuotationDuration(row.salesDays)}</td>
            <td className="p-3"><Link href={"/admin-invoice/quotations/detail/" + encodeURIComponent(row.id)} className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-primary underline underline-offset-4">Detail <ExternalLink className="h-3.5 w-3.5" /></Link></td>
          </tr>)}</tbody>
        </table>
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">Page {data.pagination.totalPages === 0 ? 0 : page} of {data.pagination.totalPages}</span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => changePage(page - 1)}><ChevronLeft className="h-4 w-4" /> Previous</Button>
          <Button type="button" variant="outline" size="sm" disabled={page >= data.pagination.totalPages} onClick={() => changePage(page + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Linked orders hanya referensi langsung dengan pelanggan yang sama dan tidak CANCELLED. — berarti lead time tidak dapat dihitung; 0 berarti durasi aktual nol.</p>
    </>}
  </div>;
}

export default function QuotationListDialog({status, period, expectedCount, onClose}: {
  status: QuotationListStatus | null;
  period: AnalyticsPeriodData["period"];
  expectedCount: number;
  onClose: () => void;
}) {
  return <Dialog open={status !== null} onOpenChange={open => {if (!open) onClose();}}>
    {status && <DialogContent className="max-h-[85vh] w-[calc(100%_-_2rem)] max-w-5xl overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{STATUS_LABELS[status]} — Quotation list</DialogTitle>
        <DialogDescription>{formatWibPeriod(period)} · WIB · Berdasarkan waktu quotation dibuat dan status saat ini; tanggal dokumen ditampilkan terpisah.</DialogDescription>
      </DialogHeader>
      <ListContent key={status + period.start + period.end} status={status} period={period} expectedCount={expectedCount} />
    </DialogContent>}
  </Dialog>;
}
