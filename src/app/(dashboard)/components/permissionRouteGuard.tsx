"use client";

import { ADMIN_ROUTES } from "@/config/adminRoutes";
import { canAccessAdminRoute } from "@/lib/adminAccess";
import { currentAdminLoginUrl } from "@/lib/admin-refresh";
import { useSession } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect } from "react";

export default function PermissionRouteGuard({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const role = session?.user?.role || "";
  const permissions = session?.user?.permissions || [];
  const valid = Boolean(session?.user?.id && session.user.roleId && session.user.accessToken && role && role !== "CUSTOMER");
  const matchedRoute = [...ADMIN_ROUTES].sort((a,b) => b.url.length-a.url.length).find(route => pathname === route.url || pathname.startsWith(`${route.url}/`));
  const allowed = valid && (pathname === "/" || pathname === "/unauthorized" || (matchedRoute ? canAccessAdminRoute(matchedRoute, role, permissions) : role === "SUPER_ADMIN"));

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated") {
      router.replace(currentAdminLoginUrl());
      return;
    }
    if (!allowed) router.replace("/unauthorized");
  }, [status, allowed, pathname, router]);

  if (status !== "authenticated" || !allowed) {
    return <div role="status" className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Memeriksa akses halaman...</div>;
  }
  // Remount dashboard state if the signed-in user changes.
  return <Fragment key={session?.user?.id}>{children}</Fragment>;
}
