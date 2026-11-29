"use client";

import { WaHealthResponse, WaMessage, WaSession } from "@/types/waPortal.type";
import React, { useCallback, useEffect, useState } from "react";
import { WaHeader } from "../../../wa-portal/components/WaHeader";
import { WaSessionManager } from "../../../wa-portal/components/WaSessionManager";

interface WaDashboardSessionsTabProps {
  onSessionsChanged?: () => void;
}

export function WaDashboardSessionsTab({
  onSessionsChanged,
}: WaDashboardSessionsTabProps) {
  const [health, setHealth] = useState<WaHealthResponse | null>(null);
  const [isHealthLoading, setIsHealthLoading] = useState(true);

  const [sessions, setSessions] = useState<WaSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState("");
  const [isSessionsLoading, setIsSessionsLoading] = useState(true);

  const [stats, setStats] = useState({
    totalMessages: 0,
    sentToday: 0,
    pendingQueue: 0,
    failedMessages: 0,
  });
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchHealth = useCallback(async () => {
    try {
      setIsHealthLoading(true);
      const res = await fetch("/api/wa/health");
      if (!res.ok) {
        setHealth({ status: "offline" });
        return;
      }
      const data = await res.json();
      setHealth(data?.data || data);
    } catch {
      setHealth({ status: "offline" });
    } finally {
      setIsHealthLoading(false);
    }
  }, []);

  const fetchSessions = useCallback(async () => {
    try {
      setIsSessionsLoading(true);
      const res = await fetch("/api/wa/sessions");
      if (!res.ok) return;
      const data = await res.json();
      const items: WaSession[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
        ? data.data
        : [];
      setSessions(items);

      setActiveSessionId((prev) => {
        if (items.length === 0) return "";
        if (prev && items.some((s) => s.id === prev)) return prev;
        const working = items.find((s) => s.status === "WORKING");
        return working ? working.id : items[0].id;
      });
    } catch {
      // ignore
    } finally {
      setIsSessionsLoading(false);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/wa/messages?limit=100");
      if (!res.ok) return;
      const data = await res.json();
      const items: WaMessage[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
        ? data.data
        : [];

      const todayStr = new Date().toISOString().split("T")[0];
      const sentToday = items.filter(
        (m) =>
          m.status === "SENT" &&
          m.createdAt &&
          m.createdAt.startsWith(todayStr),
      ).length;
      const pendingQueue = items.filter(
        (m) => m.status === "PENDING" || m.status === "QUEUED",
      ).length;
      const failedMessages = items.filter((m) => m.status === "FAILED").length;

      setStats({
        totalMessages: data?.total || items.length,
        sentToday,
        pendingQueue,
        failedMessages,
      });
    } catch {
      // ignore
    }
  }, []);

  const handleGlobalRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await Promise.all([fetchHealth(), fetchSessions(), fetchStats()]);
    onSessionsChanged?.();
    setIsRefreshing(false);
  }, [fetchHealth, fetchSessions, fetchStats, onSessionsChanged]);

  useEffect(() => {
    handleGlobalRefresh();
  }, [handleGlobalRefresh]);

  // Auto-poll if any session is in STARTING state
  useEffect(() => {
    const hasStarting = sessions.some((s) => s.status === "STARTING");
    if (!hasStarting) return;

    const timer = setInterval(() => {
      fetchSessions();
    }, 3000);

    return () => clearInterval(timer);
  }, [sessions, fetchSessions]);

  return (
    <div className="space-y-6">
      <WaHeader
        health={health}
        isHealthLoading={isHealthLoading}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={setActiveSessionId}
        stats={stats}
        onRefresh={handleGlobalRefresh}
        isRefreshing={isRefreshing}
      />

      <WaSessionManager
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={setActiveSessionId}
        onRefresh={async () => {
          await fetchSessions();
          onSessionsChanged?.();
        }}
        isLoading={isSessionsLoading}
      />
    </div>
  );
}
