"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowUpRight, CheckCircle2, Clock, FileText, FlaskConical, Info, Send, ShoppingBag, TrendingUp, XCircle, type LucideIcon } from "lucide-react";
import { formatQuotationValue, validCount, STATUS_LABELS, STATUS_METRIC_KEYS, type QuotationListStatus } from "./quotationDrilldown";

export interface QuotationMetricsData {
  totalQuotation: number;
  draft: number;
  sent: number;
  accepted: number;
  rejected: number;
  followUp: number;
  expired: number;
  cancelled: number;
  totalSampleOrders: number;
  totalSalesOrders: number;
  convertedToSample: number;
  convertedToSales: number;
  avgSendingLeadTimeDays: number | null;
  avgAcceptedToSampleDays: number | null;
  avgAcceptedToSalesDays: number | null;
  quotationToSampleRate: number | null;
  quotationToSalesRate: number | null;
  uniqueSampleConversionRate: number | null;
  uniqueSalesConversionRate: number | null;
  sendingLeadTimeCount: number;
  sampleLeadTimeCount: number;
  salesLeadTimeCount: number;
}
export interface QuotationQualityData {
  missingSendingMilestone: number;
  missingAcceptanceMilestone: number;
  invalidLinkedOrders: number;
  legacyReferenceWithoutDirectOrders: number;
  acceptedWithoutDirectOrders: number;
  sampleConversionsWithoutLeadTime: number;
  salesConversionsWithoutLeadTime: number;
}

type MetricCardProps = {
  title: string;
  value: number | null | undefined;
  description: string;
  icon: LucideIcon;
  color: string;
  iconBackground: string;
  unit?: string;
  decimals?: number;
  footer?: string;
};
const countText = (value: unknown) => validCount(value) ? formatQuotationValue(value) : "—";

