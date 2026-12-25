"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Factory, Ship } from "lucide-react";

export interface TradeAveragesData {
  avgProductionExportDays: number | null;
  avgShippingExportDays: number | null;
  avgProductionMerchantingDays: number | null;
  avgShippingMerchantingDays: number | null;
  exportOrders: number;
  merchantingOrders: number;
  productionExportCount: number;
  shippingExportCount: number;
  productionMerchantingCount: number;
  shippingMerchantingCount: number;
  unclassifiedOrders: number;
  domesticCustomerOrders: number;
}
export default function OpsTradeAverages({ data }: { data?: TradeAveragesData }) {
  if (!data) return <p role="alert" className="rounded-md border p-3 text-sm text-destructive">Versi API belum mendukung metrik Export & Merchanting.</p>;
  const metrics = [
    {title:"Average Production Time", group:"Export", value:data.avgProductionExportDays, count:data.productionExportCount,total:data.exportOrders, Icon:Factory, color:"text-blue-600"},
    {title:"Average Shipping Time", group:"Export", value:data.avgShippingExportDays, count:data.shippingExportCount,total:data.exportOrders, Icon:Ship, color:"text-blue-600"},
    {title:"Average Production Time", group:"Merchanting", value:data.avgProductionMerchantingDays, count:data.productionMerchantingCount,total:data.merchantingOrders, Icon:Factory, color:"text-emerald-600"},
    {title:"Average Shipping Time", group:"Merchanting", value:data.avgShippingMerchantingDays, count:data.shippingMerchantingCount,total:data.merchantingOrders, Icon:Ship, color:"text-emerald-600"},
  ];
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-base font-semibold">Export & Merchanting Performance</h3>
        <p className="mt-1 text-xs text-muted-foreground">Export: vendor Indonesia → pelanggan luar negeri. Merchanting: vendor luar negeri → pelanggan luar negeri.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({title,group,value,count,total,Icon,color}) => <Card className="min-w-0 shadow-sm" key={group+title}>
          <CardHeader className="space-y-2 pb-1">
            <div className="flex items-center justify-between gap-3"><span className={"text-xs font-semibold "+color}>{group}</span><Icon className={"h-5 w-5 "+color} /></div>
            <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold tabular-nums">{typeof value === "number" && Number.isFinite(value) ? value.toFixed(1) : "—"} <span className="text-sm font-normal text-muted-foreground">days</span></p>
            <p className="mt-2 text-xs text-muted-foreground">{count.toLocaleString("id-ID")} dari {total.toLocaleString("id-ID")} Sales Orders memiliki durasi selesai yang valid.</p>
            {value === null && <p className="mt-1 text-xs text-muted-foreground">Belum ada durasi selesai yang dapat dihitung.</p>}
          </CardContent>
        </Card>)}
      </div>
      <div className="rounded-lg border p-3 text-xs leading-relaxed text-muted-foreground">
        <p>Sales Orders berdasarkan tanggal order. Produksi dihitung dari awal produksi sampai produksi terakhir selesai; pengiriman dari keberangkatan outbound pertama sampai tiba terakhir. Satu order memiliki satu bobot pada setiap rata-rata; hanya bukti selesai sampai akhir periode dan kuantitas tahap akhir lengkap yang dihitung.</p>
        <p className="mt-2">{data.unclassifiedOrders.toLocaleString("id-ID")} order tidak dapat diklasifikasi (negara tidak dikenali, data vendor kurang, atau vendor campuran); {data.domesticCustomerOrders.toLocaleString("id-ID")} order pelanggan Indonesia tidak termasuk dua kategori.</p>
      </div>
    </section>
  );
}
