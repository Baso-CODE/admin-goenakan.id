"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Users, RefreshCw } from "lucide-react";
import { useSession } from "next-auth/react";
import { useApi } from "@/hooks/useApi";
import { useDebounce } from "@/helper/debounce";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type SalesUser = { id: string; name: string | null; email: string; phone: string | null; createdAt: string; verified: boolean; role: { name: string } };
type Directory = { data: SalesUser[]; meta: { page: number; take: number; total: number; totalPages: number } };

export default function SalesTeamPage() {
  const { fetchApi, status } = useApi();
  const { data: session } = useSession();
  const canManage = session?.user?.role === "SUPER_ADMIN";
  const [search, setSearch] = useState("");
  const query = useDebounce(search, 350);
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<Directory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status !== "authenticated") return;
    const controller = new AbortController();
    setLoading(true); setError(""); setResult(null);
    const params = new URLSearchParams({ page: String(page), take: "20", search: query.trim() });
    void (async () => {
      try {
        const res = await fetchApi(`/sales/team-users?${params}`, { signal: controller.signal, cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.message || "Unable to load Sales Team");
        if (!controller.signal.aborted) {
          if (page > data.meta.totalPages) setPage(data.meta.totalPages);
          else setResult(data as Directory);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to load Sales Team");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [status, fetchApi, query, page, reload]);

  return <Card className="min-w-0">
    <CardHeader className="gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><CardTitle className="flex items-center gap-2 text-xl"><Users className="h-5 w-5" />Sales Team</CardTitle><p className="mt-1 text-sm text-muted-foreground">User accounts assigned to the Admin Sales role.</p></div>
        {canManage && <Button asChild variant="outline"><Link href="/super-admin/users">Manage users &amp; roles</Link></Button>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1 sm:max-w-md"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" aria-label="Search Sales Team" placeholder="Search name, email or phone" maxLength={100} value={search} onChange={e => { setPage(1); setSearch(e.target.value); }} /></div>
        <Button variant="outline" onClick={() => setReload(v => v + 1)} disabled={loading} aria-label="Refresh Sales Team"><RefreshCw className="h-4 w-4" /></Button>
      </div>
    </CardHeader>
    <CardContent className="space-y-4">
      {status === "unauthenticated" ? <p className="text-sm">Please sign in.</p> : loading ? <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading sales users...</p> : error ? <div role="alert" className="space-y-2"><p className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={() => setReload(v => v + 1)}>Retry</Button></div> : result && <>
        <p className="text-sm text-muted-foreground">{result.meta.total} sales accounts</p>
        <div className="overflow-x-auto rounded-md border"><Table>
          <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Phone</TableHead><TableHead>Role</TableHead><TableHead>Email verification</TableHead>{canManage && <TableHead>Action</TableHead>}</TableRow></TableHeader>
          <TableBody>{result.data.length ? result.data.map(user => <TableRow key={user.id}>
            <TableCell className="font-medium">{user.name || "—"}</TableCell><TableCell>{user.email}</TableCell><TableCell>{user.phone || "—"}</TableCell><TableCell><Badge variant="outline">Admin Sales</Badge></TableCell><TableCell><Badge variant={user.verified ? "default" : "secondary"}>{user.verified ? "Verified" : "Unverified"}</Badge></TableCell>
            {canManage && <TableCell><Button asChild variant="outline" size="sm"><Link href={`/super-admin/users/edit/${encodeURIComponent(user.id)}`}>Edit user</Link></Button></TableCell>}
          </TableRow>) : <TableRow><TableCell colSpan={canManage ? 6 : 5} className="py-10 text-center text-muted-foreground">No sales users found.</TableCell></TableRow>}</TableBody>
        </Table></div>
        <div className="flex items-center justify-end gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(v => v - 1)}>Previous</Button><span className="text-sm">{page} / {result.meta.totalPages}</span><Button variant="outline" size="sm" disabled={page >= result.meta.totalPages} onClick={() => setPage(v => v + 1)}>Next</Button></div>
      </>}
    </CardContent>
  </Card>;
}
