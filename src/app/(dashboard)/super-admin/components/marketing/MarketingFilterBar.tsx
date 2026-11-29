"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RefreshCw, RotateCcw } from "lucide-react";
import React from "react";
import {
  INITIAL_MARKETING_FILTERS,
  MarketingFilterState,
} from "./marketingDashboard.types";

const PLATFORM_FILTER_OPTIONS = [
  "Google Ads",
  "Meta Ads",
  "TikTok Ads",
  "Instagram",
  "Facebook",
  "TikTok",
  "LinkedIn",
  "Google Search",
  "Google Business Profile",
  "Other Sites",
  "Direct",
  "Referral by Person",
  "Existing Customer",
  "Event / Exhibition",
  "Other",
];

interface MarketingFilterBarProps {
  filters: MarketingFilterState;
  onChange: (next: MarketingFilterState) => void;
  campaigns: string[];
  countries: string[];
  isLoading: boolean;
  isSyncingAttribution: boolean;
  onRefresh: () => void;
  onSyncAttribution: () => void;
}

export function MarketingFilterBar({
  filters,
  onChange,
  campaigns,
  countries,
  isLoading,
  isSyncingAttribution,
  onRefresh,
  onSyncAttribution,
}: MarketingFilterBarProps) {
  const update = (patch: Partial<MarketingFilterState>) =>
    onChange({ ...filters, ...patch });

  return (
    <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Date range */}
          <Select value={filters.range} onValueChange={(v) => update({ range: v })}>
            <SelectTrigger className="h-8 w-[150px] text-xs">
              <SelectValue placeholder="Periode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="this_month">Bulan Ini</SelectItem>
              <SelectItem value="last_month">Bulan Lalu</SelectItem>
              <SelectItem value="today">Hari Ini</SelectItem>
              <SelectItem value="7days">7 Hari Terakhir</SelectItem>
              <SelectItem value="30days">30 Hari Terakhir</SelectItem>
              <SelectItem value="90days">90 Hari Terakhir</SelectItem>
              <SelectItem value="1year">1 Tahun Terakhir</SelectItem>
              <SelectItem value="custom">Kustom Tanggal</SelectItem>
            </SelectContent>
          </Select>

          {filters.range === "custom" && (
            <div className="flex items-center gap-1.5">
              <Input
                type="date"
                value={filters.startDate}
                onChange={(e) => update({ startDate: e.target.value })}
                className="h-8 text-xs w-[135px]"
              />
              <span className="text-xs text-stone-400">–</span>
              <Input
                type="date"
                value={filters.endDate}
                onChange={(e) => update({ endDate: e.target.value })}
                className="h-8 text-xs w-[135px]"
              />
            </div>
          )}

          {/* Compare toggle */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-stone-200 bg-stone-50">
            <Checkbox
              id="mkt-compare"
              checked={filters.compare}
              onCheckedChange={(checked) => update({ compare: Boolean(checked) })}
            />
            <Label htmlFor="mkt-compare" className="text-xs cursor-pointer">
              Bandingkan periode sebelumnya
            </Label>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSyncAttribution}
            disabled={isSyncingAttribution || isLoading}
            className="h-8 text-xs gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
            title="Hitung ulang atribusi order 90 hari, kurs harian & auto-cold 7 hari"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncingAttribution ? "animate-spin" : ""}`}
            />
            <span>{isSyncingAttribution ? "Menyinkronkan..." : "Sinkronkan Atribusi"}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isLoading}
            className="h-8 text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange(INITIAL_MARKETING_FILTERS)}
            className="h-8 text-xs gap-1 text-stone-500"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </Button>
        </div>
      </div>

      {/* Dimension Filters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <Select value={filters.activity} onValueChange={(v) => update({ activity: v })}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Activity" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Activity: Semua</SelectItem>
            <SelectItem value="ONLINE">Online</SelectItem>
            <SelectItem value="OFFLINE">Offline</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={filters.channelGroup}
          onValueChange={(v) => update({ channelGroup: v })}
        >
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Channel Group" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Channel: Semua</SelectItem>
            <SelectItem value="ADS">Ads</SelectItem>
            <SelectItem value="SOCIAL_MEDIA">Social Media</SelectItem>
            <SelectItem value="SEO">SEO</SelectItem>
            <SelectItem value="REFERRAL">Referral</SelectItem>
            <SelectItem value="DIRECT">Direct</SelectItem>
            <SelectItem value="OFFLINE">Offline</SelectItem>
            <SelectItem value="NO_SOURCE">No Source</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filters.platform} onValueChange={(v) => update({ platform: v })}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Platform" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Platform: Semua</SelectItem>
            {PLATFORM_FILTER_OPTIONS.map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.campaign} onValueChange={(v) => update({ campaign: v })}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Campaign" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Campaign: Semua</SelectItem>
            {campaigns.map((camp) => (
              <SelectItem key={camp} value={camp}>
                {camp}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filters.temperature}
          onValueChange={(v) => update({ temperature: v })}
        >
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Temperature" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Suhu: Semua</SelectItem>
            <SelectItem value="HOT">Hot</SelectItem>
            <SelectItem value="WARM">Warm</SelectItem>
            <SelectItem value="COLD">Cold</SelectItem>
            <SelectItem value="NOT_SET">Not Set</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filters.country} onValueChange={(v) => update({ country: v })}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Country" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Negara: Semua</SelectItem>
            <SelectItem value="DOMESTIC">Domestik (ID)</SelectItem>
            <SelectItem value="INTERNATIONAL">Internasional</SelectItem>
            {countries
              .filter((c) => c !== "ID" && c !== "UNKNOWN")
              .map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
