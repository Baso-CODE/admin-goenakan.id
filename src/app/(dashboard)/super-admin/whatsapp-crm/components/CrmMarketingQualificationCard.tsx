"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useApi } from "@/hooks/useApi";
import { Flame, Globe, History, Layers, Loader2, Lock } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CrmChannelGroupType,
  CrmLeadCycleItem,
  CrmMarketingOptionsResponse,
  CrmTemperatureType,
} from "../types/crmMarketing.type";
import { CrmLeadItem } from "./LeadCardItem";

interface CrmMarketingQualificationCardProps {
  lead: CrmLeadItem;
  onLeadUpdated?: (updated: Partial<CrmLeadItem> & { id: string }) => void;
}

export function CrmMarketingQualificationCard({
  lead,
  onLeadUpdated,
}: CrmMarketingQualificationCardProps) {
  const { fetchApi } = useApi();

  const [options, setOptions] = useState<CrmMarketingOptionsResponse | null>(null);
  const [cycles, setCycles] = useState<CrmLeadCycleItem[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const [channelGroup, setChannelGroup] = useState<CrmChannelGroupType>(
    lead.channelGroup || "NO_SOURCE",
  );
  const [platform, setPlatform] = useState<string>(lead.platform || "");
  const [sourceNotes, setSourceNotes] = useState<string>(lead.sourceNotes || "");
  const [lostReason, setLostReason] = useState<string>(lead.lostReason || "");
  const [lostReasonNote, setLostReasonNote] = useState<string>(lead.lostReasonNote || "");
  const [selectedProducts, setSelectedProducts] = useState<string[]>(
    Array.isArray(lead.productCategoryIds) ? lead.productCategoryIds : [],
  );

  useEffect(() => {
    setChannelGroup(lead.channelGroup || "NO_SOURCE");
    setPlatform(lead.platform || "");
    setSourceNotes(lead.sourceNotes || "");
    setLostReason(lead.lostReason || "");
    setLostReasonNote(lead.lostReasonNote || "");
    setSelectedProducts(
      Array.isArray(lead.productCategoryIds) ? lead.productCategoryIds : [],
    );
  }, [lead]);

  const loadData = useCallback(async () => {
    try {
      const [optRes, cycRes] = await Promise.all([
        fetchApi("/crm/leads/marketing-options"),
        fetchApi(`/crm/leads/${lead.id}/cycles`),
      ]);
      if (optRes.ok) {
        const optJson = await optRes.json();
        if (optJson.data) setOptions(optJson.data);
      }
      if (cycRes.ok) {
        const cycJson = await cycRes.json();
        if (Array.isArray(cycJson.data)) setCycles(cycJson.data);
      }
    } catch {
      // Non-critical load failure
    }
  }, [fetchApi, lead.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const saveDetails = async (payload: Record<string, any>, successMsg: string) => {
    try {
      setIsSaving(true);
      const res = await fetchApi(`/crm/leads/${lead.id}/marketing-details`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menyimpan data marketing");
      }
      if (json.data) {
        onLeadUpdated?.(json.data);
      }
      toast.success(successMsg);
      loadData();
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan saat menyimpan");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleProduct = (categoryId: string) => {
    const next = selectedProducts.includes(categoryId)
      ? selectedProducts.filter((id) => id !== categoryId)
      : [...selectedProducts, categoryId];
    setSelectedProducts(next);
    saveDetails({ productCategoryIds: next }, "Produk ditanyakan diperbarui");
  };

  const manualGroupEntry = options?.manualSources.find(
    (s) => s.channelGroup === channelGroup,
  );
  const isAdsAuto = Boolean(lead.isAutoAttributed && lead.channelGroup === "ADS");

  return (
    <div className="p-3.5 bg-stone-50/70 border border-stone-200 rounded-xl space-y-3.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-emerald-600" />
          <span>Data Marketing & Kualifikasi</span>
        </Label>
        {lead.countryCode && (
          <Badge variant="outline" className="text-[10px] font-mono bg-white">
            {lead.countryCode === "ID" ? "ID (Domestik)" : `${lead.countryCode} (Intl)`}
          </Badge>
        )}
      </div>

      {/* 1. Lead Temperature */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-stone-700 flex items-center gap-1">
            <Flame className="w-3 h-3 text-rose-500" />
            <span>Suhu Prospek (Lead Temperature)</span>
          </span>
          {lead.temperatureLocked && (
            <span className="inline-flex items-center gap-1 text-[10px] text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded font-semibold">
              <Lock className="w-2.5 h-2.5" />
              <span>Terkunci HOT</span>
            </span>
          )}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {(["HOT", "WARM", "COLD"] as CrmTemperatureType[]).map((temp) => {
            const active = lead.temperature === temp;
            const disabled = Boolean(isSaving || (lead.temperatureLocked && temp !== "HOT"));
            return (
              <Button
                key={temp}
                type="button"
                size="sm"
                variant={active ? "default" : "outline"}
                disabled={disabled}
                onClick={() => saveDetails({ temperature: temp }, `Suhu diatur ke ${temp}`)}
                className={`h-7 text-[11px] font-semibold ${
                  active && temp === "HOT"
                    ? "bg-rose-600 hover:bg-rose-700 text-white"
                    : active && temp === "WARM"
                    ? "bg-amber-500 hover:bg-amber-600 text-white"
                    : active && temp === "COLD"
                    ? "bg-sky-600 hover:bg-sky-700 text-white"
                    : "bg-white text-stone-700"
                }`}
              >
                {temp}
              </Button>
            );
          })}
          <Button
            type="button"
            size="sm"
            variant={!lead.temperature ? "secondary" : "outline"}
            disabled={Boolean(isSaving || lead.temperatureLocked)}
            onClick={() => saveDetails({ temperature: null }, "Suhu dikosongkan (Not Set)")}
            className="h-7 text-[10px]"
          >
            Not Set
          </Button>
        </div>
      </div>

      {/* 2. Source Attribution */}
      <div className="space-y-1.5 pt-2 border-t border-stone-200/80">
        <span className="text-[11px] font-semibold text-stone-700 flex items-center gap-1">
          <Globe className="w-3 h-3 text-sky-600" />
          <span>Sumber Prospek</span>
        </span>
        {isAdsAuto ? (
          <div className="p-2 bg-sky-50 border border-sky-200 rounded-lg text-[11px] text-sky-900 flex items-center justify-between">
            <span>
              Auto Ads: <strong>{lead.platform || "Meta Ads"}</strong>
              {lead.utmCampaign ? ` (Campaign: ${lead.utmCampaign})` : ""}
            </span>
            <Badge variant="outline" className="text-[9px] bg-white text-sky-700 border-sky-200">
              Auto
            </Badge>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <Select
                value={channelGroup}
                onValueChange={(val) => {
                  const nextGroup = val as CrmChannelGroupType;
                  setChannelGroup(nextGroup);
                  const entry = options?.manualSources.find((s) => s.channelGroup === nextGroup);
                  setPlatform(entry?.platforms[0] || "");
                }}
              >
                <SelectTrigger className="h-7 text-[11px] bg-white">
                  <SelectValue placeholder="Channel Group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NO_SOURCE" className="text-xs">
                    Belum Dipilih
                  </SelectItem>
                  {(options?.manualSources || []).map((grp) => (
                    <SelectItem key={grp.channelGroup} value={grp.channelGroup} className="text-xs">
                      {grp.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                disabled={!manualGroupEntry}
                value={platform || ""}
                onValueChange={(val) => setPlatform(val)}
              >
                <SelectTrigger className="h-7 text-[11px] bg-white">
                  <SelectValue placeholder="Platform" />
                </SelectTrigger>
                <SelectContent>
                  {(manualGroupEntry?.platforms || []).map((pl) => (
                    <SelectItem key={pl} value={pl} className="text-xs">
                      {pl}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-1.5">
              <Input
                value={sourceNotes}
                onChange={(e) => setSourceNotes(e.target.value)}
                placeholder="Catatan sumber (cth: nama event/referral)..."
                className="h-7 text-[11px] bg-white flex-1"
              />
              <Button
                type="button"
                size="sm"
                disabled={isSaving}
                onClick={() =>
                  saveDetails(
                    {
                      channelGroup,
                      platform: channelGroup === "NO_SOURCE" ? null : platform || null,
                      sourceNotes,
                    },
                    "Sumber prospek diperbarui",
                  )
                }
                className="h-7 px-2.5 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : "Simpan"}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* 3. Products Asked */}
      <div className="space-y-1.5 pt-2 border-t border-stone-200/80">
        <span className="text-[11px] font-semibold text-stone-700 block">
          Kategori Produk Ditanyakan
        </span>
        <div className="flex flex-wrap gap-1">
          {(options?.productCategories || []).map((cat) => {
            const active = selectedProducts.includes(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                disabled={isSaving}
                onClick={() => handleToggleProduct(cat.id)}
                className={`px-2 py-0.5 rounded text-[10px] border transition-colors cursor-pointer ${
                  active
                    ? "bg-emerald-600 text-white border-emerald-600 font-semibold"
                    : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
                }`}
              >
                {cat.name}
              </button>
            );
          })}
          {options && options.productCategories.length === 0 && (
            <span className="text-[10px] text-stone-400">Belum ada kategori produk aktif.</span>
          )}
        </div>
      </div>

      {/* 4. Lost Reason */}
      <div
        className={`space-y-1.5 pt-2 border-t border-stone-200/80 ${
          lead.status === "LOST" ? "p-2 rounded-lg bg-rose-50/70 border border-rose-200" : ""
        }`}
      >
        <span className="text-[11px] font-semibold text-stone-700 block">
          Alasan Lost {lead.status === "LOST" && <span className="text-rose-600">*</span>}
        </span>
        <div className="flex gap-1.5">
          <Select value={lostReason || "NONE"} onValueChange={(v) => setLostReason(v === "NONE" ? "" : v)}>
            <SelectTrigger className="h-7 text-[11px] bg-white flex-1">
              <SelectValue placeholder="Pilih alasan batal..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="NONE" className="text-xs">
                -- Belum ada --
              </SelectItem>
              {(options?.lostReasons || []).map((r) => (
                <SelectItem key={r.key} value={r.key} className="text-xs">
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isSaving}
            onClick={() =>
              saveDetails(
                { lostReason: lostReason || null, lostReasonNote },
                "Alasan Lost disimpan",
              )
            }
            className="h-7 px-2.5 text-[11px] bg-white"
          >
            Simpan
          </Button>
        </div>
        <Input
          value={lostReasonNote}
          onChange={(e) => setLostReasonNote(e.target.value)}
          placeholder="Catatan detail alasan (opsional)..."
          className="h-7 text-[11px] bg-white"
        />
      </div>

      {/* 5. Cycle History (>30 days) */}
      {cycles.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-stone-200/80">
          <span className="text-[11px] font-semibold text-stone-700 flex items-center gap-1">
            <History className="w-3 h-3 text-stone-500" />
            <span>Riwayat Siklus Prospek ({cycles.length})</span>
          </span>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {cycles.map((c, idx) => (
              <div
                key={c.id}
                className="flex items-center justify-between text-[10px] bg-white px-2 py-1 rounded border border-stone-200"
              >
                <span className="truncate font-medium text-stone-700">
                  #{cycles.length - idx} • {c.platform || c.channelGroup} ({c.finalStatus})
                </span>
                <span className="text-stone-400 font-mono shrink-0 ml-2">
                  {new Date(c.openedAt).toLocaleDateString("id-ID")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
