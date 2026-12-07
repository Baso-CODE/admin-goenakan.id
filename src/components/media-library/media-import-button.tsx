"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useApi } from "@/hooks/useApi";
import { Download, Loader2, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { COOLDOWN_MS, IMPORT_SOURCES, REVIEW_WINDOW_MS, eligibleIndices, importBody, previewPath, safeImageUrl, selectable, type ImportRow, type ImportSource, type Preview, type ImportResult } from "./import-ui-policy";

async function readResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(typeof data?.message === "string" ? data.message : `Request failed (${response.status})`);
  if (!data || !Array.isArray(data.data) || !data.meta) throw new Error("Invalid API response. Verify MI3 backend is running.");
  return data as T;
}
function CandidateCard({ row, index, selected, disabled, toggle }: { row: ImportRow; index: number; selected: boolean; disabled: boolean; toggle: () => void }) {
  const canSelect = selectable(row);
  const m = row.metadata;
  const [broken, setBroken] = useState(false);
  return <article className={`min-w-0 overflow-hidden rounded-lg border bg-card ${selected ? "ring-2 ring-primary" : ""}`}>
    <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-muted text-xs text-muted-foreground">
      {canSelect && m && safeImageUrl(m.url) && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={m.url} alt={m.altText || m.originalName} loading="lazy" referrerPolicy="no-referrer" onError={()=>setBroken(true)} className="h-full w-full object-contain" />
      ) : <span>{broken ? "Preview unavailable" : "No eligible preview"}</span>}
    </div>
    <div className="space-y-2 p-3">
      <div className="flex items-start gap-2">
        <input type="checkbox" aria-label={`Select image ${index+1}`} checked={selected} disabled={disabled || !canSelect} onChange={toggle} className="mt-0.5 h-4 w-4 accent-current" />
        <div className="min-w-0 flex-1">
          <p className="break-all text-sm font-medium">{canSelect && m ? m.originalName : `Candidate ${index+1}`}</p>
          <p className="text-xs text-muted-foreground">{row.status === "existing" ? (row.archived ? "Already registered (archived)" : "Already registered") : row.status === "ready" ? "Ready for review" : row.status === "skipped" ? "Not eligible" : "Verification failed"}</p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{row.groups.join(", ")} · {row.references} references</p>
      {canSelect && m && <p className="text-xs text-muted-foreground">{m.width} × {m.height} · {Math.round(m.bytes/1024)} KB · {m.format.toUpperCase()}</p>}
      {row.reason && <p className="break-words text-xs text-muted-foreground">{row.reason.replace(/_/g," ")}</p>}
      {canSelect && m && safeImageUrl(m.url) && <a href={m.url} target="_blank" rel="noopener noreferrer" className="text-xs underline underline-offset-2">Open original for review</a>}
    </div>
  </article>;
}
export function MediaImportButton({ onChanged, disabled = false }: { onChanged: () => void; disabled?: boolean }) {
  const { fetchApi } = useApi();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<ImportSource>("all");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<Preview|null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [reviewed, setReviewed] = useState(false);
  const [expiresAt, setExpiresAt] = useState(0);
  const [busy, setBusy] = useState<"preview"|"import"|null>(null);
  const [cooling, setCooling] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ImportResult|null>(null);
  const [revision, setRevision] = useState(0);
  const lock = useRef(false);
  const cooldownUntil = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>|null>(null);
  useEffect(()=>()=>{ if(timer.current) clearTimeout(timer.current); },[]);
  useEffect(()=>{
    if(!expiresAt) return;
    const expiry = setTimeout(()=>{setExpired(true);setReviewed(false);},Math.max(0,expiresAt-Date.now()));
    return ()=>clearTimeout(expiry);
  },[expiresAt]);
  const rows = preview?.data ?? [];
  const eligible = eligibleIndices(rows);
  const controlsDisabled = Boolean(busy) || cooling || disabled;
  function invalidate() { setPreview(null); setSelected([]); setReviewed(false); setExpiresAt(0); setExpired(false); }
  function changeOpen(next: boolean) {
    if(lock.current) return;
    if(!next) { invalidate();setResult(null);setError(""); }
    setOpen(next);
  }
  function begin(kind: "preview"|"import") {
    if(lock.current || disabled || Date.now()<cooldownUntil.current) return false;
    lock.current=true;setBusy(kind);setError("");return true;
  }
  function finish() {
    cooldownUntil.current=Date.now()+COOLDOWN_MS;
    lock.current=false;setBusy(null);setCooling(true);
    if(timer.current) clearTimeout(timer.current);
    timer.current=setTimeout(()=>setCooling(false),COOLDOWN_MS);
  }
  async function scan(page: number, search: string) {
    if(!begin("preview")) return;
    const started=Date.now();
    invalidate();setResult(null);setQuery(search.trim());
    try {
      const data=await readResponse<Preview>(await fetchApi(previewPath(source,page,search),{method:"GET"}));
      if(data.data.length>5 || !Number.isInteger(data.meta.page) || !Number.isInteger(data.meta.totalPages)) throw new Error("Invalid preview pagination");
      setPreview(data);setExpiresAt(started+REVIEW_WINDOW_MS);setRevision(v=>v+1);
    } catch(err) {setError(err instanceof Error?err.message:"Preview failed");}
    finally{finish();}
  }
  function toggle(index:number) {
    if(lock.current || expired || !eligible.includes(index))return;
    setSelected(old=>old.includes(index)?old.filter(i=>i!==index):[...old,index]);setReviewed(false);
  }
  async function apply() {
    if(lock.current || disabled || cooling)return;
    let body: ReturnType<typeof importBody>;
    try{body=importBody(rows,selected,reviewed,expiresAt);}catch(err){setError(err instanceof Error?err.message:"Invalid selection");return;}
    if(!begin("import"))return;
    setResult(null);
    try {
      const data=await readResponse<ImportResult>(await fetchApi("/admin/media-library/import/selected",{method:"POST",body:JSON.stringify(body)}));
      setResult(data);
    }catch(err){setError((err instanceof Error?err.message:"Import failed")+". Refresh the library and run a new preview before retrying. A network error does not prove that no record was inserted.");}
    finally {invalidate();onChanged();finish();}
  }
  return <Dialog open={open} onOpenChange={changeOpen}>
    <DialogTrigger asChild><Button type="button" variant="outline" disabled={disabled}><Download className="mr-2 h-4 w-4"/>Import Existing Media</Button></DialogTrigger>
    <DialogContent className="max-h-[85vh] w-[calc(100%_-_2rem)] overflow-y-auto sm:max-w-5xl" onEscapeKeyDown={e=>{if(lock.current)e.preventDefault();}} onInteractOutside={e=>{if(lock.current)e.preventDefault();}}>
      <DialogHeader><DialogTitle>Import Existing Media</DialogTitle><DialogDescription>Review public website images and register their existing metadata. No re-upload, overwrite or physical deletion.</DialogDescription></DialogHeader>
      <div className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-[220px_1fr_auto] sm:items-end">
          <div className="space-y-1"><label htmlFor="media-import-source" className="text-sm font-medium">Source</label><select id="media-import-source" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={source} disabled={controlsDisabled} onChange={e=>{setSource(e.target.value as ImportSource);invalidate();setResult(null);setError("");}}>{IMPORT_SOURCES.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select></div>
          <div className="space-y-1"><label htmlFor="media-import-search" className="text-sm font-medium">Search</label><Input id="media-import-search" placeholder="Public ID or alt text" value={draft} maxLength={100} disabled={controlsDisabled} onChange={e=>{setDraft(e.target.value);invalidate();setResult(null);}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void scan(1,draft);}}}/></div>
          <Button type="button" disabled={controlsDisabled} onClick={()=>void scan(1,draft)}><Search className="mr-2 h-4 w-4"/>Scan images</Button>
        </div>
        {busy && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin"/>{busy==="preview"?"Scanning existing references…":"Revalidating and importing selected metadata…"}</p>}
        {!busy && cooling && <p role="status" className="text-xs text-muted-foreground">Please allow a short cooldown between requests.</p>}
        {error && <p role="alert" className="rounded-md border border-destructive/50 p-3 text-sm text-destructive">{error}</p>}
        {result && <section role="status" className="space-y-2 rounded-md border p-3"><p className="font-medium">Import result</p><p className="text-sm">{result.meta.imported} imported · {result.meta.existing} already registered · {result.meta.skipped} skipped</p>{result.data.map(item=><p className="text-xs text-muted-foreground" key={item.index}>Selection {item.index+1}: {item.status}{item.reason?` — ${item.reason}`:""}</p>)}<p className="text-xs text-muted-foreground">Run a fresh scan before another import.</p></section>}
        {!preview && !busy && !result && !error && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Choose a source and click Scan images. No automatic scan or import.</p>}
        {preview && <>
          <div className="rounded-md border p-3 text-sm"><p>{preview.meta.totalCandidates} candidates · Page {preview.meta.page} of {preview.meta.totalPages}</p><p className="text-xs text-muted-foreground">This page: {preview.meta.ready} ready, {preview.meta.existing} existing, {preview.meta.skipped} skipped, {preview.meta.errors} errors.</p>{preview.meta.unsupportedReferences>0 && <p className="mt-1 text-xs text-muted-foreground">{preview.meta.unsupportedReferences} unsupported references across the scan; not a count of unique missing images.</p>}</div>
          {expired && <p role="alert" className="text-sm text-destructive">Preview expired. Scan again before importing.</p>}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={eligible.length>0&&eligible.every(i=>selected.includes(i))} disabled={controlsDisabled||expired||!eligible.length} onChange={e=>{setSelected(e.target.checked?eligible:[]);setReviewed(false);}}/>Select all eligible on this page (max 5)</label>
          {rows.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map((row,index)=><CandidateCard key={`${revision}-${index}`} row={row} index={index} selected={selected.includes(index)} disabled={controlsDisabled||expired} toggle={()=>toggle(index)}/>)}</div>:<p className="rounded-md border border-dashed p-5 text-sm text-muted-foreground">No candidates on this page.</p>}
          <div className="flex items-center justify-end gap-2"><Button type="button" size="sm" variant="outline" disabled={controlsDisabled||preview.meta.page<=1} onClick={()=>void scan(preview.meta.page-1,query)}>Previous</Button><span className="text-sm">{preview.meta.page} / {preview.meta.totalPages}</span><Button type="button" size="sm" variant="outline" disabled={controlsDisabled||!preview.meta.hasNext} onClick={()=>void scan(preview.meta.page+1,query)}>Next</Button></div>
          <div className="space-y-3 rounded-md border p-3"><p className="text-sm font-medium">{selected.length} selected</p><label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={reviewed} disabled={controlsDisabled||expired||!selected.length} onChange={e=>setReviewed(e.target.checked)}/><span>I have reviewed every selected image and confirm it may be reused publicly. I understand only metadata is registered.</span></label><Button type="button" disabled={controlsDisabled||expired||!selected.length||!reviewed} onClick={()=>void apply()}>Import {selected.length} selected image{selected.length===1?"":"s"}</Button></div>
        </>}
      </div>
    </DialogContent>
  </Dialog>;
}
