"use client";

import { Button } from "@/components/ui/button";
import { MediaUsageButton } from "./media-usage-button";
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
  archivedAt: string | null; createdAt: string;
};
type MediaList = { data: MediaAsset[]; meta: { page: number; total: number; totalPages: number } };
const ENDPOINT = "/admin/media-library";

function useMediaPermissions() {
  const { data: session, status } = useSession();
  const permissions = session?.user?.permissions ?? [];
  const isSuperAdmin = session?.user?.role === "SUPER_ADMIN";
  const allowed = (action: string) => isSuperAdmin || permissions.includes(`${action}_media_asset`);
  return { status, read: allowed("read"), create: allowed("create"), update: allowed("update") };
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
      <p className="text-xs text-muted-foreground">{asset.width} × {asset.height} · {Math.max(1, Math.round(asset.bytes / 1024))} KB · {asset.format.toUpperCase()}</p>
      {onSelect ? <Button type="button" className="w-full" onClick={() => onSelect(asset)}>Use image</Button> : <>
        {canUpdate && <div className="space-y-1">
          <label className="text-xs" htmlFor={`alt-${asset.id}`}>Alt text</label>
          <Input id={`alt-${asset.id}`} value={alt} maxLength={255} onChange={(e) => setAlt(e.target.value)} />
          <Button type="button" size="sm" variant="outline" disabled={busy || alt.trim() === (asset.altText ?? "")} onClick={() => void onUpdate(asset.id, { altText: alt })}>Save alt text</Button>
        </div>}
        <div className="flex flex-wrap gap-2">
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
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<MediaList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const picker = Boolean(onSelect);

  useEffect(() => {
    if (permission.status !== "authenticated" || !permission.read) return;
    const controller = new AbortController();
    setLoading(true); setError(""); setResult(null);
    const params = new URLSearchParams({ page: String(page), limit: "24", q: query, status: !picker && archived ? "archived" : "active" });
    void (async () => {
      try {
        const data = await getData<MediaList>(await fetchApi(`${ENDPOINT}?${params}`, { signal: controller.signal, cache: "no-store" }));
        if (!controller.signal.aborted) {
          if (page > data.meta.totalPages) setPage(data.meta.totalPages);
          else setResult(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to load media");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [permission.status, permission.read, fetchApi, page, query, archived, picker, reload]);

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
      setArchived(false); setDraft(""); setQuery(""); setPage(1); setReload((n) => n + 1);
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
        <Input aria-label="Search media" placeholder="Search filename or alt text" value={draft} maxLength={100} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setPage(1); setQuery(draft.trim()); } }} />
        <Button type="button" variant="outline" onClick={() => { setPage(1); setQuery(draft.trim()); }}><Search className="mr-1 h-4 w-4" />Search</Button>
      </div>
      {!picker && <Button type="button" variant="outline" onClick={() => { setArchived((v) => !v); setPage(1); }}>{archived ? "Show active" : "Show archived"}</Button>}
      {permission.create && <>
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void uploadFile(file); }} />
        <Button type="button" disabled={busy} onClick={() => fileInput.current?.click()}><Upload className="mr-2 h-4 w-4" />{busy ? "Processing..." : "Upload image"}</Button>
      </>}
    </div>
    {!picker && <p className="text-xs text-muted-foreground">{archived ? "Archived images remain available at existing URLs." : "Upload public marketing images only. Archiving never removes existing files from Cloudinary."}</p>}
    {loading ? <p role="status" className="py-10 text-center text-sm">Loading media...</p> : error ? <div role="alert" className="space-y-2 rounded-md border p-4"><p>{error}</p><Button type="button" variant="outline" onClick={() => setReload((n) => n + 1)}>Retry</Button></div> : result && result.data.length ? <>
      <p className="text-sm text-muted-foreground">{result.meta.total} images</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {result.data.map((asset) => <AssetCard key={asset.id} asset={asset} canUpdate={permission.update} busy={busy} onUpdate={update} onSelect={onSelect} />)}
      </div>
    </> : <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">No images found.</div>}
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
