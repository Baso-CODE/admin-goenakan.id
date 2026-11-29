"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Info } from "lucide-react";
import Link from "next/link";
import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MarketingAnalyticsResponse } from "./marketingDashboard.types";

export function MarketingMoreDetails({
  moreDetail,
}: {
  moreDetail: MarketingAnalyticsResponse["moreDetail"];
}) {
  return (
    <section className="space-y-4">
      <h2 className="text-base font-bold text-stone-900">G. More Detail</h2>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Lost Reasons</CardTitle>
            <CardDescription className="text-xs">
              Dipilih admin saat status lead ditutup (LOST)
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[240px]">
            {moreDetail.lostReasons.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-stone-400">
                Belum ada data alasan lost pada periode ini
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={moreDetail.lostReasons} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="label" width={110} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Leads" fill="#e11d48" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Products Asked</CardTitle>
            <CardDescription className="text-xs">
              Kategori produk yang ditanyakan prospek
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[240px]">
            {moreDetail.productsAsked.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-stone-400">
                Belum ada kategori produk tercatat pada periode ini
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={moreDetail.productsAsked.slice(0, 8)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Ditanyakan" fill="#2563eb" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              New vs Repeat Customers
            </CardTitle>
            <CardDescription className="text-xs">
              Pelanggan pertama kali vs repeat order (Paid Sales)
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[240px]">
            {moreDetail.newVsRepeatMonthly.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-stone-400">
                Belum ada order paid pada periode ini
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={moreDetail.newVsRepeatMonthly}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="newCustomers" name="New Customer" stackId="c" fill="#10b981" />
                  <Bar dataKey="repeatCustomers" name="Repeat Customer" stackId="c" fill="#6366f1" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Phase 3 & Section H Readiness Info Banner */}
      <div className="p-4 rounded-xl border border-stone-200 bg-stone-50 text-xs text-stone-600 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-stone-800">
            Bagian E (Ads by Campaign via API), Bagian F (Website GA4), & Bagian H (Per Admin)
          </p>
          <p>
            Bagian <strong>E</strong> &amp; <strong>F</strong> akan terisi otomatis pada <strong>Fase 3</strong> setelah integrasi API Google/Meta/TikTok Ads dan GA4 Data API diaktifkan.
            Untuk metrik per admin (<strong>Bagian H</strong>), silakan gunakan tab{" "}
            <Link href="/super-admin" className="text-emerald-700 underline font-semibold">
              Sales Performance
            </Link>{" "}
            di Main Dashboard.
          </p>
        </div>
      </div>
    </section>
  );
}
