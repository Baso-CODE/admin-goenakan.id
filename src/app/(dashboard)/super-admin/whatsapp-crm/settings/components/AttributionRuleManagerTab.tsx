"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useApi } from "@/hooks/useApi";
import {
  Edit2,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CANONICAL_ATTRIBUTION_TARGETS,
  CrmAttributionMatchType,
  CrmAttributionRuleItem,
} from "../../types/crmAttribution.type";

const MATCH_TYPE_OPTIONS: Array<{
  value: CrmAttributionMatchType;
  label: string;
  helper: string;
}> = [
  {
    value: "PARAM_EXISTS",
    label: "Parameter URL Ada (PARAM_EXISTS)",
    helper: "Cocok jika parameter klik ada di URL, misal: fbclid, gclid, ttclid, gbraid",
  },
  {
    value: "PARAM_MATCH",
    label: "Cocokkan Nilai Parameter (PARAM_MATCH)",
    helper: "Cocok jika parameter (misal utm_source / utm_medium / utm_campaign) mengandung kata tertentu (pisah koma untuk OR)",
  },
  {
    value: "REFERRER_HOST",
    label: "Domain Referrer (REFERRER_HOST)",
    helper: "Cocok jika domain asal (document.referrer) mengandung host tertentu, misal: instagram.com, google.",
  },
  {
    value: "CTWA",
    label: "Click-to-WhatsApp Meta (CTWA)",
    helper: "Cocok otomatis jika webhook WhatsApp membawa sinyal Click-to-WhatsApp Meta (ctwaClid / ctwaSourceId)",
  },
];

const PRESET_BADGE_COLORS = [
  { label: "Biru Meta", hex: "#2563eb" },
  { label: "Pink IG", hex: "#db2777" },
  { label: "Amber Google", hex: "#d97706" },
  { label: "Emerald SEO", hex: "#059669" },
  { label: "Violet TikTok", hex: "#7c3aed" },
  { label: "Sky Web", hex: "#0284c7" },
  { label: "Teal Ref", hex: "#0d9488" },
  { label: "Slate Netral", hex: "#475569" },
];

interface RuleFormState {
  id?: string;
  name: string;
  badgeLabel: string;
  badgeColor: string;
  matchType: CrmAttributionMatchType;
  matchParam: string;
  matchValue: string;
  secondaryParam: string;
  secondaryValue: string;
  channelGroup: CrmAttributionRuleItem["channelGroup"];
  activity: CrmAttributionRuleItem["activity"];
  platform: string;
  priority: number;
  isActive: boolean;
}

const DEFAULT_FORM_STATE: RuleFormState = {
  name: "",
  badgeLabel: "",
  badgeColor: "#2563eb",
  matchType: "PARAM_EXISTS",
  matchParam: "fbclid",
  matchValue: "",
  secondaryParam: "",
  secondaryValue: "",
  channelGroup: "SOCIAL_MEDIA",
  activity: "ONLINE",
  platform: "Facebook",
  priority: 100,
  isActive: true,
};

function formatRuleConditionSummary(rule: CrmAttributionRuleItem): string {
  if (rule.matchType === "CTWA") {
    return "Webhook membawa sinyal CTWA (ctwaClid / source_id)";
  }
  if (rule.matchType === "PARAM_EXISTS") {
    const base = `Param "${rule.matchParam || "-"}" ada`;
    if (rule.secondaryParam && rule.secondaryValue) {
      return `${base} & ${rule.secondaryParam} ≈ [${rule.secondaryValue}]`;
    }
    return base;
  }
  if (rule.matchType === "PARAM_MATCH") {
    const base = `${rule.matchParam || "-"} ≈ [${rule.matchValue || "-"}]`;
    if (rule.secondaryParam && rule.secondaryValue) {
      return `${base} & ${rule.secondaryParam} ≈ [${rule.secondaryValue}]`;
    }
    return base;
  }
  if (rule.matchType === "REFERRER_HOST") {
    return `Referrer ≈ [${rule.matchValue || "-"}]`;
  }
  return rule.matchType;
}

