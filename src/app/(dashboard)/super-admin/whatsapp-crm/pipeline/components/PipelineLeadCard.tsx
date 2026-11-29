"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Building2,
  ChevronDown,
  Clock,
  CreditCard,
  ExternalLink,
  Factory,
  FileText,
  Globe,
  Link2,
  Loader2,
  MessageSquare,
  Package,
  RefreshCw,
  Sparkles,
  Tag,
  Truck,
  UserCheck,
  UserX,
} from "lucide-react";
import Link from "next/link";
import React from "react";
import { PipelineLeadItem } from "../../types/crmPipeline.type";
import { CrmStatusConfigItem } from "../../types/crmStatus.type";
import { resolveLeadSourceBadge } from "../../types/crmAttribution.type";

interface PipelineLeadCardProps {
  lead: PipelineLeadItem;
  statuses: CrmStatusConfigItem[];
  isSyncing: boolean;
  onDragStart: (e: React.DragEvent, leadId: string, fromStatus: string) => void;
  onOpenChat: (lead: PipelineLeadItem) => void;
  onLinkCustomer: (lead: PipelineLeadItem) => void;
  onSyncLead: (leadId: string) => void;
  onMoveStage: (leadId: string, targetStatus: string) => void;
}

function formatRupiahCompact(amount: number): string {
  if (!amount) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatRelativeTime(isoDate?: string | null): string {
  if (!isoDate) return "";
  const diffMin = Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000);
  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin}m lalu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}j lalu`;
  return new Date(isoDate).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
}

export function PipelineLeadCard({
  lead,
  statuses,
  isSyncing,
  onDragStart,
  onOpenChat,
  onLinkCustomer,
  onSyncLead,
  onMoveStage,
}: PipelineLeadCardProps) {
  const clientName =
    lead.client?.b2b?.companyName || lead.client?.b2c?.name || null;
  const displayTitle =
    lead.displayName || clientName || lead.resolvedContact?.name || lead.phoneNumber;
  const initial = displayTitle ? displayTitle.charAt(0).toUpperCase() : "?";
  const hasUnread = Boolean(lead.unreadCount && lead.unreadCount > 0);

  const activeQuotations = lead.erpSummary?.activeQuotations || [];
  const activeOrders = lead.erpSummary?.activeOrders || [];
  const hasErpActivities = activeQuotations.length > 0 || activeOrders.length > 0;

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, lead.id, lead.status)}
      className={`bg-white p-3.5 rounded-xl border shadow-sm hover:border-stone-300 transition-all cursor-grab active:cursor-grabbing space-y-2.5 ${
        hasUnread
          ? "border-emerald-300 border-l-4 border-l-emerald-500 bg-emerald-50/15"
          : "border-stone-200"
      }`}
    >
      {/* Header: Avatar + Resolved Name + Unread + Phone */}
      <div className="flex items-start gap-2.5">
        <Avatar className="w-9 h-9 border border-stone-200 bg-emerald-50 text-emerald-800 text-xs font-bold shrink-0">
          <AvatarFallback>{initial}</AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <h5 className="font-bold text-xs text-stone-900 truncate leading-snug">
              {displayTitle}
            </h5>
            {hasUnread && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white shrink-0">
                {lead.unreadCount} baru
              </span>
            )}
          </div>
          <p className="text-[11px] text-stone-500 font-mono truncate">
            {lead.resolvedContact?.formattedPhone || lead.phoneNumber}
          </p>
        </div>
      </div>

      {/* Meta Badges: ERP Client, CS Assignee, Web/REF Source */}
      <div className="flex items-center flex-wrap gap-1.5">
        {lead.client && (
          <Badge
            variant="outline"
            className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200 font-mono gap-1"
          >
            <Building2 className="w-2.5 h-2.5" />
            <span>{lead.client.custCode}</span>
          </Badge>
        )}

        {lead.assignedToUser ? (
          <Badge
            variant="outline"
            className="text-[10px] bg-stone-50 text-stone-700 border-stone-200 gap-1"
          >
            <UserCheck className="w-2.5 h-2.5 text-emerald-600" />
            <span className="truncate max-w-[95px]">
              {lead.assignedToUser.name || lead.assignedToUser.email}
            </span>
          </Badge>
        ) : (
          <Badge
            variant="outline"
            className="text-[10px] bg-rose-50 text-rose-700 border-rose-200 gap-1"
          >
            <UserX className="w-2.5 h-2.5" />
            <span>Belum Diklaim</span>
          </Badge>
        )}

        {(() => {
          const badge = resolveLeadSourceBadge(lead);
          if (!badge) return null;
          return (
            <span
              className={`inline-flex items-center gap-1 border px-1.5 py-0.5 rounded text-[10px] font-semibold ${badge.className}`}
              style={badge.style}
              title={
                lead.platform && lead.platform !== badge.label
                  ? `Dashboard Platform: ${lead.platform}`
                  : undefined
              }
            >
              <Globe className="w-2.5 h-2.5" />
              <span>{badge.clickAttr ? `${badge.label} (${badge.clickAttr.code})` : badge.label}</span>
            </span>
          );
        })()}

        {lead.sourceCode && (
          <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded text-[10px] font-semibold">
            <Sparkles className="w-2.5 h-2.5" />
            <span>REF: {lead.sourceCode.code}</span>
          </span>
        )}

        {lead.temperature && (
          <span
            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold border ${
              lead.temperature === "HOT"
                ? "bg-rose-50 text-rose-700 border-rose-200"
                : lead.temperature === "WARM"
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : "bg-sky-50 text-sky-700 border-sky-200"
            }`}
          >
            {lead.temperature}
          </span>
        )}
      </div>

      {/* Smart Classification Labels */}
      {lead.labels && lead.labels.length > 0 && (
        <div className="flex items-center flex-wrap gap-1">
          {lead.labels.map((lbl) => (
            <span
              key={lbl}
              className="inline-flex items-center gap-1 text-[9px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200/80 px-1.5 py-0.2 rounded"
            >
              <Tag className="w-2 h-2 text-emerald-600" />
              <span>{lbl}</span>
            </span>
          ))}
        </div>
      )}

      {/* Concurrent ERP Activity Chips */}
      {hasErpActivities && (
        <div className="space-y-1.5 pt-1.5 border-t border-stone-100">
          {activeOrders.map((ord) => (
            <div
              key={ord.id}
              className="p-2 rounded-lg bg-stone-50 border border-stone-200/80 space-y-1"
            >
              <div className="flex items-center justify-between gap-1.5">
                <Link
                  href={`/super-admin/orders/detail/${ord.id}`}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-stone-800 hover:text-emerald-700 truncate"
                >
                  <Package className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span className="truncate">
                    {ord.orderNumber || "Order"} ({ord.status})
                  </span>
                  <ExternalLink className="w-2.5 h-2.5 opacity-60 shrink-0" />
                </Link>
                <span className="text-[10px] font-semibold text-stone-700 shrink-0">
                  {formatRupiahCompact(ord.totalAmount)}
                </span>
              </div>

              <div className="flex items-center flex-wrap gap-1">
                {ord.currentProductionStep !== null && (
                  <span className="inline-flex items-center gap-1 text-[9px] px-1.5 py-0.2 rounded bg-sky-50 text-sky-700 border border-sky-200 font-medium">
                    <Factory className="w-2.5 h-2.5" />
                    <span>
                      SOP Step {ord.currentProductionStep} ({ord.productionStatus})
                    </span>
                  </span>
                )}

                {ord.totalInvoicesCount > 0 && (
                  <span
                    className={`inline-flex items-center gap-1 text-[9px] px-1.5 py-0.2 rounded border font-medium ${
                      ord.paidInvoicesCount > 0
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}
                  >
                    <CreditCard className="w-2.5 h-2.5" />
                    <span>
                      INV {ord.paidInvoicesCount}/{ord.totalInvoicesCount} Lunas
                    </span>
                  </span>
                )}

                {ord.shipmentStatus && (
                  <span className="inline-flex items-center gap-1 text-[9px] px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium">
                    <Truck className="w-2.5 h-2.5" />
                    <span>{ord.trackingNumber || ord.shipmentStatus}</span>
                  </span>
                )}
              </div>
            </div>
          ))}

          {activeQuotations.map((q) => (
            <Link
              key={q.id}
              href="/admin-invoice/quotations"
              className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-purple-50/70 border border-purple-200/70 hover:bg-purple-50 transition-colors"
            >
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-purple-800 truncate">
                <FileText className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {q.quotationNumber || "Quotation"} • {q.status}
                </span>
              </span>
              <span className="text-[10px] font-semibold text-purple-900 shrink-0">
                {formatRupiahCompact(q.totalAmount)}
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* Last Message Snippet */}
      {lead.lastMessage && (
        <div className="flex items-start gap-1.5 text-[11px] text-stone-500 italic bg-stone-50/80 px-2 py-1 rounded border border-stone-100">
          <span className="not-italic shrink-0">💬</span>
          <p className="line-clamp-2">&quot;{lead.lastMessage}&quot;</p>
        </div>
      )}

      {/* Footer: Time & Quick Actions */}
      <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-stone-100">
        <span className="inline-flex items-center gap-1 text-[10px] text-stone-400 font-mono">
          <Clock className="w-3 h-3" />
          <span>{formatRelativeTime(lead.lastMessageAt)}</span>
        </span>

        <div className="flex items-center gap-1">
          {!lead.clientId && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onLinkCustomer(lead)}
              className="h-7 px-2 text-[10px] text-emerald-700 border-emerald-200 hover:bg-emerald-50"
              title="Hubungkan ERP"
            >
              <Link2 className="w-3 h-3" />
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isSyncing}
            onClick={() => onSyncLead(lead.id)}
            className="h-7 px-2 text-[10px] text-stone-600 hover:text-stone-900"
            title="Sinkronkan stage dari ERP"
          >
            {isSyncing ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <RefreshCw className="w-3 h-3" />
            )}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-1.5 text-[10px] text-stone-600 hover:text-stone-900"
                title="Pindah stage"
              >
                <ChevronDown className="w-3 h-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="text-xs min-w-[170px]">
              {statuses.map((st) => (
                <DropdownMenuItem
                  key={st.id}
                  disabled={st.key === lead.status}
                  onClick={() => onMoveStage(lead.id, st.key)}
                  className="flex items-center gap-2 text-xs cursor-pointer"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: st.color }}
                  />
                  <span>{st.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onOpenChat(lead)}
            className="h-7 px-2 text-[10px] text-emerald-700 border-emerald-200 hover:bg-emerald-50 gap-1 font-semibold"
          >
            <MessageSquare className="w-3 h-3" />
            <span>Chat</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
