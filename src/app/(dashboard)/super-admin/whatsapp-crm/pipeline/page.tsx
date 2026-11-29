"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebounce } from "@/helper/debounce";
import { useApi } from "@/hooks/useApi";
import {
  ArrowLeft,
  Globe,
  Kanban,
  Link2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Sliders,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CrmChatDrawer } from "../components/CrmChatDrawer";
import { CrmLeadItem } from "../components/LeadCardItem";
import { LinkCustomerDialog } from "../components/LinkCustomerDialog";
import { QuickAddStatusDialog } from "../components/QuickAddStatusDialog";
import {
  PipelineBoardData,
  PipelineColumn,
  PipelineLeadItem,
} from "../types/crmPipeline.type";
import { CrmStatusConfigItem } from "../types/crmStatus.type";
import { PipelineLeadCard } from "./components/PipelineLeadCard";

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export default function SalesPipelineKanbanPage() {
  const { data: session } = useSession();
  const isSuperAdmin = session?.user?.role === "SUPER_ADMIN";

  const { fetchApi } = useApi();

  const [activeTab, setActiveTab] = useState<"all" | "me" | "unassigned">("all");
  const [trafficSource, setTrafficSource] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  const [columns, setColumns] = useState<PipelineColumn[]>([]);
  const [statuses, setStatuses] = useState<CrmStatusConfigItem[]>([]);
  const [summary, setSummary] = useState<{
    totalLeads: number;
    totalPipelineValue: number;
    counts?: { all: number; me: number; unassigned: number };
  }>({ totalLeads: 0, totalPipelineValue: 0 });
  const [csUsers, setCsUsers] = useState<
    Array<{ id: string; name?: string | null; email?: string | null }>
  >([]);
  const [receiverSessionId, setReceiverSessionId] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isAutoLinking, setIsAutoLinking] = useState(false);
  const [isAutoStaging, setIsAutoStaging] = useState(false);
  const [syncingLeadId, setSyncingLeadId] = useState<string | null>(null);
  const [draggedLead, setDraggedLead] = useState<{
    leadId: string;
    fromStatus: string;
  } | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);

  const [activeChatLead, setActiveChatLead] = useState<CrmLeadItem | null>(null);
  const [linkingLead, setLinkingLead] = useState<PipelineLeadItem | null>(null);
  const [quickAddStatusOpen, setQuickAddStatusOpen] = useState(false);

  const fetchBoard = useCallback(
    async (silent = false) => {
      try {
        if (!silent) setIsLoading(true);
        const params = new URLSearchParams();
        if (activeTab !== "all") params.append("assignedTo", activeTab);
        if (trafficSource !== "ALL") params.append("trafficSource", trafficSource);
        if (debouncedSearch.trim()) params.append("search", debouncedSearch.trim());

        const res = await fetchApi(`/crm/leads/pipeline?${params.toString()}`);
        if (!res.ok) {
          throw new Error("Gagal mengambil data pipeline board");
        }
        const json = await res.json();
        const data = json?.data as PipelineBoardData | undefined;
        if (data) {
          setColumns(Array.isArray(data.columns) ? data.columns : []);
          setStatuses(Array.isArray(data.statuses) ? data.statuses : []);
          setSummary(data.summary || { totalLeads: 0, totalPipelineValue: 0 });
        }
      } catch (err: any) {
        if (!silent) {
          toast.error(err.message || "Gagal memuat papan pipeline");
        }
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [fetchApi, activeTab, trafficSource, debouncedSearch],
  );

  useEffect(() => {
    fetchBoard();
  }, [fetchBoard]);

  useEffect(() => {
    const loadHelpers = async () => {
      try {
        const [csRes, settingRes] = await Promise.all([
          fetchApi("/crm/leads/cs-users"),
          fetchApi("/crm/settings"),
        ]);
        if (csRes.ok) {
          const csJson = await csRes.json();
          setCsUsers(Array.isArray(csJson.data) ? csJson.data : []);
        }
        if (settingRes.ok) {
          const sJson = await settingRes.json();
          if (sJson.data?.leadReceiverSessionId) {
            setReceiverSessionId(sJson.data.leadReceiverSessionId);
            return;
          }
        }
        const sessRes = await fetch("/api/wa/sessions");
        if (sessRes.ok) {
          const sessJson = await sessRes.json();
          const items = Array.isArray(sessJson) ? sessJson : sessJson?.data || [];
          const working = items.find((s: any) => s.status === "WORKING") || items[0];
          if (working?.id) setReceiverSessionId(working.id);
        }
      } catch {
        // ignore non-critical helper load
      }
    };
    loadHelpers();
  }, [fetchApi]);

  const moveLeadToStatus = async (
    leadId: string,
    fromStatus: string,
    targetStatus: string,
  ) => {
    if (!targetStatus || fromStatus === targetStatus) return;

    const previousColumns = columns;
    let movedLead: PipelineLeadItem | null = null;

    const updatedColumns = columns
      .map((col) => {
        if (col.status.key !== fromStatus) return col;
        const found = col.leads.find((l) => l.id === leadId);
        if (found) {
          movedLead = { ...found, status: targetStatus };
        }
        const remaining = col.leads.filter((l) => l.id !== leadId);
        return {
          ...col,
          leads: remaining,
          count: remaining.length,
          totalValue: remaining.reduce(
            (sum, l) => sum + (l.erpSummary?.totalOpenValue || 0),
            0,
          ),
        };
      })
      .map((col) => {
        if (col.status.key !== targetStatus || !movedLead) return col;
        const nextLeads = [movedLead, ...col.leads];
        return {
          ...col,
          leads: nextLeads,
          count: nextLeads.length,
          totalValue: nextLeads.reduce(
            (sum, l) => sum + (l.erpSummary?.totalOpenValue || 0),
            0,
          ),
        };
      });

    setColumns(updatedColumns);

    try {
      const res = await fetchApi(`/crm/leads/${leadId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: targetStatus }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.message || "Gagal memperbarui stage lead");
      }
      toast.success("Status prospek berhasil diperbarui!");
    } catch (err: any) {
      setColumns(previousColumns);
      toast.error(err.message || "Gagal memperbarui status");
    }
  };

  const handleDragStart = (
    e: React.DragEvent,
    leadId: string,
    fromStatus: string,
  ) => {
    setDraggedLead({ leadId, fromStatus });
    e.dataTransfer.setData("text/plain", leadId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, statusKey: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverStatus !== statusKey) {
      setDragOverStatus(statusKey);
    }
  };

  const handleDrop = async (e: React.DragEvent, targetStatus: string) => {
    e.preventDefault();
    setDragOverStatus(null);
    const info = draggedLead;
    setDraggedLead(null);
    if (!info) return;
    await moveLeadToStatus(info.leadId, info.fromStatus, targetStatus);
  };

  const handleSyncLead = async (leadId: string) => {
    try {
      setSyncingLeadId(leadId);
      const res = await fetchApi(`/crm/leads/${leadId}/sync-pipeline`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menyinkronkan lead");
      }
      toast.success(json?.message || "Sinkronisasi selesai");
      await fetchBoard(true);
    } catch (err: any) {
      toast.error(err.message || "Gagal menyinkronkan lead dengan ERP");
    } finally {
      setSyncingLeadId(null);
    }
  };

  const handleAutoLinkClients = async () => {
    try {
      setIsAutoLinking(true);
      const res = await fetchApi("/crm/leads/auto-link-clients", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menjalankan auto-link client ERP");
      }
      toast.success(json?.message || "Auto-link selesai");
      await fetchBoard(true);
    } catch (err: any) {
      toast.error(err.message || "Gagal menjalankan auto-link client ERP");
    } finally {
      setIsAutoLinking(false);
    }
  };

  const handleAutoStageKeywords = async () => {
    try {
      setIsAutoStaging(true);
      const res = await fetchApi("/crm/leads/auto-stage-keywords", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.message || "Gagal menjalankan auto-stage keyword");
      }
      toast.success(json?.message || "Auto-stage keyword selesai");
      await fetchBoard(true);
    } catch (err: any) {
      toast.error(err.message || "Gagal menjalankan auto-stage keyword");
    } finally {
      setIsAutoStaging(false);
    }
  };

  const tabCounts = summary.counts || {
    all: summary.totalLeads,
    me: 0,
    unassigned: 0,
  };

  return (
    <div className="flex flex-col h-[calc(100vh-5.5rem)] space-y-5">
      {/* ── Top Bar: Matching WhatsApp CRM Inbox & Leads ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-stone-200 pb-5 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl border border-emerald-500/20">
            <Kanban className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-stone-900">
              WhatsApp CRM — Sales Pipeline
            </h1>
            <p className="text-xs text-stone-500 mt-0.5">
              Pantau pergerakan prospek WhatsApp sesuai tahapan status di Pengaturan CRM dan transaksi ERP Goenakan.
            </p>

            {/* Compact Summary Indicator Strip */}
            <div className="flex items-center gap-3 mt-2 flex-wrap text-[11px] text-stone-500 font-mono">
              <div className="inline-flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-stone-400">Nilai Pipeline:</span>
                <span className="font-semibold text-stone-800 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200">
                  {formatRupiah(summary.totalPipelineValue)}
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5">
                <span className="text-stone-400">Total Di Board:</span>
                <span className="font-semibold text-stone-700 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200">
                  {summary.totalLeads} leads
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Link href="/super-admin/whatsapp-crm">
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs text-stone-600 hover:text-stone-900 gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-stone-500" />
              <span>Inbox & Leads</span>
            </Button>
          </Link>

          {isSuperAdmin && (
            <>
              <Link href="/super-admin/whatsapp-crm/custom-codes">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs text-stone-600 hover:text-stone-900 gap-1.5"
                >
                  <Settings2 className="w-3.5 h-3.5 text-stone-500" />
                  <span>Master Kode</span>
                </Button>
              </Link>

              <Link href="/super-admin/whatsapp-crm/settings?tab=statuses">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs text-stone-600 hover:text-stone-900 gap-1.5"
                >
                  <Sliders className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Pengaturan CRM</span>
                </Button>
              </Link>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAutoStageKeywords}
                disabled={isAutoStaging || isLoading}
                className="h-8 px-2.5 text-xs gap-1.5 text-amber-700 border-amber-200 hover:bg-amber-50"
                title="Pindai pesan prospek untuk menggeser stage maju berdasarkan keyword per status"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isAutoStaging ? "animate-spin" : ""}`} />
                <span>{isAutoStaging ? "Memindai..." : "Auto-Stage Keyword"}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAutoLinkClients}
                disabled={isAutoLinking || isLoading}
                className="h-8 px-2.5 text-xs gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                title="Cocokkan & tautkan otomatis semua lead dengan data Client ERP berdasarkan nomor HP"
              >
                <Link2 className={`w-3.5 h-3.5 ${isAutoLinking ? "animate-spin" : ""}`} />
                <span>{isAutoLinking ? "Menautkan..." : "Auto-Link ERP"}</span>
              </Button>
            </>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fetchBoard()}
            disabled={isLoading}
            className="h-8 px-2.5 text-xs text-stone-600 hover:text-stone-900 gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* ── Filter Controls & Search: Matching WhatsApp CRM Inbox & Leads ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 flex-wrap">
          <Tabs
            value={activeTab}
            onValueChange={(val: any) => setActiveTab(val)}
            className="w-full sm:w-auto"
          >
            <TabsList className="h-9 bg-stone-100 p-1 border border-stone-200">
              <TabsTrigger value="all" className="text-xs px-2.5 gap-1.5 font-medium">
                <span>Semua Leads</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-stone-200 text-stone-700">
                  {tabCounts.all}
                </span>
              </TabsTrigger>
              <TabsTrigger value="me" className="text-xs px-2.5 gap-1.5 font-medium">
                <span>Chat Saya</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                  {tabCounts.me}
                </span>
              </TabsTrigger>
              <TabsTrigger value="unassigned" className="text-xs px-2.5 text-rose-700 font-medium gap-1.5">
                <span>Antrean Belum Diklaim</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                  {tabCounts.unassigned}
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <div className="w-full sm:w-44">
              <Select value={trafficSource} onValueChange={setTrafficSource}>
                <SelectTrigger className="h-9 text-xs bg-white border-stone-200">
                  <SelectValue placeholder="Sumber Trafik..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs font-medium">
                    Semua Saluran Trafik
                  </SelectItem>
                  <SelectItem value="website" className="text-xs font-medium py-1.5">
                    <div className="flex items-center gap-1.5 text-sky-700">
                      <Globe className="w-3.5 h-3.5" />
                      <span>Klik Iklan/Web (GK)</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="master_code" className="text-xs font-medium py-1.5">
                    <div className="flex items-center gap-1.5 text-amber-700">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Master Kode CRM (REF)</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="direct" className="text-xs font-medium py-1.5">
                    <div className="flex items-center gap-1.5 text-stone-700">
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Chat Langsung (Direct)</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {isSuperAdmin && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setQuickAddStatusOpen(true)}
                className="h-9 px-2.5 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50 gap-1.5 shrink-0 font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Tambah Stage</span>
              </Button>
            )}
          </div>
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, nomor WA, atau perusahaan..."
            className="h-9 pl-8 text-xs bg-white"
          />
        </div>
      </div>

      {/* ── Active Traffic Source Filter Chip ── */}
      {trafficSource !== "ALL" && (
        <div className="flex items-center justify-between gap-2 p-2 px-3 bg-sky-50 border border-sky-200/90 rounded-lg text-xs text-sky-900 shadow-2xs shrink-0">
          <div className="flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-sky-600" />
            <span>
              Memfilter Saluran Trafik:{" "}
              <strong>
                {trafficSource === "website"
                  ? "Klik Iklan & Web (GK-XXXXX)"
                  : trafficSource === "master_code"
                  ? "Master Kode CRM (REF:XXX)"
                  : "Chat Masuk Langsung (Direct)"}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTrafficSource("ALL")}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 font-semibold text-[11px] transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>Reset Saluran</span>
          </button>
        </div>
      )}

      {/* ── Kanban Columns ── */}
      <div className="flex-1 min-h-0 overflow-x-auto pb-2 flex gap-4 items-stretch">
        {isLoading && columns.length === 0 ? (
          <div className="flex flex-col items-center justify-center w-full h-64 text-stone-400 bg-white rounded-xl border border-stone-200 gap-2">
            <RefreshCw className="w-6 h-6 animate-spin text-emerald-600" />
            <span className="text-xs">Memuat papan Sales Pipeline...</span>
          </div>
        ) : columns.length === 0 ? (
          <div className="flex items-center justify-center w-full h-64 text-stone-400 text-xs border border-stone-200 rounded-xl bg-white">
            Belum ada stage pipeline yang dikonfigurasi di Pengaturan CRM.
          </div>
        ) : (
          columns.map((col) => {
            const st = col.status;
            const isTarget = dragOverStatus === st.key;

            return (
              <div
                key={st.id}
                onDragOver={(e) => handleDragOver(e, st.key)}
                onDragLeave={() => {
                  if (dragOverStatus === st.key) setDragOverStatus(null);
                }}
                onDrop={(e) => handleDrop(e, st.key)}
                className={`w-80 shrink-0 flex flex-col rounded-xl border transition-all ${
                  isTarget
                    ? "border-2 border-dashed shadow-md bg-stone-100/90"
                    : "border-stone-200 bg-stone-50/70"
                }`}
                style={isTarget ? { borderColor: st.color } : undefined}
              >
                {/* Column Header */}
                <div className="p-3.5 border-b border-stone-200 bg-white rounded-t-xl space-y-1 shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: st.color }}
                      />
                      <h3 className="font-bold text-xs text-stone-900 truncate">
                        {st.label}
                      </h3>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 text-stone-700 border border-stone-200 shrink-0">
                      {col.count}
                    </span>
                  </div>

                  {col.totalValue > 0 && (
                    <p className="text-[11px] font-semibold text-emerald-700 pl-4 font-mono">
                      {formatRupiah(col.totalValue)}
                    </p>
                  )}
                </div>

                {/* Cards Container */}
                <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2.5">
                  {col.leads.length === 0 ? (
                    <div className="text-center py-10 text-stone-400 text-[11px] border border-dashed border-stone-200 rounded-xl bg-white/60">
                      Belum ada prospek di tahap ini
                    </div>
                  ) : (
                    col.leads.map((lead) => (
                      <PipelineLeadCard
                        key={lead.id}
                        lead={lead}
                        statuses={statuses}
                        isSyncing={syncingLeadId === lead.id}
                        onDragStart={handleDragStart}
                        onOpenChat={(l) => setActiveChatLead(l)}
                        onLinkCustomer={(l) => setLinkingLead(l)}
                        onSyncLead={handleSyncLead}
                        onMoveStage={(id, target) =>
                          moveLeadToStatus(id, lead.status, target)
                        }
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Chat Drawer */}
      <CrmChatDrawer
        lead={activeChatLead}
        open={!!activeChatLead}
        sessionId={receiverSessionId}
        onClose={() => setActiveChatLead(null)}
        onLeadUpdated={() => fetchBoard(true)}
        csUsers={csUsers}
        statuses={statuses}
        onStatusCreated={() => fetchBoard(true)}
      />

      {/* Quick Add Stage Dialog */}
      <QuickAddStatusDialog
        open={quickAddStatusOpen}
        onOpenChange={setQuickAddStatusOpen}
        onStatusCreated={() => fetchBoard(true)}
      />

      {/* Link Client / Customer Dialog */}
      <LinkCustomerDialog
        open={!!linkingLead}
        onOpenChange={(open) => !open && setLinkingLead(null)}
        leadId={linkingLead?.id || null}
        leadPhone={linkingLead?.phoneNumber || ""}
        onSuccess={() => fetchBoard(true)}
      />
    </div>
  );
}
