"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatIdr,
  formatInt,
  MarketingAnalyticsResponse,
} from "./marketingDashboard.types";

const DONUT_COLORS = ["#2563eb", "#10b981", "#f59e0b", "#9ca3af"];

const CHANNEL_SERIES = [
  { key: "ads", name: "Ads", color: "#2563eb" },
  { key: "socialMedia", name: "Social Media", color: "#ec4899" },
  { key: "seo", name: "SEO", color: "#10b981" },
  { key: "referral", name: "Referral", color: "#8b5cf6" },
  { key: "direct", name: "Direct", color: "#0ea5e9" },
  { key: "offline", name: "Offline", color: "#f59e0b" },
  { key: "noSource", name: "No Source", color: "#9ca3af" },
];

export function MarketingChannelBreakdown({
  breakdowns,
}: {
  breakdowns: MarketingAnalyticsResponse["breakdowns"];
}) {
  const donutData = [
    { name: "Ads", value: breakdowns.byActivityDonut.ads },
    { name: "Organic", value: breakdowns.byActivityDonut.organic },
    { name: "Offline", value: breakdowns.byActivityDonut.offline },
    { name: "No Source", value: breakdowns.byActivityDonut.noSource },
  ];

  const totalCountries =
    breakdowns.byCountrySummary.domestic + breakdowns.byCountrySummary.international;
  const domesticPct =
    totalCountries > 0
      ? Math.round((breakdowns.byCountrySummary.domestic / totalCountries) * 100)
      : 0;

  return (
    <section className="space-y-4">
      <h2 className="text-base font-bold text-stone-900">
        C. Ads vs Organic vs Offline
      </h2>

      {/* Row 1: Activity Donut + Monthly Channel Leads + Monthly Channel Revenue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Leads by Activity</CardTitle>
            <CardDescription className="text-xs">
              Ads, Organic (Social/SEO/Referral/Direct), Offline, No Source
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={2}
                >
                  {donutData.map((_, idx) => (
                    <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Leads by Channel Group
            </CardTitle>
            <CardDescription className="text-xs">Distribusi bulanan (WIB)</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={breakdowns.monthlyChannelLeads}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                {CHANNEL_SERIES.map((s) => (
                  <Bar key={s.key} dataKey={s.key} name={s.name} stackId="a" fill={s.color} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Revenue by Channel Group
            </CardTitle>
            <CardDescription className="text-xs">Nilai Paid Revenue bulanan (IDR)</CardDescription>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={breakdowns.monthlyChannelRevenue}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: any) => formatIdr(Number(v))} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                {CHANNEL_SERIES.map((s) => (
                  <Bar key={s.key} dataKey={s.key} name={s.name} stackId="r" fill={s.color} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Leads by Country + Leads by Website Page */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Leads by Country</CardTitle>
            <CardDescription className="text-xs">
              Domestik (62): {formatInt(breakdowns.byCountrySummary.domestic)} ({domesticPct}%) •
              Internasional: {formatInt(breakdowns.byCountrySummary.international)}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={breakdowns.byCountry.slice(0, 10)}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="countryCode" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Leads" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Leads by Website Page</CardTitle>
            <CardDescription className="text-xs">
              Halaman tempat tombol WhatsApp diklik (home, product, article)
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0 max-h-[240px] overflow-y-auto">
            <Table>
              <TableHeader className="bg-stone-50">
                <TableRow>
                  <TableHead className="text-xs">Page Path</TableHead>
                  <TableHead className="text-xs text-right">Leads</TableHead>
                  <TableHead className="text-xs text-right">Paid Sales</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {breakdowns.byWebsitePage.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-xs text-stone-400 py-6">
                      Belum ada klik tombol WhatsApp website pada periode ini
                    </TableCell>
                  </TableRow>
                ) : (
                  breakdowns.byWebsitePage.map((row) => (
                    <TableRow key={row.pagePath}>
                      <TableCell className="text-xs font-mono truncate max-w-[260px]">
                        {row.pagePath}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono">
                        {formatInt(row.leads)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-mono">
                        {formatInt(row.paidSales)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