function MetricCard({title, value, description, icon: Icon, color, iconBackground, unit, decimals = 0, footer}: MetricCardProps) {
  const formatted = formatQuotationValue(value, decimals);
  return <Card className="flex h-full min-w-0 flex-col gap-3 border shadow-sm">
    <CardHeader className="space-y-3 pb-0">
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconBackground}`}><Icon className={`h-5 w-5 ${color}`} /></div>
      <CardTitle className="min-h-10 text-sm font-medium leading-5 text-muted-foreground">{title}</CardTitle>
    </CardHeader>
    <CardContent className="flex flex-1 flex-col gap-3">
      <div className={`flex flex-wrap items-baseline gap-1.5 text-3xl font-bold tracking-tight tabular-nums ${color}`}>
        {formatted}<span className="text-sm font-medium text-muted-foreground">{formatted !== "—" ? unit : ""}</span>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      {formatted === "—" && <p className="text-xs font-medium text-muted-foreground">Data perhitungan tidak tersedia.</p>}
      {footer && <p className="mt-auto border-t pt-3 text-[11px] leading-relaxed text-muted-foreground">{footer}</p>}
    </CardContent>
  </Card>;
}

const statusCards: {status: Exclude<QuotationListStatus,"ALL">; icon: LucideIcon; color: string; bg: string}[] = [
  {status:"DRAFT",icon:FileText,color:"text-slate-700 dark:text-slate-300",bg:"bg-slate-100 dark:bg-slate-800"},
  {status:"SENT",icon:Send,color:"text-blue-600 dark:text-blue-400",bg:"bg-blue-50 dark:bg-blue-950/50"},
  {status:"ACCEPTED",icon:CheckCircle2,color:"text-emerald-600 dark:text-emerald-400",bg:"bg-emerald-50 dark:bg-emerald-950/50"},
  {status:"REJECTED",icon:XCircle,color:"text-rose-600 dark:text-rose-400",bg:"bg-rose-50 dark:bg-rose-950/50"},
  {status:"FOLLOW_UP",icon:Clock,color:"text-amber-600 dark:text-amber-400",bg:"bg-amber-50 dark:bg-amber-950/50"},
  {status:"EXPIRED",icon:Clock,color:"text-orange-600 dark:text-orange-400",bg:"bg-orange-50 dark:bg-orange-950/50"},
  {status:"CANCELLED",icon:XCircle,color:"text-slate-700 dark:text-slate-300",bg:"bg-slate-100 dark:bg-slate-800"},
];

export default function QuotationMetrics({data, quality, onSelect}: {
  data?: QuotationMetricsData;
  quality?: QuotationQualityData;
  onSelect: (status: QuotationListStatus) => void;
}) {
  const metrics: MetricCardProps[] = [
    {title:"Average Sending Quotation Lead Time",value:data?.avgSendingLeadTimeDays,description:"Dari pembuatan quotation hingga pertama kali Sent.",icon:Clock,color:"text-blue-600 dark:text-blue-400",iconBackground:"bg-blue-50 dark:bg-blue-950/50",unit:"days",decimals:2,footer:`Valid quotations: ${countText(data?.sendingLeadTimeCount)}`},
    {title:"Average ACC Quotation to Sample Lead Time",value:data?.avgAcceptedToSampleDays,description:"Dari Accepted hingga Sample Order pertama yang dibuat setelah/tepat saat Accepted.",icon:FlaskConical,color:"text-violet-600 dark:text-violet-400",iconBackground:"bg-violet-50 dark:bg-violet-950/50",unit:"days",decimals:2,footer:`Valid quotations: ${countText(data?.sampleLeadTimeCount)}`},
    {title:"Average ACC Quotation to Sales Lead Time",value:data?.avgAcceptedToSalesDays,description:"Dari Accepted hingga Sales Order pertama yang dibuat setelah/tepat saat Accepted.",icon:ShoppingBag,color:"text-emerald-600 dark:text-emerald-400",iconBackground:"bg-emerald-50 dark:bg-emerald-950/50",unit:"days",decimals:2,footer:`Valid quotations: ${countText(data?.salesLeadTimeCount)}`},
    {title:"Quotation Convert to Sample Rate",value:data?.quotationToSampleRate,description:"Jumlah Sample Order dengan referensi langsung ÷ total quotation × 100%. Dapat lebih dari 100%.",icon:TrendingUp,color:"text-violet-600 dark:text-violet-400",iconBackground:"bg-violet-50 dark:bg-violet-950/50",unit:"%",decimals:2,footer:`${countText(data?.totalSampleOrders)} Sample Orders dari ${countText(data?.convertedToSample)} quotation unik`},
    {title:"Quotation Convert to Sales Rate",value:data?.quotationToSalesRate,description:"Jumlah Sales Order dengan referensi langsung ÷ total quotation × 100%. Dapat lebih dari 100%.",icon:TrendingUp,color:"text-emerald-600 dark:text-emerald-400",iconBackground:"bg-emerald-50 dark:bg-emerald-950/50",unit:"%",decimals:2,footer:`${countText(data?.totalSalesOrders)} Sales Orders dari ${countText(data?.convertedToSales)} quotation unik`},
    {title:"Unique Quotation to Sample Conversion",value:data?.uniqueSampleConversionRate,description:"Persentase quotation yang menghasilkan minimal satu Sample Order dengan referensi langsung.",icon:TrendingUp,color:"text-violet-600 dark:text-violet-400",iconBackground:"bg-violet-50 dark:bg-violet-950/50",unit:"%",decimals:2,footer:`${countText(data?.convertedToSample)} dari ${countText(data?.totalQuotation)} quotation`},
    {title:"Unique Quotation to Sales Conversion",value:data?.uniqueSalesConversionRate,description:"Persentase quotation yang menghasilkan minimal satu Sales Order dengan referensi langsung.",icon:TrendingUp,color:"text-emerald-600 dark:text-emerald-400",iconBackground:"bg-emerald-50 dark:bg-emerald-950/50",unit:"%",decimals:2,footer:`${countText(data?.convertedToSales)} dari ${countText(data?.totalQuotation)} quotation`},
  ];
  const diagnosticRows: [keyof QuotationQualityData,string][] = [
    ["missingSendingMilestone","Status relevan tanpa timestamp Sent valid"],
    ["missingAcceptanceMilestone","Accepted / converted tanpa timestamp Accepted valid"],
    ["invalidLinkedOrders","Referensi order tidak memenuhi syarat pelanggan, tanggal, atau kategori"],
    ["legacyReferenceWithoutDirectOrders","Quotation dengan relasi order lama tanpa order sumber langsung yang valid"],
    ["acceptedWithoutDirectOrders","Accepted tanpa referensi Sample / Sales langsung yang valid"],
    ["sampleConversionsWithoutLeadTime","Quotation terkoneksi Sample, tanpa lead time valid"],
    ["salesConversionsWithoutLeadTime","Quotation terkoneksi Sales, tanpa lead time valid"],
  ];
  return <div className="space-y-6">
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-base font-semibold">Quotation Status</h2><p className="mt-1 text-xs text-muted-foreground">Status saat ini berdasarkan periode pembuatan quotation.</p></div>
        <button type="button" onClick={() => onSelect("ALL")} disabled={!validCount(data?.totalQuotation)} className="flex items-center gap-2 rounded-lg border bg-muted/30 px-4 py-2 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
          Total Quotations <strong className="tabular-nums">{countText(data?.totalQuotation)}</strong><ArrowUpRight className="h-4 w-4" />
        </button>
      </div>
      {data?.totalQuotation === 0 && <p className="rounded-lg border bg-muted/20 p-3 text-sm text-muted-foreground">Tidak ada quotation pada periode ini. Jumlah status adalah 0; lead time dan rate tidak tersedia.</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statusCards.map(({status,icon:Icon,color,bg}) => {
          const count = data?.[STATUS_METRIC_KEYS[status]];
          return <button key={status} type="button" disabled={!validCount(count)} onClick={() => onSelect(status)}
            className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-5 text-left text-card-foreground shadow-sm transition-colors hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
            <span className="flex w-full items-center justify-between"><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${bg}`}><Icon className={`h-5 w-5 ${color}`} /></span><ArrowUpRight className="h-4 w-4 text-muted-foreground" /></span>
            <span className="text-sm font-medium text-muted-foreground">{STATUS_LABELS[status]}</span>
            <span className={`text-3xl font-bold tabular-nums ${color}`}>{countText(count)}</span>
            <span className="text-xs text-muted-foreground">{validCount(count) ? "Lihat daftar quotation" : "Data status tidak tersedia"}</span>
          </button>;
        })}
      </div>
    </section>
    <section className="space-y-4">
      <div><h2 className="text-base font-semibold">Quotation Lead Time &amp; Conversion</h2><p className="mt-1 text-xs text-muted-foreground">Durasi aktual dan konversi langsung; — = tidak tersedia, 0 = nilai valid.</p></div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(metric => <MetricCard key={metric.title} {...metric} />)}</div>
    </section>
    <section className="space-y-3 rounded-xl border bg-muted/20 p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold"><Info className="h-4 w-4" /> Analytics data quality</h3>
      <p className="text-xs text-muted-foreground">Hasil konversi dan status terbaru untuk quotation yang dibuat dalam periode terpilih. Durasi memakai timestamp aktual yang valid. Order CANCELLED, referensi pelanggan berbeda, dan order sebelum quotation dibuat tidak dihitung.</p>
      <p className="text-xs text-muted-foreground">Hanya Order.referenceQuotationId langsung dihitung; order tanpa referensi tersebut atau hanya melalui Sample tidak otomatis dianggap konversi. Relasi legacy orderId tidak membuktikan arah konversi. Nol berarti tidak ada referensi langsung yang memenuhi syarat, bukan bukti tidak ada transaksi di luar data referensi.</p>
      {!quality ? <p className="text-xs text-muted-foreground">Diagnostik kualitas data tidak tersedia.</p> :
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">{diagnosticRows.map(([key,label]) => <div key={key} className="flex items-start justify-between gap-3 rounded-lg border bg-background p-3 text-xs"><dt className="text-muted-foreground">{label}</dt><dd className="font-semibold tabular-nums">{countText(quality[key])}</dd></div>)}</dl>}
    </section>
  </div>;
}
