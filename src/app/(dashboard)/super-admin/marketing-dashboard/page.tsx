"use client";

import { useSession } from "next-auth/react";
import React from "react";
import { MarketingDashboardView } from "../components/marketing/MarketingDashboardView";

export default function MarketingDashboardPage() {
  const { data: session, status } = useSession();

  if (status === "authenticated") {
    const role = String(session?.user?.role || "").toUpperCase();
    const permissions: string[] = (session?.user as any)?.permissions || [];
    const allowedRoles = ["SUPER_ADMIN", "OWNER", "ADMIN", "MARKETING", "MANAGER"];
    const hasAccess =
      allowedRoles.includes(role) || permissions.includes("read_analytics");

    if (!hasAccess) {
      return (
        <div className="p-8 text-center border border-stone-200 rounded-xl bg-white text-sm text-stone-600">
          Akses halaman <strong>Marketing Dashboard</strong> hanya tersedia untuk Owner, Super Admin, dan tim Marketing.
        </div>
      );
    }
  }

  return (
    <div className="w-full mx-auto">
      <MarketingDashboardView />
    </div>
  );
}
