"use client";

import { Button } from "@/components/ui/button";
import { MediaUsageButton } from "./media-usage-button";
import { MediaImportButton } from "./media-import-button";
import { MediaAssetPreview } from "./media-asset-preview";
import { dateRangeError, formatLibraryDate, formatMediaBytes, libraryOriginLabel, type LibraryDates } from "./media-display-policy";
import { MEDIA_CATEGORIES, groupLabels, isMediaCategory, mediaListPath, type MediaCategory } from "./media-category-policy";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useApi } from "@/hooks/useApi";
import { Images, Upload, Search, Copy, Archive, RotateCcw } from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export type MediaAsset = {
  id: string; url: string; originalName: string; format: string;
  bytes: number; width: number; height: number; altText: string | null;
  archivedAt: string | null; createdAt: string; groups?: string[];
  publicId?: string; origin?: string;
};
type MediaList = { data: MediaAsset[]; meta: { page: number; total: number; totalPages: number; unsupportedReferences?: number } };
const ENDPOINT = "/admin/media-library";

function useMediaPermissions() {
  const { data: session, status } = useSession();
  const permissions = session?.user?.permissions ?? [];
  const isSuperAdmin = session?.user?.role === "SUPER_ADMIN";
  const allowed = (action: string) => isSuperAdmin || permissions.includes(`${action}_media_asset`);
  return { status, isSuperAdmin, read: allowed("read"), create: allowed("create"), update: allowed("update") };
}

async function getData<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || `Request failed (${response.status})`);
  if (!data) throw new Error("Invalid API response");
  return data as T;
}

function AssetCard({ asset, canUpdate, busy, onUpdate, onSelect }: {
  asset: MediaAsset; canUpdate: boolean; busy: boolean;
  onUpdate: (id: string, body: { altText?: string; archived?: boolean }) => Promise<void>;
  onSelect?: (asset: MediaAsset) => void;
}) {
  const [alt, setAlt] = useState(asset.altText ?? "");
  useEffect(() => { setAlt(asset.altText ?? ""); }, [asset.altText]);
  return <article className="min-w-0 overflow-hidden rounded-lg border bg-card">
    <div className="aspect-[4/3] overflow-hidden bg-muted">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset.url} alt={asset.altText || asset.originalName} loading="lazy" className="h-full w-full object-contain" />
    </div>
    <div className="space-y-2 p-3">
      <p className="truncate text-sm font-medium" title={asset.originalName}>{asset.originalName}</p>
      <p className="text-xs text-muted-foreground">{asset.width} × {asset.height} · {onSelect ? `${Math.max(1, Math.round(asset.bytes / 1024))} KB` : formatMediaBytes(asset.bytes)} · {asset.format.toUpperCase()}</p>
      {!onSelect && <p className="text-xs text-muted-foreground">{libraryOriginLabel(asset.origin)} · Registered {formatLibraryDate(asset.createdAt)}</p>}
      {!onSelect && asset.groups && <div className="flex flex-wrap gap-1" aria-label="Detected public sources">{groupLabels(asset.groups)?.map(label => <span key={label} className="rounded-full border bg-muted px-2 py-0.5 text-xs text-muted-foreground">{label}</span>)}</div>}
      {onSelect ? <Button type="button" className="w-full" onClick={() => onSelect(asset)}>Use image</Button> : <>
        {canUpdate && <div className="space-y-1">
          <label className="text-xs" htmlFor={`alt-${asset.id}`}>Alt text</label>
          <Input id={`alt-${asset.id}`} value={alt} maxLength={255} onChange={(e) => setAlt(e.target.value)} />
          <Button type="button" size="sm" variant="outline" disabled={busy || alt.trim() === (asset.altText ?? "")} onClick={() => void onUpdate(asset.id, { altText: alt })}>Save alt text</Button>
        </div>}
        <div className="flex flex-wrap gap-2">
          <MediaAssetPreview asset={asset} />
          <Button type="button" size="sm" variant="outline" onClick={async () => {
            try { await navigator.clipboard.writeText(asset.url); toast.success("Image URL copied"); }
            catch { toast.error("Unable to copy URL"); }
          }}><Copy className="mr-1 h-3.5 w-3.5" />Copy URL</Button>
          <MediaUsageButton asset={asset} />
          {canUpdate && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void onUpdate(asset.id, { archived: !asset.archivedAt })}>
            {asset.archivedAt ? <RotateCcw className="mr-1 h-3.5 w-3.5" /> : <Archive className="mr-1 h-3.5 w-3.5" />}{asset.archivedAt ? "Restore" : "Archive"}
          </Button>}
        </div>
      </>}
    </div>
  </article>;
}

