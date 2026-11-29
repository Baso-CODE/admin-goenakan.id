"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useApi } from "@/hooks/useApi";
import { Loader2, Save, Sparkles, Zap } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CrmStatusConfigItem } from "../../types/crmStatus.type";

interface PipelineEventMeta {
  key: string;
  label: string;
  description: string;
}

const PIPELINE_EVENT_DEFINITIONS: PipelineEventMeta[] = [
  {
    key: "QUOTATION_SENT",
    label: "Quotation Dibuat / Dikirim (Sent / Follow Up)",
    description: "Saat sales membuat atau mengirim penawaran harga ke klien.",
  },
  {
    key: "QUOTATION_ACCEPTED",
    label: "Quotation Disetujui (Accepted)",
    description: "Saat penawaran disetujui atau dikonversi menjadi pesanan.",
  },
  {
    key: "ORDER_CREATED",
    label: "Sales Order / SPK Terbit (Order Created)",
    description: "Saat order baru diterbitkan untuk klien terkait.",
  },
  {
    key: "INVOICE_PAID",
    label: "Pembayaran / Invoice Lunas (PAID)",
    description: "Saat DP atau pelunasan invoice dikonfirmasi lunas.",
  },
  {
    key: "PRODUCTION_STARTED",
    label: "SOP Produksi Dimulai (Step Berjalan)",
    description: "Saat operator memulai tahapan produksi (Sablon/Bordir/dll).",
  },
  {
    key: "PRODUCTION_COMPLETED",
    label: "SOP Produksi Selesai (Siap Kirim)",
    description: "Saat seluruh tahapan produksi pada order selesai (Completed).",
  },
  {
    key: "SHIPMENT_DISPATCHED",
    label: "Pengiriman Outbound Dikirim (Dispatched / Resi)",
    description: "Saat barang keluar dikirim dan nomor resi diterbitkan.",
  },
  {
    key: "SHIPMENT_ARRIVED",
    label: "Pengiriman Tiba di Tujuan (Arrived)",
    description: "Saat status pengiriman outbound tercatat sudah tiba.",
  },
  {
    key: "ORDER_COMPLETED",
    label: "Order Selesai (Completed)",
    description: "Saat status transaksi order ditandai selesai sepenuhnya.",
  },
  {
    key: "ORDER_CANCELLED",
    label: "Order Dibatalkan (Cancelled)",
    description: "Saat Sales Order dibatalkan dan tidak ada transaksi aktif lain.",
  },
  {
    key: "QUOTATION_LOST",
    label: "Quotation Ditolak / Kadaluarsa / Batal",
    description: "Saat penawaran berakhir ditolak, expired, atau dibatalkan.",
  },
];

interface PipelineAutoSyncCardProps {
  statuses: CrmStatusConfigItem[];
  onStatusesUpdated: () => void;
}

