"use client";

import { useApi } from "@/hooks/useApi";
import { Loader2, Megaphone } from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { MarketingChannelBreakdown } from "./MarketingChannelBreakdown";
import {
  INITIAL_MARKETING_FILTERS,
  MarketingAnalyticsResponse,
  MarketingFilterState,
} from "./marketingDashboard.types";
import { MarketingFilterBar } from "./MarketingFilterBar";
import { MarketingLeadJourney } from "./MarketingLeadJourney";
import { MarketingMoreDetails } from "./MarketingMoreDetails";
import { MarketingOverviewCards } from "./MarketingOverviewCards";
import { MarketingPlatformTable } from "./MarketingPlatformTable";

export function MarketingDashboardView() {
  const { fetchApi } = useApi();

  const [filters, setFilters] = useState<MarketingFilterState>(
    INITIAL_MARKETING_FILTERS,
  );
  const [data, setData] = useState<MarketingAnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncingAttribution, setIsSyncingAttribution] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const params = new URLSearchParams();
      params.append("range", filters.range);
      if (filters.range === "custom" && filters.startDate && filters.endDate) {
        params.append("startDate", filters.startDate);
        params.append("endDate", filters.endDate);
      }
      params.append("compare", String(filters.compare));
      if (filters.activity !== "ALL") params.append("activity", filters.activity);
      if (filters.channelGroup !== "ALL") {
        params.append("channelGroup", filters.channelGroup);
      }
      if (filters.platform !== "ALL") params.append("platform", filters.platform);
      if (filters.campaign !== "ALL") params.append("campaign", filters.campaign);
      if (filters.temperature !== "ALL") {
        params.append("temperature", filters.temperature);
      }
      if (filters.country !== "ALL") params.append("country", filters.country);

      const res = await fetchApi(`/analytics/marketing?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.message || "Gagal memuat Marketing Dashboard");
      }
      setData(json.data);
    } catch (err: any) {
      setError(err.message || "Gagal memuat Marketing Dashboard");
    } finally {
      setIsLoading(false);
    }
  }, [fetchApi, filters]);

  useEffect(() => {
    if (filters.range === "custom" && (!filters.startDate || !filters.endDate)) {
      return;
    }
    loadAnalytics();
  }, [loadAnalytics, filters.range, filters.startDate, filters.endDate]);

  const handleSyncAttribution = async () => {
    try {
      setIsSyncingAttribution(true);
      const res = await fetchApi("/crm/leads/sync-marketing-attribution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recomputeAll: false, lookbackDays: 7 }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menyinkronkan atribusi marketing");
      }
      toast.success(json?.message || "Atribusi marketing diperbarui!");
      await loadAnalytics();
    } catch (err: any) {
      toast.error(err.message || "Gagal menyinkronkan atribusi marketing");
    } finally {
      setIsSyncingAttribution(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 text-emerald-700 rounded-xl border border-emerald-500/20">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-stone-900">Marketing Dashboard</h2>
            <p className="text-xs text-stone-500">
              Performa akuisisi WA CRM, konversi Sales Funnel, dan atribusi Revenue (Paid) per platform
            </p>
          </div>
        </div>
        <Link
          href="/super-admin/whatsapp-crm"
          className="text-xs font-semibold text-emerald-700 hover:underline"
        >
          Buka WA CRM Inbox →
        </Link>
      </div>

      <MarketingFilterBar
        filters={filters}
        onChange={setFilters}
        campaigns={data?.filterOptions?.campaigns || []}
        countries={data?.filterOptions?.countries || []}
        isLoading={isLoading}
        isSyncingAttribution={isSyncingAttribution}
        onRefresh={loadAnalytics}
        onSyncAttribution={handleSyncAttribution}
      />

      {error && (
        <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-700">
          {error}
        </div>
      )}

      {isLoading && !data ? (
        <div className="flex items-center justify-center py-20 text-stone-500 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          <span>Memuat data Marketing Dashboard...</span>
        </div>
      ) : data ? (
        <div className="space-y-8">
          <MarketingOverviewCards overview={data.overview} comparison={data.comparison} />
          <MarketingLeadJourney leadJourney={data.leadJourney} />
          <MarketingChannelBreakdown breakdowns={data.breakdowns} />
          <MarketingPlatformTable rows={data.platformPerformance} />
          <MarketingMoreDetails moreDetail={data.moreDetail} />
        </div>
      ) : null}
    </div>
  );
}