export function MediaLibraryPanel({ onSelect }: { onSelect?: (asset: MediaAsset) => void }) {
  const permission = useMediaPermissions();
  const { fetchApi } = useApi();
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [contentDraft, setContentDraft] = useState("");
  const [contentQuery, setContentQuery] = useState("");
  const [format, setFormat] = useState("all");
  const [sort, setSort] = useState("newest");
  const [origin, setOrigin] = useState("all");
  const [dateDraft, setDateDraft] = useState<LibraryDates>({ from: "", to: "" });
  const [dates, setDates] = useState<LibraryDates>({ from: "", to: "" });
  const [archived, setArchived] = useState(false);
  const [category, setCategory] = useState<MediaCategory>("standard");
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<MediaList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const categoryNextAt = useRef(0);
  const picker = Boolean(onSelect);
  const allowClassified = !picker && permission.isSuperAdmin;
  const contentActive = allowClassified && category !== "standard" && Boolean(contentQuery);
  const classifiedBusy = allowClassified && category !== "standard" && loading;
  const invalidDates = dateRangeError(dateDraft);
  const dateChanged = dateDraft.from !== dates.from || dateDraft.to !== dates.to;
  const hasFilters = Boolean(draft || query || contentDraft || contentQuery || format !== "all" || sort !== "newest" || origin !== "all" || archived || category !== "standard" || dateDraft.from || dateDraft.to || dates.from || dates.to);

  function submitContentSearch() {
    const value = contentDraft.trim();
    if (!allowClassified || value.length < 2 || loading || busy) return;
    setPage(1);
    setContentQuery(value);
    if (category === "standard" || category === "unclassified") setCategory("all");
    if (value === contentQuery && category !== "standard" && category !== "unclassified" && page === 1) setReload(n => n + 1);
  }

  function clearContentSearch() {
    setContentDraft("");
    setContentQuery("");
    setPage(1);
  }

  function clearDates() {
    setDateDraft({ from: "", to: "" });
    setDates({ from: "", to: "" });
    setPage(1);
  }

  function resetFilters() {
    setDraft(""); setQuery(""); clearContentSearch(); clearDates();
    setCategory("standard"); setArchived(false); setFormat("all"); setSort("newest"); setOrigin("all"); setPage(1);
  }

  // Only the inexpensive standard listing auto-searches. Classified scans remain explicit.
  useEffect(() => {
    if (allowClassified && category !== "standard") return;
    const timer = setTimeout(() => { setPage(1); setQuery(draft.trim()); }, 350);
    return () => clearTimeout(timer);
  }, [draft, category, allowClassified]);

  useEffect(() => {
    if (permission.status !== "authenticated" || !permission.read) return;
    const controller = new AbortController();
    setLoading(true); setError(""); setResult(null);
    const params = new URLSearchParams({ page: String(page), limit: "24", q: query, status: !picker && archived ? "archived" : "active", format, sort });
    if (contentActive) params.set("contentQ", contentQuery);
    if (!picker) {
      if (origin !== "all") params.set("origin", origin);
      if (dates.from) params.set("dateFrom", dates.from);
      if (dates.to) params.set("dateTo", dates.to);
    }
    void (async () => {
      try {
        const classified = allowClassified && category !== "standard";
        if (classified) {
          const delay = Math.max(0, categoryNextAt.current - Date.now());
          if (delay) await new Promise<void>(resolve => setTimeout(resolve, delay));
          if (controller.signal.aborted) return;
        }
        let data: MediaList;
        try {
          data = await getData<MediaList>(await fetchApi(mediaListPath(params, category, allowClassified), classified ? { signal: controller.signal } : { signal: controller.signal, cache: "no-store" }));
        } finally {
          if (classified) categoryNextAt.current = Date.now() + 2200;
        }
        if (!controller.signal.aborted) {
          if (page > data.meta.totalPages) setPage(data.meta.totalPages);
          else setResult(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to load media");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [permission.status, permission.read, fetchApi, page, query, archived, picker, reload, category, allowClassified, format, sort, contentQuery, contentActive, origin, dates.from, dates.to]);

  async function uploadFile(file: File) {
    if (!permission.create || busy) return;
    if (!/^(image\/jpeg|image\/png|image\/webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
      toast.error("Choose a JPG, PNG or WebP image up to 10 MB"); return;
    }
    setBusy(true);
    try {
      const body = new FormData(); body.append("image", file);
      const data = await getData<{ data: MediaAsset; reused: boolean }>(await fetchApi(ENDPOINT, { method: "POST", body }));
      toast.success(data.reused ? "Image already in library" : "Image uploaded");
      if (picker) { setCategory("standard"); setArchived(false); setDraft(""); setQuery(""); clearContentSearch(); }
      else { resetFilters(); }
      setReload((n) => n + 1);
      if (onSelect) onSelect(data.data);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Upload failed"); }
    finally { setBusy(false); }
  }

  async function update(id: string, body: { altText?: string; archived?: boolean }) {
    if (!permission.update || busy) return;
    setBusy(true);
    try {
      await getData(await fetchApi(`${ENDPOINT}/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) }));
      toast.success("Media updated"); setReload((n) => n + 1);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Update failed"); }
    finally { setBusy(false); }
  }

  if (permission.status === "loading") return <p className="p-4 text-sm">Loading session...</p>;
  if (!permission.read || permission.status !== "authenticated") return <p className="p-4 text-sm">You do not have permission to view media.</p>;
  return <div className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex min-w-0 flex-1 gap-2">
        <Input aria-label="Search media" placeholder="Search filename, alt text, storage ID or URL" value={draft} maxLength={100} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (!classifiedBusy && !busy) { setPage(1); setQuery(draft.trim()); } } }} />
        <Button type="button" variant="outline" disabled={classifiedBusy || busy} onClick={() => { setPage(1); setQuery(draft.trim()); }}><Search className="mr-1 h-4 w-4" />Search</Button>
        {(draft || query) && <Button type="button" variant="ghost" disabled={classifiedBusy || busy} onClick={() => { setDraft(""); setQuery(""); setPage(1); }}>Clear</Button>}
      </div>
      {!picker && <Button type="button" variant="outline" disabled={classifiedBusy || busy} onClick={() => { setArchived((v) => !v); setPage(1); }}>{archived ? "Show active" : "Show archived"}</Button>}
      {!picker && permission.isSuperAdmin && permission.create && <MediaImportButton disabled={busy} onChanged={() => { resetFilters(); setReload((n) => n + 1); }} />}
      {permission.create && <>
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void uploadFile(file); }} />
        <Button type="button" disabled={busy} onClick={() => fileInput.current?.click()}><Upload className="mr-2 h-4 w-4" />{busy ? "Processing..." : "Upload image"}</Button>
      </>}
    </div>
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-sm">Format<select className="h-9 rounded-md border bg-background px-2" value={format} disabled={classifiedBusy || busy} onChange={e => { setFormat(e.target.value); setPage(1); }}><option value="all">All formats</option><option value="jpg">JPG / JPEG</option><option value="png">PNG</option><option value="webp">WebP</option>{!picker && <option value="avif">AVIF</option>}</select></label>
      <label className="flex items-center gap-2 text-sm">Sort<select className="h-9 rounded-md border bg-background px-2" value={sort} disabled={classifiedBusy || busy} onChange={e => { setSort(e.target.value); setPage(1); }}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="name">File name A–Z</option><option value="largest">Largest file</option><option value="smallest">Smallest file</option></select></label>
      {!picker && <label className="flex items-center gap-2 text-sm">Library origin<select className="h-9 rounded-md border bg-background px-2" value={origin} disabled={classifiedBusy || busy} onChange={e => { setOrigin(e.target.value); setPage(1); }}><option value="all">All origins</option><option value="upload">Uploaded</option><option value="imported">Imported</option></select></label>}
      {!picker && hasFilters && <Button type="button" variant="ghost" size="sm" onClick={resetFilters} disabled={busy}>Reset all filters</Button>}
    </div>
    {!picker && <div className="space-y-2 rounded-md border p-3">
      <p className="text-sm font-medium">Library registration date (WIB)</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-[130px] flex-1 text-xs sm:max-w-44">From<Input type="date" min="1900-01-01" max="9998-12-31" className="mt-1" value={dateDraft.from} aria-invalid={Boolean(invalidDates)} onChange={e => setDateDraft(prev => ({ ...prev, from: e.target.value }))} /></label>
        <label className="min-w-[130px] flex-1 text-xs sm:max-w-44">Through<Input type="date" min="1900-01-01" max="9998-12-31" className="mt-1" value={dateDraft.to} aria-invalid={Boolean(invalidDates)} onChange={e => setDateDraft(prev => ({ ...prev, to: e.target.value }))} /></label>
        <Button type="button" variant="outline" disabled={Boolean(invalidDates) || !dateChanged || loading || busy} onClick={() => { setDates({ ...dateDraft }); setPage(1); }}>Apply dates</Button>
        {(dateDraft.from || dateDraft.to || dates.from || dates.to) && <Button type="button" variant="ghost" disabled={classifiedBusy || busy} onClick={clearDates}>Clear dates</Button>}
      </div>
      {invalidDates && <p role="alert" className="text-xs text-destructive">{invalidDates}</p>}
      {(dates.from || dates.to) && <p className="text-xs font-medium">Applied: {dates.from || "Any start date"} – {dates.to || "Any end date"} (inclusive, WIB){dateChanged ? " · Unapplied changes" : ""}</p>}
      <p className="text-xs text-muted-foreground">Imported images use the date they were registered here, not their original upload date.</p>
    </div>}
    {allowClassified && <div className="space-y-3 rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="media-source-category" className="text-sm font-medium">Filter by detected public use</label>
        <select id="media-source-category" className="h-9 min-w-0 max-w-full rounded-md border bg-background px-2 text-sm" value={category} disabled={loading || busy} onChange={e => { if (isMediaCategory(e.target.value)) { setPage(1); setCategory(e.target.value); if (e.target.value === "standard") clearContentSearch(); } }}>
          {MEDIA_CATEGORIES.map(item => <option key={item.value} value={item.value} disabled={contentActive && item.value === "unclassified"}>{item.label}</option>)}
        </select>
        {category !== "standard" && <Button type="button" size="sm" variant="outline" onClick={() => { clearContentSearch(); setCategory("standard"); }}>Standard view</Button>}
      </div>
      <div className="space-y-1.5">
        <label htmlFor="media-content-search" className="text-sm font-medium">Find images by linked content</label>
        <div className="flex flex-wrap gap-2 sm:flex-nowrap">
          <Input id="media-content-search" className="min-w-0 flex-1" placeholder="Product name, SKU, article title, banner, portfolio…" value={contentDraft} maxLength={100} onChange={e => setContentDraft(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); submitContentSearch(); } }} />
          <Button type="button" disabled={loading || busy || contentDraft.trim().length < 2} onClick={submitContentSearch}><Search className="mr-1 h-4 w-4" />Find images</Button>
          {(contentDraft || contentQuery) && <Button type="button" variant="ghost" disabled={loading || busy} onClick={() => { clearContentSearch(); setCategory("standard"); }}>Clear</Button>}
        </div>
        <p className="text-xs text-muted-foreground">Search saved images referenced by matching public-content records, even when the filename is random. Combines with the current file filters. Active/published sources only (where a status exists); exact supported URLs only.</p>
        {contentActive && <p className="break-words text-sm font-medium">Content search: “{contentQuery}”</p>}
      </div>
      {category !== "standard" && <p className="w-full text-xs text-muted-foreground">{contentActive ? "Labels show sources that match this content search only." : "Labels reflect exact matches in supported public sources."} No supported public match does not mean unused. {result?.meta.unsupportedReferences !== undefined && `${result.meta.unsupportedReferences} unsupported source references during scan.`} Scans share the import cooldown; retry after a few seconds if busy.</p>}
    </div>}
    {!picker && <p className="text-xs text-muted-foreground">{archived ? "Archived images remain available at existing URLs." : "Upload public marketing images only. Archiving never removes existing files from Cloudinary."}</p>}
    {loading ? <p role="status" className="py-10 text-center text-sm">Loading media...</p> : error ? <div role="alert" className="space-y-2 rounded-md border p-4"><p>{error}</p><Button type="button" variant="outline" onClick={() => setReload((n) => n + 1)}>Retry</Button></div> : result && result.data.length ? <>
      <p className="text-sm text-muted-foreground">{result.meta.total} images</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {result.data.map((asset) => <AssetCard key={asset.id} asset={asset} canUpdate={permission.update} busy={busy} onUpdate={update} onSelect={onSelect} />)}
      </div>
    </> : <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">{contentActive ? "No library images matched this content and the current filters." : "No images found."}</div>}
    {result && <div className="flex items-center justify-end gap-2">
      <Button type="button" size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((v) => v - 1)}>Previous</Button>
      <span className="text-sm">{page} / {result.meta.totalPages}</span>
      <Button type="button" size="sm" variant="outline" disabled={page >= result.meta.totalPages || loading} onClick={() => setPage((v) => v + 1)}>Next</Button>
    </div>}
  </div>;
}

export function MediaLibraryPicker({ onSelect, label, disabled = false }: { onSelect: (asset: MediaAsset) => void; label?: string; disabled?: boolean }) {
  const permission = useMediaPermissions();
  const [open, setOpen] = useState(false);
  if (permission.status !== "authenticated" || !permission.read) return null;
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button type="button" variant={label ? "outline" : "ghost"} size="sm" disabled={disabled} title="Media Library" aria-label={label || "Choose image from Media Library"}><Images className="h-4 w-4" />{label && <span>{label}</span>}</Button></DialogTrigger>
    <DialogContent className="max-h-[85vh] w-[calc(100%_-_2rem)] overflow-y-auto sm:max-w-5xl">
      <DialogHeader><DialogTitle>Media Library</DialogTitle><DialogDescription>Choose an existing image or upload a new public marketing image.</DialogDescription></DialogHeader>
      {open && <MediaLibraryPanel onSelect={(asset) => { if (!disabled) onSelect(asset); setOpen(false); }} />}
    </DialogContent>
  </Dialog>;
}