export function PipelineAutoSyncCard({
  statuses,
  onStatusesUpdated,
}: PipelineAutoSyncCardProps) {
  const { fetchApi } = useApi();

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [syncEnabled, setSyncEnabled] = useState(true);
  const [eventMap, setEventMap] = useState<Record<string, string | null>>({});

  const loadSettings = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetchApi("/crm/settings");
      if (res.ok) {
        const json = await res.json();
        const data = json?.data || {};
        setSyncEnabled(data.pipelineSyncEnabled ?? true);
        setEventMap(
          data.pipelineEventMap && typeof data.pipelineEventMap === "object"
            ? data.pipelineEventMap
            : {},
        );
      }
    } catch {
      toast.error("Gagal memuat pengaturan sinkronisasi pipeline");
    } finally {
      setIsLoading(false);
    }
  }, [fetchApi]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const hasProdStage = statuses.some((s) => s.key === "IN_PRODUCTION");
  const hasShippedStage = statuses.some((s) => s.key === "SHIPPED");
  const missingDefaultErpStages = !hasProdStage || !hasShippedStage;

  const handleSeedErpStages = async () => {
    try {
      setIsSeeding(true);
      const res = await fetchApi("/crm/statuses/seed-erp", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menambahkan stage ERP");
      }
      toast.success(json?.message || "Stage ERP berhasil ditambahkan");
      onStatusesUpdated();
    } catch (err: any) {
      toast.error(err.message || "Gagal menambahkan stage ERP");
    } finally {
      setIsSeeding(false);
    }
  };

  const handleSaveMapping = async () => {
    try {
      setIsSaving(true);
      const res = await fetchApi("/crm/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pipelineSyncEnabled: syncEnabled,
          pipelineEventMap: eventMap,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menyimpan mapping auto-sync");
      }
      toast.success("Pengaturan Auto-Sync Pipeline ERP berhasil disimpan!");
    } catch (err: any) {
      toast.error(err.message || "Gagal menyimpan pengaturan auto-sync");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="border-stone-200 shadow-sm overflow-hidden bg-white">
      <CardHeader className="bg-stone-50/70 border-b border-stone-200/80 py-4 px-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-600" />
              <CardTitle className="text-sm font-bold text-stone-900">
                Sinkronisasi Otomatis Pipeline ERP
              </CardTitle>
              <Badge
                variant="outline"
                className={
                  syncEnabled
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px]"
                    : "bg-stone-100 text-stone-500 border-stone-200 text-[10px]"
                }
              >
                {syncEnabled ? "Aktif" : "Nonaktif"}
              </Badge>
            </div>
            <CardDescription className="text-xs text-stone-500">
              Pindahkan kartu prospek di Kanban Pipeline secara otomatis saat ada transaksi Quotation, Order, Pembayaran Invoice, SOP Produksi, atau Pengiriman di ERP.
            </CardDescription>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 bg-white border border-stone-200 px-3 py-1.5 rounded-lg">
              <span className="text-xs font-medium text-stone-700">Auto-Sync</span>
              <Switch
                checked={syncEnabled}
                onCheckedChange={setSyncEnabled}
                disabled={isLoading}
              />
            </div>

            {missingDefaultErpStages && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleSeedErpStages}
                disabled={isSeeding}
                className="h-8 text-xs border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 gap-1.5"
              >
                {isSeeding ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Tambah Stage Produksi & Kirim</span>
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-5 space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-8 text-xs text-stone-500 gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Memuat konfigurasi mapping...</span>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {PIPELINE_EVENT_DEFINITIONS.map((ev) => {
                const currentKey = eventMap[ev.key] ?? "";
                const matchedStatus = statuses.find((s) => s.key === currentKey);

                return (
                  <div
                    key={ev.key}
                    className="p-3 rounded-xl border border-stone-200 bg-stone-50/40 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-stone-900">{ev.label}</p>
                      <p className="text-[11px] text-stone-500 leading-snug mt-0.5">
                        {ev.description}
                      </p>
                    </div>

                    <Select
                      value={currentKey || "__NONE__"}
                      onValueChange={(val) =>
                        setEventMap((prev) => ({
                          ...prev,
                          [ev.key]: val === "__NONE__" ? null : val,
                        }))
                      }
                      disabled={!syncEnabled}
                    >
                      <SelectTrigger className="h-8 text-xs bg-white border-stone-200">
                        <SelectValue placeholder="Pilih kolom target Kanban..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__NONE__" className="text-xs text-stone-400">
                          -- Tidak Di-sync / Abaikan --
                        </SelectItem>
                        {statuses.map((st) => (
                          <SelectItem key={st.id} value={st.key} className="text-xs">
                            <span className="flex items-center gap-2">
                              <span
                                className="w-2 h-2 rounded-full inline-block shrink-0"
                                style={{ backgroundColor: st.color }}
                              />
                              <span>{st.label}</span>
                              <span className="text-[10px] font-mono text-stone-400">
                                ({st.key})
                              </span>
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {currentKey && !matchedStatus && (
                      <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                        Stage <code>{currentKey}</code> belum ada di daftar Status Prospek di atas.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end pt-2 border-t border-stone-100">
              <Button
                type="button"
                size="sm"
                onClick={handleSaveMapping}
                disabled={isSaving}
                className="h-8 px-4 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Simpan Mapping Auto-Sync</span>
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
