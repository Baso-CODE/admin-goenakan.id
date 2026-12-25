export function sameOrigin(origin: string | null, configured: string | undefined, fallback: string, production: boolean): boolean {
  if (!origin || (production && !configured)) return false;
  try {
    const url = new URL(configured || fallback);
    return !url.username && !url.password && (production ? url.protocol === "https:" : ["http:", "https:"].includes(url.protocol)) && origin === url.origin;
  } catch { return false; }
}

export function mayRevalidate(user: { role?: string; permissions?: string[]; accessToken?: string } | null | undefined): boolean {
  return !!user?.accessToken && !!user.role && user.role !== "CUSTOMER" &&
    (user.role === "SUPER_ADMIN" || !!user.permissions?.includes("update_app_setting"));
}
