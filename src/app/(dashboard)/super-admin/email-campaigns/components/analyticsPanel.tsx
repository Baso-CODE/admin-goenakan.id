"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
export type NewsletterAnalytics = {
  accepted: number; trackingAccepted: number; uniqueOpens: number | null;
  uniqueClicks: number | null; oneClickUnsubscribes: number | null;
  openRate: number | null; clickRate: number | null; deliveryRate: null;
  delivered: null; bounced: null; complaints: null;
};
export type DeliveryAnalyticsSummary = { id: string; status: string; total: number; counts: Record<string, number>; analytics?: NewsletterAnalytics };
const number = (v: number | null | undefined) => v == null ? "N/A" : v.toLocaleString("id-ID");
const rate = (v: number | null | undefined) => v == null ? "N/A" : `${v.toFixed(2)}%`;
export default function AnalyticsPanel({ summary }: { summary: DeliveryAnalyticsSummary }) {
  const a = summary.analytics;
  if (!a) return <p className="text-sm text-muted-foreground">Analytics belum tersedia. Perbarui backend terlebih dahulu.</p>;
  const entries: [string, string][] = [
    ["Audience", number(summary.total)], ["SMTP Accepted", number(a.accepted)],
    ["Failed", number(summary.counts.FAILED)], ["Unknown", number(summary.counts.UNKNOWN)],
    ["Skipped", number(summary.counts.SKIPPED)], ["Tracking coverage", `${a.trackingAccepted}/${a.accepted}`],
    ["Unique detected opens", number(a.uniqueOpens)], ["Unique detected CTA clicks", number(a.uniqueClicks)],
    ["Detected open rate", rate(a.openRate)], ["Detected click rate", rate(a.clickRate)],
    ["One-click unsubscribes", number(a.oneClickUnsubscribes)], ["Confirmed delivered", "N/A"], ["Provider bounces", "N/A"], ["Spam complaints", "N/A"],
  ];
  const download = () => {
    const rows = [["Metric", "Value"], ...entries];
    const csv = rows.map(row => row.map(v => '"' + v.replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], {type:'text/csv;charset=utf-8'}));
    const link = document.createElement('a'); link.href = url; link.download = 'newsletter-campaign-analytics.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <Card><CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2"><CardTitle className="text-base">Campaign Analytics</CardTitle><Button variant="outline" size="sm" onClick={download}>Export CSV</Button></CardHeader><CardContent className="space-y-4"><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{entries.map(([label,value])=><div key={label} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-lg font-semibold tabular-nums">{value}</p></div>)}</div><p className="text-xs text-muted-foreground">Rates use SMTP-accepted recipients with tracking links, not confirmed deliveries. Opens and clicks are approximate (privacy proxies and automated scanners). Historical untracked messages and provider-only metrics are unavailable. One-click count excludes ordinary unsubscribe links.</p></CardContent></Card>;
}
