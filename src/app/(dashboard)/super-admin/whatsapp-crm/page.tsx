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
import { useApi } from "@/hooks/useApi";
import {
  DownloadCloud,
  Filter,
  Globe,
  Inbox,
  Kanban,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Sliders,
  Sparkles,
  Tag,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CrmChatDrawer } from "./components/CrmChatDrawer";
import { EditLeadNameDialog } from "./components/EditLeadNameDialog";
import { CrmLeadItem, LeadCardItem } from "./components/LeadCardItem";
import { LinkCustomerDialog } from "./components/LinkCustomerDialog";
import { QuickAddStatusDialog } from "./components/QuickAddStatusDialog";
import { CrmStatusConfigItem, DEFAULT_STATUS_FALLBACKS } from "./types/crmStatus.type";

export default function WhatsAppCrmInboxPage() {
  const { data: session } = useSession();
  const userRole = session?.user?.role || "";
  const isSuperAdmin = userRole === "SUPER_ADMIN";
  const canViewMarketingDashboard =
    isSuperAdmin || userRole === "OWNER" || userRole === "MARKETING";

  const { fetchApi } = useApi();
  const router = useRouter();
  const searchParams = useSearchParams();
  const sourceCodeParam = searchParams.get("sourceCode") || "";

  const [activeTab, setActiveTab] = useState<"all" | "me" | "unassigned">("all");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [trafficSource, setTrafficSource] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [leads, setLeads] = useState<CrmLeadItem[]>([]);
  const [statuses, setStatuses] = useState<CrmStatusConfigItem[]>([]);
  const [csUsers, setCsUsers] = useState<Array<{ id: string; name?: string | null; email?: string | null }>>([]);
  const [receiverSessionId, setReceiverSessionId] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [quickAddStatusOpen, setQuickAddStatusOpen] = useState(false);
  const [tabCounts, setTabCounts] = useState<{ all: number; me: number; unassigned: number }>({
    all: 0,
    me: 0,
    unassigned: 0,
  });

  // Live Stream & Last Fetch Time states
  const [isAutoStreamActive, setIsAutoStreamActive] = useState<boolean>(true);
  const [lastFetchTime, setLastFetchTime] = useState<Date | null>(null);
  const [lastFetchText, setLastFetchText] = useState<string>("Memuat...");
  const [isAutoClassifying, setIsAutoClassifying] = useState<boolean>(false);
  const [isAutoStaging, setIsAutoStaging] = useState<boolean>(false);
  const [isScanningHistory, setIsScanningHistory] = useState<boolean>(false);

  // Modal & Drawer states
  const [editingLead, setEditingLead] = useState<CrmLeadItem | null>(null);
  const [linkingLead, setLinkingLead] = useState<CrmLeadItem | null>(null);
  const [activeChatLead, setActiveChatLead] = useState<CrmLeadItem | null>(null);

  // Load dynamic lead statuses
  const fetchStatuses = useCallback(async () => {
    try {
      const res = await fetchApi("/crm/statuses");
      if (res.ok) {
        const json = await res.json();
        setStatuses(Array.isArray(json.data) ? json.data : []);
      }
    } catch {
      // ignore
    }
  }, [fetchApi]);

  useEffect(() => {
    fetchStatuses();
  }, [fetchStatuses]);

  // Load active receiver session ID once
  useEffect(() => {
    const loadSession = async () => {
      try {
        const sRes = await fetchApi("/crm/settings");
        if (sRes.ok) {
          const sJson = await sRes.json();
          if (sJson.data?.leadReceiverSessionId) {
            setReceiverSessionId(sJson.data.leadReceiverSessionId);
            return;
          }
        }
        // Fallback: fetch from /api/wa/sessions
        const sessRes = await fetch("/api/wa/sessions");
        if (sessRes.ok) {
          const sessJson = await sessRes.json();
          const items = Array.isArray(sessJson) ? sessJson : sessJson?.data || [];
          const working = items.find((s: any) => s.status === "WORKING") || items[0];
          if (working?.id) {
            setReceiverSessionId(working.id);
          }
        }
      } catch {
        // ignore
      }
    };
    loadSession();
  }, [fetchApi]);

  // Load CS Users list once
  const fetchCsUsers = useCallback(async () => {
    try {
      const res = await fetchApi("/crm/leads/cs-users");
      if (res.ok) {
        const json = await res.json();
        setCsUsers(Array.isArray(json.data) ? json.data : []);
      }
    } catch {
      // ignore
    }
  }, [fetchApi]);

  // Fetch leads list (without activeChatLead in dependencies!)
  const fetchLeads = useCallback(
    async (silent = false) => {
      try {
        if (!silent) setIsLoading(true);
        const params = new URLSearchParams();
        if (activeTab !== "all") {
          params.append("assignedTo", activeTab);
        }
        if (statusFilter !== "ALL") {
          params.append("status", statusFilter);
        }
        if (trafficSource !== "ALL") {
          params.append("trafficSource", trafficSource);
        }
        if (search.trim()) {
          params.append("search", search.trim());
        }
        if (sourceCodeParam.trim()) {
          params.append("sourceCode", sourceCodeParam.trim());
        }

        const res = await fetchApi(`/crm/leads?${params.toString()}`);
        if (!res.ok) {
          throw new Error("Gagal mengambil data leads");
        }
        const json = await res.json();
        const items = Array.isArray(json.items) ? json.items : [];
        setLeads(items);
        setLastFetchTime(new Date());
        if (json.counts) {
          setTabCounts({
            all: json.counts.all ?? 0,
            me: json.counts.me ?? 0,
            unassigned: json.counts.unassigned ?? 0,
          });
        }
      } catch (err: any) {
        toast.error(err.message || "Gagal memuat data leads");
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [activeTab, statusFilter, trafficSource, search, sourceCodeParam, fetchApi]
  );

  useEffect(() => {
    fetchCsUsers();
  }, [fetchCsUsers]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  // ── Auto Live-Stream: polling setiap 10 detik jika tab aktif ──
  useEffect(() => {
    if (!isAutoStreamActive) return;

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchLeads(true);
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [isAutoStreamActive, fetchLeads]);

  // ── Ticker untuk menghitung selisih waktu tarikan terakhir secara dinamis ──
  useEffect(() => {
    const updateRelativeFetchTime = () => {
      if (!lastFetchTime) {
        setLastFetchText("Menghubungkan...");
        return;
      }
      const now = new Date();
      const diffSec = Math.floor((now.getTime() - lastFetchTime.getTime()) / 1000);
      const timeStr = lastFetchTime.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      if (diffSec < 5) {
        setLastFetchText(`${timeStr} (Baru saja)`);
      } else if (diffSec < 60) {
        setLastFetchText(`${timeStr} (${diffSec} dtk lalu)`);
      } else {
        const diffMin = Math.floor(diffSec / 60);
        setLastFetchText(`${timeStr} (${diffMin} mnt lalu)`);
      }
    };

    updateRelativeFetchTime();
    const ticker = setInterval(updateRelativeFetchTime, 1000);
    return () => clearInterval(ticker);
  }, [lastFetchTime]);

  const handleAutoClassify = async () => {
    try {
      setIsAutoClassifying(true);
      const res = await fetchApi("/crm/leads/auto-classify", {
        method: "POST",
      });
      if (!res.ok) throw new Error("Gagal mengklasifikasikan pesan leads");
      const json = await res.json();
      toast.success(json.message || "Auto-klasifikasi selesai!");
      setLastFetchTime(new Date());
      fetchLeads(true);
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan saat klasifikasi");
    } finally {
      setIsAutoClassifying(false);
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
      toast.success(json.message || "Auto-stage keyword selesai!");
      setLastFetchTime(new Date());
      fetchLeads(true);
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan saat auto-stage keyword");
    } finally {
      setIsAutoStaging(false);
    }
  };

  const handleScanHistory = async () => {
    try {
      setIsScanningHistory(true);
      const res = await fetchApi("/crm/leads/scan-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: receiverSessionId, limit: 50 }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.message || "Gagal memindai riwayat chat");
      }
      const json = await res.json();
      toast.success(json.message || "Pemindaian riwayat chat selesai!");
      setLastFetchTime(new Date());
      fetchLeads(true);
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan saat memindai riwayat chat");
    } finally {
      setIsScanningHistory(false);
    }
  };

  // In-place local state updater: updates a specific lead without full page refresh
  const handleUpdateLeadLocal = useCallback(
    (updated: Partial<CrmLeadItem> & { id: string }) => {
      setLeads((prev) =>
        prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
      );
      setActiveChatLead((prev) =>
        prev && prev.id === updated.id ? { ...prev, ...updated } : prev
      );
    },
    []
  );

  const handleUnlinkCustomer = async (leadId: string) => {
    if (!confirm("Lepaskan tautan pelanggan dari lead ini?")) return;

    try {
      const res = await fetchApi(`/crm/leads/${leadId}/unlink-customer`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Gagal melepas tautan");
      toast.success("Tautan customer berhasil dilepas");
      handleUpdateLeadLocal({ id: leadId, customerProfileId: null, customerProfile: null });
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan");
    }
  };

  const handleClaimLead = async (leadId: string) => {
    try {
      const res = await fetchApi(`/crm/leads/${leadId}/claim`, { method: "POST" });
      if (!res.ok) throw new Error("Gagal mengklaim lead");
      const json = await res.json();
      toast.success("Lead berhasil diklaim ke akun Anda!");
      if (json.data) {
        handleUpdateLeadLocal(json.data);
      } else {
        fetchLeads(true);
      }
    } catch (err: any) {
      toast.error(err.message || "Gagal mengklaim lead");
    }
  };

  const handleUpdateStatus = async (leadId: string, status: string) => {
    // Optimistic update for 0ms visual feedback
    handleUpdateLeadLocal({ id: leadId, status: status as any });
    try {
      const res = await fetchApi(`/crm/leads/${leadId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status");
      toast.success("Status lead berhasil diubah!");
    } catch (err: any) {
      toast.error(err.message || "Gagal memperbarui status");
      fetchLeads(true);
    }
  };

  const handleStatusCreated = (newStatus: CrmStatusConfigItem, targetLeadId?: string | null) => {
    setStatuses((prev) => {
      if (prev.some((s) => s.id === newStatus.id || s.key === newStatus.key)) return prev;
      return [...prev, newStatus];
    });
    if (targetLeadId) {
      handleUpdateStatus(targetLeadId, newStatus.key);
    }
  };

  const handleAssignLead = async (leadId: string, assignedToUserId: string | null) => {
    const targetUser = csUsers.find((u) => u.id === assignedToUserId);
    // Optimistic local update
    handleUpdateLeadLocal({
      id: leadId,
      assignedToUserId,
      assignedToUser: targetUser || null,
      assignmentMethod: assignedToUserId ? "MANUAL" : "CLAIM",
    });

    try {
      const res = await fetchApi(`/crm/leads/${leadId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignedToUserId }),
      });
      if (!res.ok) throw new Error("Gagal mengubah penugasan lead");
      toast.success(
        assignedToUserId
          ? `Lead berhasil ditugaskan ke ${targetUser?.name || "CS"}!`
          : "Penugasan lead dilepas (kembali ke antrean)!"
      );
    } catch (err: any) {
      toast.error(err.message || "Gagal mengubah penugasan");
      fetchLeads(true);
    }
  };

  const handleSyncWa = async () => {
    try {
      setIsSyncing(true);
      // Mode 1: Backend direct sync via configured WA receiver session
      const res = await fetchApi("/crm/leads/sync-from-wa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 50 }),
      });

      if (res.ok) {
        const json = await res.json();
        toast.success(json.message || "Sinkronisasi leads berhasil!");
        setLastFetchTime(new Date());
        fetchLeads(true);
        return;
      }

      const errorJson = await res.json().catch(() => null);

      // Mode 2: Client proxy fallback (if direct backend outbound is not configured yet)
      const chatsUrl = receiverSessionId
        ? `/api/wa/chats?sessionId=${encodeURIComponent(receiverSessionId)}&limit=50`
        : `/api/wa/chats?limit=50`;

      const chatsRes = await fetch(chatsUrl);
      if (!chatsRes.ok) {
        const chatsErr = await chatsRes.json().catch(() => null);
        throw new Error(chatsErr?.message || errorJson?.message || "Gagal mengambil percakapan dari WhatsApp");
      }
      const chatsJson = await chatsRes.json();
      const chats = Array.isArray(chatsJson) ? chatsJson : chatsJson.data || [];

      const batchRes = await fetchApi("/crm/leads/batch-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chats }),
      });

      if (batchRes.ok) {
        const batchJson = await batchRes.json();
        toast.success(batchJson.message || "Leads berhasil disinkronkan!");
        setLastFetchTime(new Date());
        fetchLeads(true);
      } else {
        const batchErr = await batchRes.json().catch(() => null);
        throw new Error(batchErr?.message || "Gagal memproses data leads ke database");
      }
    } catch (err: any) {
      toast.error(err.message || "Gagal sinkronisasi data dari WhatsApp");
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* ── Top Bar: Title & Primary Actions ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-stone-200 pb-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 text-emerald-600 rounded-xl border border-emerald-500/20">
            <Inbox className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-stone-900">
                WhatsApp CRM — Inbox & Leads
              </h1>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Kelola prospek masuk, identifikasi nama kontak cerdas (Combine Contact Name), dan sinkronkan data customer ERP.
            </p>

            {/* Live Stream & Last Fetch Time Status Indicator */}
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  const nextState = !isAutoStreamActive;
                  setIsAutoStreamActive(nextState);
                  toast.info(nextState ? "Live Stream otomatis diaktifkan" : "Live Stream dijeda");
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                  isAutoStreamActive
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                    : "bg-stone-100 border-stone-200 text-stone-500 hover:bg-stone-200"
                }`}
                title={isAutoStreamActive ? "Klik untuk jeda auto-stream" : "Klik untuk aktifkan auto-stream"}
              >
                <span className="relative flex h-2 w-2">
                  {isAutoStreamActive && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                      isAutoStreamActive ? "bg-emerald-500" : "bg-stone-400"
                    }`}
                  />
                </span>
                <span>{isAutoStreamActive ? "Live Stream Aktif" : "Live Stream Dijeda"}</span>
              </button>

              <div className="inline-flex items-center gap-1.5 text-[11px] text-stone-500 font-mono">
                <span className="text-stone-400">Tarikan Terakhir:</span>
                <span className="font-semibold text-stone-700 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200">
                  {lastFetchText}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Link href="/super-admin/whatsapp-crm/pipeline">
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs text-stone-600 hover:text-stone-900 gap-1.5"
            >
              <Kanban className="w-3.5 h-3.5 text-stone-500" />
              <span>Sales Pipeline</span>
            </Button>
          </Link>

          {canViewMarketingDashboard && (
            <Link href="/super-admin/marketing-dashboard">
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50 gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Marketing Dashboard</span>
              </Button>
            </Link>
          )}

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

              <Link href="/super-admin/whatsapp-crm/settings">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs text-stone-600 hover:text-stone-900 gap-1.5"
                >
                  <Sliders className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Pengaturan CRM</span>
                </Button>
              </Link>

              <Link href="/super-admin/wa-portal/live-chat">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50 gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                  <span>WA Portal</span>
                </Button>
              </Link>

              <Button
                variant="outline"
                size="sm"
                onClick={handleScanHistory}
                disabled={isScanningHistory || isLoading}
                className="h-8 px-2.5 text-xs text-blue-700 border-blue-200 hover:bg-blue-50 gap-1.5"
                title="Pindai riwayat chat terdahulu untuk menemukan kode GK- / jejak web yang belum tertaut"
              >
                <Globe className={`w-3.5 h-3.5 ${isScanningHistory ? "animate-spin text-blue-600" : "text-blue-500"}`} />
                <span>{isScanningHistory ? "Memindai..." : "Pindai Jejak Web"}</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={handleAutoClassify}
                disabled={isAutoClassifying || isLoading}
                className="h-8 px-2.5 text-xs text-purple-700 border-purple-200 hover:bg-purple-50 gap-1.5"
                title="Klasifikasikan otomatis seluruh pesan leads berdasarkan produk & kebutuhan"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isAutoClassifying ? "animate-spin text-purple-600" : "text-purple-500"}`} />
                <span>{isAutoClassifying ? "Mengklasifikasi..." : "Auto-Klasifikasi"}</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={handleAutoStageKeywords}
                disabled={isAutoStaging || isLoading}
                className="h-8 px-2.5 text-xs text-amber-700 border-amber-200 hover:bg-amber-50 gap-1.5"
                title="Pindai pesan prospek dan geser stage otomatis berdasarkan keyword per status"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isAutoStaging ? "animate-spin text-amber-600" : "text-amber-500"}`} />
                <span>{isAutoStaging ? "Auto-Staging..." : "Auto-Stage Keyword"}</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={handleSyncWa}
                disabled={isSyncing}
                className="h-8 px-2.5 text-xs gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                title="Tarik chat terbaru dari sesi WhatsApp aktif"
              >
                <DownloadCloud className={`w-3.5 h-3.5 ${isSyncing ? "animate-bounce" : ""}`} />
                <span>{isSyncing ? "Menyinkronkan..." : "Tarik Pesan WA"}</span>
              </Button>
            </>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fetchLeads()}
            disabled={isLoading}
            className="h-8 px-2.5 text-xs text-stone-600 hover:text-stone-900 gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* ── Filter Controls & Search ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
          {/* Tabs: Filter Penugasan */}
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

          {/* Filter Status Prospek & Kelola Shortcut */}
          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <div className="w-full sm:w-48">
              <Select value={statusFilter} onValueChange={(val) => setStatusFilter(val)}>
                <SelectTrigger className="h-9 text-xs bg-white border-stone-200">
                  <SelectValue placeholder="Filter Status..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs font-medium">
                    Semua Status Prospek
                  </SelectItem>
                  {statuses.length > 0
                    ? statuses.map((st) => (
                        <SelectItem key={st.id} value={st.key} className="text-xs font-medium py-1.5">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full shrink-0 shadow-2xs"
                              style={{ backgroundColor: st.color }}
                            />
                            <span>{st.label}</span>
                          </div>
                        </SelectItem>
                      ))
                    : Object.entries(DEFAULT_STATUS_FALLBACKS).map(([k, v]) => (
                        <SelectItem key={k} value={k} className="text-xs font-medium py-1.5">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: v.color }}
                            />
                            <span>{v.label}</span>
                          </div>
                        </SelectItem>
                      ))}

                  {/* Tambah Status Baru di dalam Dropdown */}
                  {isSuperAdmin && (
                    <div className="pt-1 border-t border-stone-100 p-1">
                      <button
                        type="button"
                        onClick={() => setQuickAddStatusOpen(true)}
                        className="w-full flex items-center gap-1.5 px-2 py-1 text-xs text-emerald-700 hover:bg-emerald-50 rounded font-semibold cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5 text-emerald-600" />
                        <span>+ Tambah Status Baru</span>
                      </button>
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>

            {isSuperAdmin && (
              <Link href="/super-admin/whatsapp-crm/settings?tab=statuses">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 px-2.5 text-xs text-stone-600 hover:text-stone-900 border-stone-200 hover:bg-stone-50 gap-1.5 shrink-0"
                  title="Kelola & Atur Tahapan Status Prospek"
                >
                  <Kanban className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="hidden md:inline">Kelola Status</span>
                </Button>
              </Link>
            )}

            {/* Filter Sumber Trafik / Atribusi Web */}
            <div className="w-full sm:w-44">
              <Select value={trafficSource} onValueChange={(val) => setTrafficSource(val)}>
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
          </div>
        </div>

        {/* Search Input */}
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

      {/* ── Active Master Code Filter Chip (Point 3) ── */}
      {sourceCodeParam && (
        <div className="flex items-center justify-between gap-2 p-2.5 px-3.5 bg-amber-50 border border-amber-200/90 rounded-lg text-xs text-amber-900 shadow-2xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Memfilter Leads Kampanye:</span>
            </span>
            <span className="font-mono font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-300">
              {sourceCodeParam}
            </span>
            <span className="text-amber-700 text-[11px]">
              (Menampilkan hanya prospek yang datang melalui kode ini)
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(searchParams.toString());
              next.delete("sourceCode");
              const qs = next.toString();
              router.push(qs ? `/super-admin/whatsapp-crm?${qs}` : "/super-admin/whatsapp-crm");
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-100/80 hover:bg-amber-200 text-amber-900 font-semibold text-[11px] transition-colors shrink-0"
            title="Hapus filter master kode"
          >
            <X className="w-3 h-3" />
            <span>Hapus Filter</span>
          </button>
        </div>
      )}

      {/* ── Active Traffic Source Filter Chip ── */}
      {trafficSource !== "ALL" && (
        <div className="flex items-center justify-between gap-2 p-2 px-3 bg-sky-50 border border-sky-200/90 rounded-lg text-xs text-sky-900 shadow-2xs">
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
            title="Reset filter saluran trafik"
          >
            <X className="w-3 h-3" />
            <span>Reset Saluran</span>
          </button>
        </div>
      )}

      {/* ── Leads List Feed ── */}
      <div className="space-y-2.5">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center p-12 text-stone-400 bg-white rounded-xl border border-stone-200">
            <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mb-2" />
            <p className="text-xs">Memuat antrean WhatsApp CRM...</p>
          </div>
        ) : leads.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-14 text-stone-400 bg-white rounded-xl border border-stone-200 gap-1.5">
            <Users className="w-8 h-8 text-stone-300" />
            <p className="text-xs font-semibold text-stone-700">Tidak ada lead di filter ini</p>
            <p className="text-[11px] text-stone-400">
              {sourceCodeParam
                ? `Belum ada prospek yang masuk menggunakan kode pelacakan ${sourceCodeParam}.`
                : activeTab === "unassigned"
                ? "Semua pesan prospek sudah dipegang oleh CS yang bertugas."
                : "Belum ada kontak prospek yang masuk atau cocok dengan filter dan kata kunci pencarian."}
            </p>
          </div>
        ) : (
          leads.map((lead) => (
            <LeadCardItem
              key={lead.id}
              lead={lead}
              statuses={statuses}
              csUsers={csUsers}
              onEditName={(l) => setEditingLead(l)}
              onLinkCustomer={(l) => setLinkingLead(l)}
              onUnlinkCustomer={handleUnlinkCustomer}
              onOpenChat={(l) => setActiveChatLead(l)}
              onClaimLead={handleClaimLead}
              onAssignLead={handleAssignLead}
              onUpdateStatus={handleUpdateStatus}
              onStatusCreated={handleStatusCreated}
            />
          ))
        )}
      </div>

      {/* In-App Chat Drawer */}
      <CrmChatDrawer
        lead={activeChatLead}
        open={!!activeChatLead}
        sessionId={receiverSessionId}
        onClose={() => setActiveChatLead(null)}
        onLeadUpdated={handleUpdateLeadLocal}
        csUsers={csUsers}
        statuses={statuses}
        onStatusCreated={handleStatusCreated}
      />

      {/* Quick Add Status Dialog from Filter Bar */}
      <QuickAddStatusDialog
        open={quickAddStatusOpen}
        onOpenChange={setQuickAddStatusOpen}
        onStatusCreated={handleStatusCreated}
      />

      {/* Dialog: Edit Name */}
      <EditLeadNameDialog
        open={!!editingLead}
        onOpenChange={(open) => !open && setEditingLead(null)}
        leadId={editingLead?.id || null}
        currentName={editingLead?.displayName || ""}
        onSuccess={() => fetchLeads(true)}
      />

      {/* Dialog: Link to Customer ERP */}
      <LinkCustomerDialog
        open={!!linkingLead}
        onOpenChange={(open) => !open && setLinkingLead(null)}
        leadId={linkingLead?.id || null}
        leadPhone={linkingLead?.phoneNumber || ""}
        onSuccess={() => fetchLeads(true)}
      />
    </div>
  );
}
