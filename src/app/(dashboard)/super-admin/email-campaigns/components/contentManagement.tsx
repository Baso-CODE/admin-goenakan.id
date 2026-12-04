"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Eye, Pencil, Plus, Trash2, ChevronLeft, ChevronRight, RefreshCw, Search, Mail, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/useApi";
import ContentEditor from "./contentEditor";
import DeliveryDialog from "./deliveryDialog";
import AnalyticsOverview, { type Report, type ReportFilter } from "./analyticsOverview";
import { endpointFor, responseData, type ContentInput, type ContentList, type ContentRecord, type Kind } from "../types";

export default function ContentManagement({ kind }: { kind: Kind }) {
  const { fetchApi, status } = useApi();
  const { data: session } = useSession();
  const permissions = session?.user?.permissions ?? [];
  const isSuper = session?.user?.role === "SUPER_ADMIN";
  const can = (action: string, module = kind) => isSuper || permissions.includes(`${action}_newsletter_${module}`);
  const canRead = can("read");
  const canDelivery = kind === "campaign" && canRead && (isSuper || permissions.includes("read_newsletter_delivery"));
  const [delivery, setDelivery] = useState<ContentRecord | null>(null);
  const [activeTab, setActiveTab] = useState<"campaigns" | "analytics">("campaigns");
  const showAnalytics = canDelivery && activeTab === "analytics";
  async function loadReport(filter: ReportFilter): Promise<Report> {
    if (!canDelivery || status !== "authenticated") throw new Error("Access denied.");
    const params = new URLSearchParams({ from: filter.from, to: filter.to, ...(filter.locale ? { locale: filter.locale } : {}) });
    const result = await responseData<{ data: Report }>(await fetchApi(`/admin/newsletter/analytics/overview?${params}`, { cache: "no-store" }));
    return result.data;
  }
  const [data, setData] = useState<ContentList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [locale, setLocale] = useState("all");
  const [page, setPage] = useState(1);
  const [take, setTake] = useState(20);
  const [refresh, setRefresh] = useState(0);
  const [editor, setEditor] = useState<{ record: ContentRecord | null; edit: boolean } | null>(null);
  const [deleting, setDeleting] = useState<ContentRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const deleteLock = useRef(false);
  const title = kind === "campaign" ? "Email Campaigns" : "Email Templates";
  const endpoint = endpointFor(kind);

  useEffect(() => {
    if (status !== "authenticated" || !canRead) { setData(null); setEditor(null); setDeleting(null); return; }
    let live = true; const controller = new AbortController();
    setLoading(true); setError("");
    const params = new URLSearchParams({ page: String(page), take: String(take), search, locale });
    void (async () => {
      try {
        const result = await responseData<ContentList>(await fetchApi(`${endpoint}?${params}`, { signal: controller.signal, cache: "no-store" }));
        if (!live) return;
        const maxPage = Math.max(1, Math.ceil(result.meta.total / take));
        if (page > maxPage) { setPage(maxPage); return; }
        setData(result);
      } catch (err) { if (live) { setData(null); setError(err instanceof Error ? err.message : "Unable to load records."); } }
      finally { if (live) setLoading(false); }
    })();
    return () => { live = false; controller.abort(); };
  }, [status, canRead, endpoint, page, take, search, locale, refresh, fetchApi]);
  const reload = () => setRefresh(n => n+1);
  const onSearch = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); setSearch(searchInput.trim()); setPage(1); };
  async function save(value: ContentInput, record: ContentRecord | null) {
    if (!canRead || !can(record ? "update" : "create")) throw new Error("Access denied.");
    if (record && kind === "campaign" && record.status !== "DRAFT") throw new Error("Only draft campaigns may be edited.");
    const res = await fetchApi(record ? `${endpoint}/${encodeURIComponent(record.id)}` : endpoint, { method: record ? "PATCH" : "POST", body: JSON.stringify(record ? { ...value, version: record.version } : value) });
    await responseData(res);
    toast.success(kind === "campaign" ? "Draft saved." : "Template saved.");
    setPage(1); reload();
  }
  async function remove() {
    if (!deleting || !canRead || !can("delete") || deleteLock.current) return;
    if (kind === "campaign" && deleting.status !== "DRAFT") return;
    deleteLock.current = true; setDeleteBusy(true);
    try {
      const res = await fetchApi(`${endpoint}/${encodeURIComponent(deleting.id)}`, { method: "DELETE", body: JSON.stringify({ version: deleting.version }) });
      await responseData(res); toast.success("Record deleted."); setDeleting(null); reload();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Unable to delete."); }
    finally { deleteLock.current = false; setDeleteBusy(false); }
  }
  if (status === "loading") return <div className="space-y-4"><Skeleton className="h-10 w-60"/><Skeleton className="h-96 w-full"/></div>;
  if (status !== "authenticated" || !canRead) return <div className="rounded-md border p-8 text-center text-muted-foreground">Access denied.</div>;
  const total = data?.meta.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / take));
  const pageNumbers = Array.from({ length: Math.min(5, pages) }, (_, i) => Math.max(1, Math.min(page - 2, pages - 4)) + i);
  const canModify = (item: ContentRecord) => kind === "template" || item.status === "DRAFT";
  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1><p className="text-sm text-muted-foreground">{kind === "campaign" ? "Create campaigns, manage delivery and review performance." : "Create reusable email content for your campaigns."}</p></div><div className="flex gap-2"><Button variant="outline" disabled={loading} onClick={reload}><RefreshCw className="size-4"/> Refresh</Button>{can("create") && <Button onClick={() => setEditor({record:null,edit:true})}><Plus className="size-4"/> {kind === "campaign" ? "New Campaign" : "New Template"}</Button>}</div></div>
    {canDelivery && <div className="flex flex-wrap gap-2 border-b pb-2" role="group" aria-label="Email Campaigns view">
      <Button variant={showAnalytics ? "ghost" : "secondary"} aria-pressed={!showAnalytics} onClick={() => setActiveTab("campaigns")}>Campaigns</Button>
      <Button variant={showAnalytics ? "secondary" : "ghost"} aria-pressed={showAnalytics} onClick={() => { setDelivery(null); setActiveTab("analytics"); }}>Analytics</Button>
    </div>}
    {showAnalytics ? <AnalyticsOverview loadReport={loadReport}/> : <Card><CardHeader><CardTitle className="flex items-center gap-2"><Mail className="size-4"/> {kind === "campaign" ? "Campaign Directory" : "Template Library"}</CardTitle><p className="text-sm text-muted-foreground">{loading ? "Loading…" : `${total.toLocaleString("id-ID")} matching records`}</p></CardHeader><CardContent className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center"><form onSubmit={onSearch} className="flex flex-1 gap-2 min-w-0"><Input placeholder="Search name or subject..." aria-label="Search name or subject" maxLength={180} value={searchInput} onChange={e => setSearchInput(e.target.value)}/><Button type="submit" variant="outline"><Search className="size-4"/> Search</Button></form><Select value={locale} onValueChange={v => { setLocale(v);setPage(1); }}><SelectTrigger className="w-full sm:w-40" aria-label="Filter language"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All Languages</SelectItem><SelectItem value="id">Indonesia</SelectItem><SelectItem value="en">English</SelectItem></SelectContent></Select><Button variant="ghost" onClick={() => {setSearchInput("");setSearch("");setLocale("all");setPage(1);}}>Reset</Button></div>
      <div className="rounded-md border overflow-x-auto"><Table aria-busy={loading}><TableHeader><TableRow><TableHead>Name / Subject</TableHead><TableHead>Language</TableHead>{kind === "campaign" && <TableHead>Status</TableHead>}<TableHead>Updated (WIB)</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader><TableBody>
      {loading ? Array.from({length:4},(_,i)=><TableRow key={i}><TableCell colSpan={kind === "campaign" ? 5 : 4}><Skeleton className="h-8 w-full"/></TableCell></TableRow>) : error ? <TableRow><TableCell colSpan={kind === "campaign" ? 5 : 4} className="py-12 text-center"><p role="alert" className="text-sm text-destructive">{error}</p><Button className="mt-3" variant="outline" onClick={reload}>Retry</Button></TableCell></TableRow> : !data?.data.length ? <TableRow><TableCell colSpan={kind === "campaign" ? 5 : 4} className="py-12 text-center text-muted-foreground">No records found.</TableCell></TableRow> : data.data.map(item => <TableRow key={item.id}><TableCell className="min-w-48"><p className="font-medium max-w-80 whitespace-normal break-words">{item.name}</p><p className="text-xs text-muted-foreground max-w-80 whitespace-normal break-words">{item.subject}</p></TableCell><TableCell><Badge variant="secondary">{item.locale.toUpperCase()}</Badge></TableCell>{kind === "campaign" && <TableCell><Badge variant="outline">{item.status}</Badge></TableCell>}<TableCell className="whitespace-nowrap text-sm">{new Intl.DateTimeFormat("id-ID",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Jakarta"}).format(new Date(item.updatedAt))}</TableCell><TableCell><div className="flex justify-end gap-1"><Button variant="ghost" size="icon" aria-label={`View ${item.name}`} onClick={()=>setEditor({record:item,edit:false})}><Eye className="size-4"/></Button>{canDelivery && <Button variant="ghost" size="icon" aria-label={`Campaign delivery for ${item.name}`} title="Campaign Delivery" onClick={() => setDelivery(item)}><Mail className="size-4"/></Button>}{can("update") && canModify(item) && <Button variant="ghost" size="icon" aria-label={`Edit ${item.name}`} onClick={()=>setEditor({record:item,edit:true})}><Pencil className="size-4"/></Button>}{can("delete") && canModify(item) && <Button variant="ghost" size="icon" aria-label={`Delete ${item.name}`} onClick={()=>setDeleting(item)}><Trash2 className="size-4 text-destructive"/></Button>}</div></TableCell></TableRow>)}
      </TableBody></Table></div>
      <div className="flex flex-wrap justify-between gap-2 items-center"><Select value={String(take)} onValueChange={v=>{setTake(Number(v));setPage(1);}}><SelectTrigger className="w-28" aria-label="Rows per page"><SelectValue/></SelectTrigger><SelectContent>{[10,20,50].map(n=><SelectItem key={n} value={String(n)}>{n} rows</SelectItem>)}</SelectContent></Select><div className="flex gap-1 items-center"><Button size="icon" variant="outline" aria-label="Previous page" disabled={loading||page<=1} onClick={()=>setPage(p=>p-1)}><ChevronLeft className="size-4"/></Button>{pageNumbers.map(n=><Button key={n} size="sm" variant={n===page?"default":"outline"} aria-current={n===page?"page":undefined} disabled={loading} onClick={()=>setPage(n)}>{n}</Button>)}<Button size="icon" variant="outline" aria-label="Next page" disabled={loading||page>=pages} onClick={()=>setPage(p=>p+1)}><ChevronRight className="size-4"/></Button></div></div>
    </CardContent></Card>}
    {canDelivery && delivery && !showAnalytics && <DeliveryDialog key={delivery.id} record={delivery} onClose={() => setDelivery(null)} onChanged={reload}/>}
    {editor && <ContentEditor key={editor.record?.id ?? "new"} kind={kind} record={editor.record} editable={editor.edit && can(editor.record ? "update" : "create")} canReadTemplate={can("read","template")} onClose={()=>setEditor(null)} onSave={save}/>}
    {deleting && <Dialog open onOpenChange={open=>{if(!open&&!deleteBusy)setDeleting(null);}}><DialogContent><DialogHeader><DialogTitle>Delete {kind === "campaign" ? "draft" : "template"}?</DialogTitle><DialogDescription>This permanently removes {deleting.name}. Copied campaign content is not affected.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={deleteBusy} onClick={()=>setDeleting(null)}>Cancel</Button><Button variant="destructive" disabled={deleteBusy||!can("delete")} onClick={remove}>{deleteBusy&&<Loader2 className="size-4 animate-spin"/>} Delete</Button></DialogFooter></DialogContent></Dialog>}
  </div>;
}
