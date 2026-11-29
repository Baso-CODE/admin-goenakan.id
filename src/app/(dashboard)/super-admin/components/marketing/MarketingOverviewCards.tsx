"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DollarSign,
  Flame,
  MessageSquare,
  Percent,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from "lucide-react";
import React from "react";
import {
  formatIdr,
  formatInt,
  MarketingAnalyticsResponse,
} from "./marketingDashboard.types";

function DeltaBadge({
  delta,
  inverseGood = false,
}: {
  delta?: number | null;
  inverseGood?: boolean;
}) {
  if (delta === null || delta === undefined) {
    return (
      <span className="text-[11px] text-stone-400">
        vs periode sebelumnya: -
      </span>
    );
  }
  const positive = delta >= 0;
  const isGood = inverseGood ? !positive : positive;
  return (
    <span
      className={`text-[11px] font-medium ${
        isGood ? "text-emerald-600" : "text-rose-600"
      }`}
    >
      {positive ? "+" : ""}
      {delta}% vs periode sebelumnya
    </span>
  );
}

export function MarketingOverviewCards({
  overview,
  comparison,
}: {
  overview: MarketingAnalyticsResponse["overview"];
  comparison: MarketingAnalyticsResponse["comparison"];
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-bold text-stone-900">A. Overview</h2>
        <span className="text-xs text-stone-500">
          Zona waktu Jakarta (WIB), nilai IDR tanpa order uji & batal
        </span>
      </div>

      {/* Row 1: Leads, Hot/Warm/Cold, Paid Sales, Revenue (Paid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
            <CardTitle className="text-xs font-semibold text-stone-600">
              Leads (Incoming Chats)
            </CardTitle>
            <MessageSquare className="w-4 h-4 text-blue-600" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold text-stone-900">
              {formatInt(overview.leads)}
            </div>
            <DeltaBadge delta={comparison?.leadsDeltaPct} />
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
            <CardTitle className="text-xs font-semibold text-stone-600">
              Hot / Warm / Cold
            </CardTitle>
            <Flame className="w-4 h-4 text-rose-500" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold flex-wrap">
              <span className="text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                Hot {formatInt(overview.temperatures.hot)}
              </span>
              <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                Warm {formatInt(overview.temperatures.warm)}
              </span>
              <span className="text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                Cold {formatInt(overview.temperatures.cold)}
              </span>
            </div>
            <p className="text-[11px] text-stone-400">
              Not Set: {formatInt(overview.temperatures.notSet)} leads
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
            <CardTitle className="text-xs font-semibold text-stone-600">
              Paid Sales
            </CardTitle>
            <ShoppingBag className="w-4 h-4 text-emerald-600" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold text-stone-900">
              {formatInt(overview.paidSales)}
            </div>
            <DeltaBadge delta={comparison?.paidSalesDeltaPct} />
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
            <CardTitle className="text-xs font-semibold text-stone-600">
              Revenue (Paid)
            </CardTitle>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold text-emerald-700">
              {formatIdr(overview.revenuePaid)}
            </div>
            <DeltaBadge delta={comparison?.revenuePaidDeltaPct} />
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Marketing Spend, ROAS (Rough), ROI (Rough), Cost per Lead */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
            <CardTitle className="text-xs font-semibold text-stone-600">
              Marketing Spend (Finance)
            </CardTitle>
            <Wallet className="w-4 h-4 text-amber-600" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold text-stone-900">
              {formatIdr(overview.marketingSpend)}
            </div>
            <DeltaBadge delta={comparison?.marketingSpendDeltaPct} inverseGood />
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
            <CardTitle className="text-xs font-semibold text-stone-600">
              ROAS (Rough)
            </CardTitle>
            <TrendingUp className="w-4 h-4 text-purple-600" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold text-stone-900">
              {overview.roas !== null ? `${overview.roas.toFixed(2)}x` : "-"}
            </div>
            <DeltaBadge delta={comparison?.roasDeltaPct} />
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
            <CardTitle className="text-xs font-semibold text-stone-600">
              ROI (Rough)
            </CardTitle>
            <Percent className="w-4 h-4 text-indigo-600" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold text-stone-900">
              {overview.roi !== null ? `${overview.roi.toFixed(1)}%` : "-"}
            </div>
            <DeltaBadge delta={comparison?.roiDeltaPct} />
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1.5 space-y-0">
            <CardTitle className="text-xs font-semibold text-stone-600">
              Cost per Lead
            </CardTitle>
            <Wallet className="w-4 h-4 text-sky-600" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-2xl font-bold text-stone-900">
              {overview.costPerLead !== null ? formatIdr(overview.costPerLead) : "-"}
            </div>
            <DeltaBadge delta={comparison?.costPerLeadDeltaPct} inverseGood />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
