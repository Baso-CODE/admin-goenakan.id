"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function WaPortalRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/super-admin/whatsapp-crm/settings?tab=sessions");
  }, [router]);

  return (
    <div className="h-48 flex items-center justify-center text-xs text-stone-400">
      Mengalihkan ke Dashboard &amp; Sessions WA di Pengaturan CRM...
    </div>
  );
}