export function AttributionRuleManagerTab() {
  const { fetchApi } = useApi();

  const [rules, setRules] = useState<CrmAttributionRuleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReapplying, setIsReapplying] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"create" | "edit">("create");
  const [formData, setFormData] = useState<RuleFormState>(DEFAULT_FORM_STATE);

  const [deleteTarget, setDeleteTarget] = useState<CrmAttributionRuleItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadRules = useCallback(
    async (silent = false) => {
      try {
        if (!silent) setIsLoading(true);
        const res = await fetchApi("/crm/attribution-rules");
        if (res.ok) {
          const json = await res.json();
          setRules(Array.isArray(json.data) ? json.data : []);
        } else {
          toast.error("Gagal memuat daftar aturan sumber & badge");
        }
      } catch {
        toast.error("Terjadi kesalahan saat memuat aturan atribusi");
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [fetchApi],
  );

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const selectedTargetSpec = useMemo(() => {
    return (
      CANONICAL_ATTRIBUTION_TARGETS.find(
        (t) => t.channelGroup === formData.channelGroup,
      ) || CANONICAL_ATTRIBUTION_TARGETS[0]
    );
  }, [formData.channelGroup]);

  const openCreateDialog = () => {
    setDialogMode("create");
    setFormData(DEFAULT_FORM_STATE);
    setDialogOpen(true);
  };

  const openEditDialog = (rule: CrmAttributionRuleItem) => {
    setDialogMode("edit");
    setFormData({
      id: rule.id,
      name: rule.name,
      badgeLabel: rule.badgeLabel,
      badgeColor: rule.badgeColor || "#2563eb",
      matchType: rule.matchType,
      matchParam: rule.matchParam || "",
      matchValue: rule.matchValue || "",
      secondaryParam: rule.secondaryParam || "",
      secondaryValue: rule.secondaryValue || "",
      channelGroup: rule.channelGroup,
      activity: rule.activity,
      platform: rule.platform,
      priority: rule.priority,
      isActive: rule.isActive,
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.badgeLabel.trim()) {
      toast.error("Nama aturan dan label badge wajib diisi");
      return;
    }

    if (formData.matchType === "PARAM_EXISTS" && !formData.matchParam.trim()) {
      toast.error("Nama parameter URL wajib diisi (contoh: fbclid)");
      return;
    }

    if (
      formData.matchType === "PARAM_MATCH" &&
      (!formData.matchParam.trim() || !formData.matchValue.trim())
    ) {
      toast.error("Nama parameter dan nilai pencocokan wajib diisi");
      return;
    }

    if (formData.matchType === "REFERRER_HOST" && !formData.matchValue.trim()) {
      toast.error("Kata kunci host referrer wajib diisi");
      return;
    }

    try {
      setIsSubmitting(true);
      const isCreate = dialogMode === "create";
      const url = isCreate
        ? "/crm/attribution-rules"
        : `/crm/attribution-rules/${formData.id}`;
      const method = isCreate ? "POST" : "PUT";

      const res = await fetchApi(url, {
        method,
        body: JSON.stringify({
          name: formData.name.trim(),
          badgeLabel: formData.badgeLabel.trim(),
          badgeColor: formData.badgeColor,
          matchType: formData.matchType,
          matchParam: formData.matchParam.trim() || null,
          matchValue: formData.matchValue.trim() || null,
          secondaryParam: formData.secondaryParam.trim() || null,
          secondaryValue: formData.secondaryValue.trim() || null,
          activity: formData.activity,
          channelGroup: formData.channelGroup,
          platform: formData.platform,
          priority: Number(formData.priority) || 100,
          isActive: formData.isActive,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success(
          json.message ||
            (isCreate ? "Aturan baru ditambahkan" : "Aturan diperbarui"),
        );
        setDialogOpen(false);
        await loadRules(true);
      } else {
        toast.error(json.message || "Gagal menyimpan aturan");
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan aturan");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (rule: CrmAttributionRuleItem) => {
    try {
      const res = await fetchApi(`/crm/attribution-rules/${rule.id}`, {
        method: "PUT",
        body: JSON.stringify({ isActive: !rule.isActive }),
      });
      if (res.ok) {
        setRules((prev) =>
          prev.map((r) =>
            r.id === rule.id ? { ...r, isActive: !rule.isActive } : r,
          ),
        );
        toast.success(
          `Aturan "${rule.name}" ${!rule.isActive ? "diaktifkan" : "dinonaktifkan"}`,
        );
      } else {
        toast.error("Gagal mengubah status aturan");
      }
    } catch {
      toast.error("Terjadi kesalahan saat mengubah status aturan");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      const res = await fetchApi(`/crm/attribution-rules/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success(json.message || "Aturan berhasil dihapus");
        setDeleteTarget(null);
        await loadRules(true);
      } else {
        toast.error(json.message || "Gagal menghapus aturan");
      }
    } catch {
      toast.error("Terjadi kesalahan saat menghapus aturan");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleReapplyToLeads = async () => {
    try {
      setIsReapplying(true);
      const res = await fetchApi("/crm/attribution-rules/reapply", {
        method: "POST",
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        const updatedLeads = json.data?.updatedLeads ?? 0;
        const updatedCycles = json.data?.updatedCycles ?? 0;
        toast.success(
          `Aturan diterapkan ulang: ${updatedLeads} lead dan ${updatedCycles} cycle diperbarui.`,
        );
      } else {
        toast.error(json.message || "Gagal menerapkan ulang aturan ke leads");
      }
    } catch {
      toast.error("Terjadi kesalahan saat menerapkan ulang aturan");
    } finally {
      setIsReapplying(false);
    }
  };

  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rules;
    return rules.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.badgeLabel.toLowerCase().includes(q) ||
        r.platform.toLowerCase().includes(q) ||
        (r.matchParam || "").toLowerCase().includes(q) ||
        (r.matchValue || "").toLowerCase().includes(q),
    );
  }, [rules, searchQuery]);

  return (
    <div className="space-y-4">
      <Card className="border-stone-200 shadow-sm">
        <CardHeader className="pb-3 border-b border-stone-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-stone-900 flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-600" />
                <span>Master Aturan Sumber & Badging Leads</span>
              </CardTitle>
              <CardDescription className="text-xs text-stone-500 mt-1">
                Atur bagaimana sinyal tracking (seperti{" "}
                <code className="bg-stone-100 px-1 rounded">fbclid</code>,{" "}
                <code className="bg-stone-100 px-1 rounded">gclid</code>,{" "}
                <code className="bg-stone-100 px-1 rounded">utm_source</code>,
                atau <code className="bg-stone-100 px-1 rounded">referrer</code>
                ) diberi <strong>Badge Kustom</strong> di tampilan CRM sambil
                tetap dipetakan ke <strong>Platform Dashboard</strong> yang
                baku. Aturan dievaluasi berurutan dari angka prioritas terkecil.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={handleReapplyToLeads}
                disabled={isReapplying || isLoading}
                className="h-8 text-xs gap-1.5 border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                title="Hitung ulang badge & sumber pada lead auto-attributed yang sudah ada"
              >
                {isReapplying ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5" />
                )}
                <span>Terapkan Ulang ke Leads</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadRules(false)}
                disabled={isLoading}
                className="h-8 text-xs gap-1.5"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`}
                />
                <span>Muat Ulang</span>
              </Button>
              <Button
                size="sm"
                onClick={openCreateDialog}
                className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Aturan</span>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="relative w-full sm:max-w-xs">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
              <Input
                placeholder="Cari aturan, param (fbclid), atau badge..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-xs bg-stone-50 border-stone-200"
              />
            </div>
            <div className="text-[11px] text-stone-500">
              Menampilkan <strong>{filteredRules.length}</strong> dari{" "}
              <strong>{rules.length}</strong> aturan
            </div>
          </div>

          <div className="rounded-lg border border-stone-200 overflow-x-auto">
            <Table>
              <TableHeader className="bg-stone-50/80">
                <TableRow>
                  <TableHead className="w-[72px] text-[11px] font-semibold text-stone-600">
                    Prioritas
                  </TableHead>
                  <TableHead className="w-[68px] text-[11px] font-semibold text-stone-600">
                    Aktif
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold text-stone-600">
                    Nama Aturan
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold text-stone-600">
                    Preview Badge CRM
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold text-stone-600">
                    Kondisi Deteksi
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold text-stone-600">
                    Target Dashboard
                  </TableHead>
                  <TableHead className="w-[100px] text-right text-[11px] font-semibold text-stone-600">
                    Aksi
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-xs text-stone-400">
                      <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                      Memuat aturan badging...
                    </TableCell>
                  </TableRow>
                ) : filteredRules.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-xs text-stone-400">
                      Belum ada aturan sumber & badging yang cocok.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRules.map((rule) => (
                    <TableRow
                      key={rule.id}
                      className={!rule.isActive ? "opacity-55 bg-stone-50/40" : ""}
                    >
                      <TableCell className="font-mono text-xs font-semibold text-stone-700">
                        #{rule.priority}
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={rule.isActive}
                          onCheckedChange={() => handleToggleActive(rule)}
                        />
                      </TableCell>
                      <TableCell className="text-xs font-medium text-stone-900">
                        <div className="flex items-center gap-1.5">
                          <span>{rule.name}</span>
                          {rule.isSystem && (
                            <Badge
                              variant="outline"
                              className="text-[9px] bg-stone-100 text-stone-500 border-stone-200"
                            >
                              Bawaan
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span
                          className="inline-flex items-center gap-1 border px-2 py-0.5 rounded text-[11px] font-semibold"
                          style={{
                            backgroundColor: `${rule.badgeColor || "#2563eb"}18`,
                            color: rule.badgeColor || "#2563eb",
                            borderColor: `${rule.badgeColor || "#2563eb"}40`,
                          }}
                        >
                          <Globe className="w-2.5 h-2.5" />
                          <span>{rule.badgeLabel}</span>
                        </span>
                      </TableCell>
                      <TableCell className="text-[11px] text-stone-600 font-mono">
                        {formatRuleConditionSummary(rule)}
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="flex flex-col">
                          <span className="font-semibold text-stone-800">
                            {rule.platform}
                          </span>
                          <span className="text-[10px] text-stone-400">
                            {rule.activity} • {rule.channelGroup}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(rule)}
                            className="h-7 w-7 p-0 text-stone-600 hover:text-stone-900"
                            title="Edit aturan"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(rule)}
                            className="h-7 w-7 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                            title="Hapus aturan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Dialog Add / Edit */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>
                {dialogMode === "create"
                  ? "Tambah Aturan Sumber & Badge"
                  : "Edit Aturan Sumber & Badge"}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs text-stone-500">
              Ubah nama badge yang tampil di CRM (misal: <code className="bg-stone-100 px-1 rounded">fbclid</code> menjadi{" "}
              <strong>Facebook</strong>) sambil menentukan target platform laporan Dashboard Marketing.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <Label className="text-xs font-semibold">Nama Aturan *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Contoh: Facebook Click ID (fbclid)"
                  className="h-8 text-xs"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Prioritas (Urutan) *</Label>
                <Input
                  type="number"
                  value={formData.priority}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      priority: Number(e.target.value) || 100,
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {/* Badge Tampilan */}
            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-3">
              <div className="text-[11px] font-semibold text-stone-700">
                1. Tampilan Badge di Daftar Lead & Pipeline CRM
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div className="space-y-1.5">
                  <Label className="text-xs">Teks Label Badge *</Label>
                  <Input
                    value={formData.badgeLabel}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        badgeLabel: e.target.value,
                      }))
                    }
                    placeholder="Contoh: Facebook"
                    className="h-8 text-xs bg-white"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Preview Badge</Label>
                  <div className="h-8 flex items-center">
                    <span
                      className="inline-flex items-center gap-1 border px-2.5 py-0.5 rounded text-xs font-semibold"
                      style={{
                        backgroundColor: `${formData.badgeColor || "#2563eb"}18`,
                        color: formData.badgeColor || "#2563eb",
                        borderColor: `${formData.badgeColor || "#2563eb"}40`,
                      }}
                    >
                      <Globe className="w-3 h-3" />
                      <span>{formData.badgeLabel || "Preview Label"} (GK-XXXXX)</span>
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-stone-500 mr-1">Warna:</span>
                {PRESET_BADGE_COLORS.map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({ ...prev, badgeColor: preset.hex }))
                    }
                    className={`w-5 h-5 rounded-full border-2 transition-transform ${
                      formData.badgeColor === preset.hex
                        ? "border-stone-900 scale-110"
                        : "border-white shadow-sm"
                    }`}
                    style={{ backgroundColor: preset.hex }}
                    title={preset.label}
                  />
                ))}
                <Input
                  type="color"
                  value={formData.badgeColor}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, badgeColor: e.target.value }))
                  }
                  className="w-8 h-6 p-0.5 border border-stone-200 cursor-pointer"
                />
              </div>
            </div>

            {/* Kondisi Deteksi */}
            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-3">
              <div className="text-[11px] font-semibold text-stone-700">
                2. Kondisi Sinyal Tracking yang Dicocokkan
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Tipe Pencocokan</Label>
                <Select
                  value={formData.matchType}
                  onValueChange={(val: CrmAttributionMatchType) =>
                    setFormData((prev) => ({ ...prev, matchType: val }))
                  }
                >
                  <SelectTrigger className="h-8 text-xs bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MATCH_TYPE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value} className="text-xs">
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-stone-500">
                  {
                    MATCH_TYPE_OPTIONS.find((o) => o.value === formData.matchType)
                      ?.helper
                  }
                </p>
              </div>

              {formData.matchType !== "CTWA" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {formData.matchType !== "REFERRER_HOST" && (
                    <div className="space-y-1.5">
                      <Label className="text-xs">Nama Parameter URL *</Label>
                      <Input
                        value={formData.matchParam}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            matchParam: e.target.value,
                          }))
                        }
                        placeholder="fbclid / gclid / utm_source"
                        className="h-8 text-xs font-mono bg-white"
                      />
                    </div>
                  )}
                  {formData.matchType !== "PARAM_EXISTS" && (
                    <div
                      className={`space-y-1.5 ${
                        formData.matchType === "REFERRER_HOST" ? "sm:col-span-2" : ""
                      }`}
                    >
                      <Label className="text-xs">Kata Kunci Nilai (pisahkan koma) *</Label>
                      <Input
                        value={formData.matchValue}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            matchValue: e.target.value,
                          }))
                        }
                        placeholder={
                          formData.matchType === "REFERRER_HOST"
                            ? "instagram.com, l.instagram.com"
                            : "facebook, fb, meta"
                        }
                        className="h-8 text-xs font-mono bg-white"
                      />
                    </div>
                  )}
                </div>
              )}

              {(formData.matchType === "PARAM_EXISTS" ||
                formData.matchType === "PARAM_MATCH") && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-stone-200/70">
                  <div className="space-y-1">
                    <Label className="text-[11px] text-stone-600">
                      Syarat Tambahan: Parameter (Opsional)
                    </Label>
                    <Input
                      value={formData.secondaryParam}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          secondaryParam: e.target.value,
                        }))
                      }
                      placeholder="Contoh: utm_medium"
                      className="h-8 text-xs font-mono bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-stone-600">
                      Syarat Tambahan: Nilai (Opsional)
                    </Label>
                    <Input
                      value={formData.secondaryValue}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          secondaryValue: e.target.value,
                        }))
                      }
                      placeholder="Contoh: cpc, paid, ads"
                      className="h-8 text-xs font-mono bg-white"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Target Dashboard */}
            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-3">
              <div className="text-[11px] font-semibold text-stone-700">
                3. Pemetaan ke Laporan Dashboard Marketing
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Channel Group *</Label>
                  <Select
                    value={formData.channelGroup}
                    onValueChange={(val: CrmAttributionRuleItem["channelGroup"]) => {
                      const spec =
                        CANONICAL_ATTRIBUTION_TARGETS.find(
                          (t) => t.channelGroup === val,
                        ) || CANONICAL_ATTRIBUTION_TARGETS[0];
                      setFormData((prev) => ({
                        ...prev,
                        channelGroup: val,
                        activity: spec.activity,
                        platform: spec.platforms.includes(prev.platform)
                          ? prev.platform
                          : spec.platforms[0],
                      }));
                    }}
                  >
                    <SelectTrigger className="h-8 text-xs bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CANONICAL_ATTRIBUTION_TARGETS.map((t) => (
                        <SelectItem
                          key={t.channelGroup}
                          value={t.channelGroup}
                          className="text-xs"
                        >
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Platform Dashboard *</Label>
                  <Select
                    value={formData.platform}
                    onValueChange={(val) =>
                      setFormData((prev) => ({ ...prev, platform: val }))
                    }
                  >
                    <SelectTrigger className="h-8 text-xs bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {selectedTargetSpec.platforms.map((p) => (
                        <SelectItem key={p} value={p} className="text-xs">
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <Switch
                  id="rule-active-switch"
                  checked={formData.isActive}
                  onCheckedChange={(checked) =>
                    setFormData((prev) => ({ ...prev, isActive: checked }))
                  }
                />
                <Label htmlFor="rule-active-switch" className="text-xs cursor-pointer">
                  Aturan aktif digunakan saat deteksi masuk
                </Label>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDialogOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
                {dialogMode === "create" ? "Simpan Aturan" : "Simpan Perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Delete */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="text-base">Hapus Aturan Sumber?</DialogTitle>
            <DialogDescription className="text-xs text-stone-500">
              Aturan <strong>{deleteTarget?.name}</strong> akan dihapus permanen.
              Lead yang sudah tercatat tidak akan terhapus, hanya klasifikasi baru yang akan mengikuti aturan lain yang tersisa.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
