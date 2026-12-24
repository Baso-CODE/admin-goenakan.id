"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi } from "@/hooks/useApi";
import { ChevronLeft, ChevronRight, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatWibPeriod, type AnalyticsPeriodData } from "../shared/periodComparison";
import { fetchOperationOrders, STAGE_LABELS, STAGE_DESCRIPTIONS, type OperationOrdersData, type OperationStage } from "./opsOrderDrilldown";

const formatDate = (date: string) => new Intl.DateTimeFormat("en-GB", {
  day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Jakarta",
}).format(new Date(date));

function OrdersContent({ stage, period, expectedCount }: {
  stage: OperationStage;
  period: AnalyticsPeriodData["period"];
  expectedCount: number;
}) {
  const {fetchApi, status} = useApi();
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<OperationOrdersData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "authenticated") return;
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setData(null);
    setError(null);
    void fetchOperationOrders(fetchApi, stage, period, page, controller.signal)
      .then(value => { if (active) setData(value); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat Sales Orders."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [fetchApi, status, stage, period, page, revision]);

  const pending = status === "loading" || (status === "authenticated" && loading);
  const errorMessage = status === "unauthenticated" ? "Sesi berakhir. Silakan login kembali." : error;
  function changePage(value: number) { setData(null); setLoading(true); setPage(value); }
  function refresh() { setData(null); setLoading(true); setRevision(value => value + 1); }

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{data ? "Total Sales Orders: " + data.pagination.total.toLocaleString("id-ID") : "Memuat daftar Sales Orders"}</p>
        <Button type="button" size="sm" variant="outline" onClick={refresh} disabled={pending} className="gap-1.5">
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>
      {pending && <div role="status" className="flex min-h-[180px] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" /> Memuat Sales Orders...
      </div>}
      {!pending && errorMessage && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/20 dark:text-red-300">
        {errorMessage}
      </div>}
      {!pending && !errorMessage && data && <>
        {data.pagination.total !== expectedCount && (
          <p className="rounded-md border p-3 text-xs text-muted-foreground">
            Status order telah berubah sejak kartu dimuat (kartu {expectedCount}, daftar terbaru {data.pagination.total}). Refresh dashboard untuk memperbarui angka kartu.
          </p>
        )}
        {data.items.length === 0 ? <p className="flex min-h-[160px] items-center justify-center rounded-lg border p-4 text-center text-sm text-muted-foreground">
          {data.pagination.total === 0 ? "Tidak ada Sales Order dengan status dan periode ini." : "Tidak ada order pada halaman ini. Kembali ke halaman sebelumnya atau refresh."}
        </p> : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[580px] text-left text-sm">
              <thead className="bg-muted/40"><tr>
                <th scope="col" className="p-3">Sales Order</th><th scope="col" className="p-3">Customer</th>
                <th scope="col" className="p-3">Order Date (WIB)</th><th scope="col" className="p-3">Order Status</th><th scope="col" className="p-3">Action</th>
              </tr></thead>
              <tbody>{data.items.map(row => <tr key={row.id} className="border-t">
                <td className="p-3 font-medium">{row.orderNumber || "—"}</td>
                <td className="p-3">{row.customerName || "—"}<span className="block text-xs text-muted-foreground">{row.customerCode}</span></td>
                <td className="p-3 whitespace-nowrap">{formatDate(row.dateOrder)}</td>
                <td className="p-3">{row.status}</td>
                <td className="p-3"><Link className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-primary underline underline-offset-4"
                  href={"/super-admin/orders/detail/" + encodeURIComponent(row.id)}>Detail <ExternalLink className="h-3.5 w-3.5" /></Link></td>
              </tr>)}</tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">Page {data.pagination.totalPages === 0 ? 0 : page} of {data.pagination.totalPages}</span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => changePage(page - 1)}>
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={page >= data.pagination.totalPages} onClick={() => changePage(page + 1)}>
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </>}
    </div>
  );
}

export default function OpsLogisticsOrdersDialog({stage, period, expectedCount, onClose}: {
  stage: OperationStage | null;
  period: AnalyticsPeriodData["period"];
  expectedCount: number;
  onClose: () => void;
}) {
  return (
    <Dialog open={stage !== null} onOpenChange={open => { if (!open) onClose(); }}>
      {stage && <DialogContent className="max-h-[85vh] w-[calc(100%_-_2rem)] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{STAGE_LABELS[stage]} — Sales Orders</DialogTitle>
          <DialogDescription>{formatWibPeriod(period)} · WIB · {STAGE_DESCRIPTIONS[stage]} Berdasarkan tanggal order dan status saat ini.</DialogDescription>
        </DialogHeader>
        <OrdersContent key={stage + period.start + period.end} stage={stage} period={period} expectedCount={expectedCount} />
      </DialogContent>}
    </Dialog>
  );
}
