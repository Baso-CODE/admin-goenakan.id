"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { MediaLibraryPicker } from "@/components/media-library/media-library";
import { useSession } from "next-auth/react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useApi } from "@/hooks/useApi";
import { Loader2, Mail, Users, ChevronLeft, ChevronRight } from "lucide-react";
import { contentFrom, emptyContent, endpointFor, responseData, type ContentInput, type ContentList, type ContentRecord, type Kind, type Locale } from "../types";

type ImagePreview = { url: string; altText: string } | null;
function previewFrom(record: ContentRecord | null): ImagePreview {
  return record?.imageUrl ? { url: record.imageUrl, altText: record.imageAltText ?? "" } : null;
}
function EmailPreview({ value, image }: { value: ContentInput; image: ImagePreview }) {
  const en = value.locale === "en";
  return <div className="space-y-3">
    <div className="rounded-md border bg-background p-3 text-sm space-y-1 break-words">
      <p><span className="text-muted-foreground">From:</span> Goenakan Indonesia</p>
      <p><span className="text-muted-foreground">Subject:</span> {value.subject || "—"}</p>
      <p className="text-xs text-muted-foreground">{value.preheader || "No preheader"}</p>
    </div>
    <div className="bg-[#f5f3ef] p-3 sm:p-5 rounded-md text-stone-900">
      <div className="mx-auto max-w-[560px] bg-white border border-stone-200">
        <div className="border-b border-stone-200 px-5 py-5 font-semibold tracking-[0.18em] text-sm">GOENAKAN</div>
        <div className="space-y-5 px-5 py-7">
          <h3 className="font-serif text-2xl leading-tight break-words">{value.subject || (en ? "Your email subject" : "Judul email Anda")}</h3>
          {image && <img src={image.url} alt={image.altText} className="block w-full h-auto rounded-sm" />}
          <p className="whitespace-pre-wrap break-words text-sm leading-7 text-stone-600">{value.body || (en ? "Your email content appears here." : "Isi email akan tampil di sini.")}</p>
          {value.ctaLabel && <div className="inline-block max-w-full break-words bg-[#3d342b] px-5 py-3 text-sm text-white">{value.ctaLabel}</div>}
          {value.ctaUrl && <p className="break-all text-xs text-stone-500">CTA: {value.ctaUrl}</p>}
        </div>
        <div className="border-t border-stone-200 bg-stone-50 px-5 py-4 text-xs leading-6 text-stone-500">
          {en ? "You receive this email because you confirmed your subscription." : "Anda menerima email ini karena telah mengonfirmasi langganan."}
          <br />Goenakan Indonesia<br /><span className="underline">{en ? "Unsubscribe" : "Berhenti berlangganan"}</span>
        </div>
      </div>
    </div>
    <p className="text-xs text-muted-foreground">Layout preview only. Links are inactive. External images may be blocked by the recipient’s email client.</p>
  </div>;
}

function TemplatePicker({ locale, onSelect }: { locale: Locale; onSelect: (item: ContentRecord) => void }) {
  const { fetchApi } = useApi();
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ContentList | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    setResult(null); setError("");
    void (async () => {
      try {
        const res = await fetchApi(`${endpointFor("template")}?page=${page}&take=10&locale=${locale}`, { signal: controller.signal, cache: "no-store" });
        const data = await responseData<ContentList>(res);
        if (live) setResult(data);
      } catch (err) { if (live) setError(err instanceof Error ? err.message : "Unable to load templates."); }
    })();
    return () => { live = false; controller.abort(); };
  }, [fetchApi, locale, page]);
  return <div className="space-y-2 rounded-md border p-3">
    <p className="text-sm font-medium">Copy from saved template</p>
    <p className="text-xs text-muted-foreground">Copies the content into this draft; the original template is not linked or changed.</p>
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : !result ? <p className="text-sm text-muted-foreground">Loading templates…</p> : <>
      {result.data.length === 0 ? <p className="text-sm text-muted-foreground">No templates for this language.</p> : result.data.map(item => <Button key={item.id} variant="outline" className="w-full justify-start h-auto whitespace-normal text-left" type="button" onClick={() => onSelect(item)}>{item.name}</Button>)}
      <div className="flex items-center justify-between"><Button type="button" variant="ghost" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}><ChevronLeft className="size-4"/> Previous</Button><span className="text-xs">Page {page}</span><Button type="button" variant="ghost" size="sm" disabled={!result.meta.hasNext} onClick={() => setPage(p => p + 1)}>Next <ChevronRight className="size-4"/></Button></div>
    </>}
  </div>;
}

export default function ContentEditor({ kind, record, editable, canReadTemplate, onClose, onSave }: { kind: Kind; record: ContentRecord | null; editable: boolean; canReadTemplate: boolean; onClose: () => void; onSave: (value: ContentInput, record: ContentRecord | null) => Promise<void> }) {
  const { fetchApi } = useApi();
  const [value, setValue] = useState<ContentInput>(() => record ? contentFrom(record) : { ...emptyContent });
  const { data: session } = useSession();
  const canReadMedia = session?.user?.role === "SUPER_ADMIN" || (session?.user?.permissions ?? []).includes("read_media_asset");
  const [image, setImage] = useState<ImagePreview>(() => previewFrom(record));
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [showTemplates, setShowTemplates] = useState(false);
  const [audience, setAudience] = useState<{ eligible: number; calculatedAt: string } | null>(null);
  const [audienceError, setAudienceError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (kind !== "campaign") return;
    const controller = new AbortController(); let live = true;
    setAudience(null); setAudienceError("");
    void (async () => {
      try {
        const res = await fetchApi(`${endpointFor("campaign")}/audience?locale=${value.locale}`, { signal: controller.signal, cache: "no-store" });
        const result = await responseData<{ data: { eligible: number; calculatedAt: string } }>(res);
        if (live) setAudience(result.data);
      } catch { if (live) setAudienceError("Audience estimate unavailable."); }
    })();
    return () => { live = false; controller.abort(); };
  }, [kind, value.locale, refresh, fetchApi]);
  const setField = <K extends keyof ContentInput>(key: K, next: ContentInput[K]) => setValue(prev => ({ ...prev, [key]: next }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!editable || lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try { await onSave(value, record); onClose(); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to save."); }
    finally { lock.current = false; setBusy(false); }
  }
  const fields = [{ key: "name", label: "Internal name", max: 120, required: true }, { key: "subject", label: "Email subject", max: 180, required: true }, { key: "preheader", label: "Preheader", max: 200, required: false }, { key: "ctaLabel", label: "CTA label (optional)", max: 80, required: false }, { key: "ctaUrl", label: "CTA HTTPS URL (optional)", max: 1000, required: false }] as const;
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-5xl">
      <DialogHeader><DialogTitle>{editable ? record ? "Edit" : "Create" : "View"} {kind === "campaign" ? "Email Campaign" : "Email Template"}</DialogTitle><DialogDescription>Prepare email content without sending it to subscribers.</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="min-w-0 space-y-4">
            <div className="space-y-2"><Label htmlFor="campaign-locale">Language{kind === "campaign" ? " & audience" : ""}</Label><Select value={value.locale} disabled={!editable || busy} onValueChange={v => { setField("locale", v as Locale); setShowTemplates(false); }}><SelectTrigger id="campaign-locale" className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="id">Indonesia</SelectItem><SelectItem value="en">English</SelectItem></SelectContent></Select></div>
            {kind === "campaign" && <Card className="py-3 gap-2"><CardContent className="px-3 space-y-2"><div className="flex items-center gap-2 text-sm font-medium"><Users className="size-4"/> Estimated eligible recipients</div><p className="text-2xl font-semibold tabular-nums">{audience ? audience.eligible.toLocaleString("id-ID") : "—"}</p><p className="text-xs text-muted-foreground">Confirmed subscribers in this language with an unsubscribe token. Not a frozen sending list.</p>{audienceError && <p role="alert" className="text-xs text-destructive">{audienceError}</p>}<Button type="button" size="sm" variant="outline" onClick={() => setRefresh(n => n+1)}>Refresh estimate</Button></CardContent></Card>}
            {kind === "campaign" && !record && editable && canReadTemplate && <><Button type="button" variant="outline" disabled={busy} onClick={() => setShowTemplates(v => !v)}>{showTemplates ? "Close templates" : "Use a template"}</Button>{showTemplates && <TemplatePicker key={value.locale} locale={value.locale} onSelect={item => {
              if (item.imageMediaAssetId && !canReadMedia) { setError("This template contains a Media Library image. Media read permission is required to copy it."); return; }
              setValue({ ...contentFrom(item), name: `${item.name.slice(0, 110)} - copy`, imageMediaAssetId: item.imageMediaAssetId ?? undefined });
              setImage(previewFrom(item)); setError(""); setShowTemplates(false);
            }}/>}</>}
            {fields.slice(0,3).map(field => <div key={field.key} className="space-y-2"><Label htmlFor={`campaign-${field.key}`}>{field.label}</Label><Input id={`campaign-${field.key}`} value={value[field.key]} required={field.required} maxLength={field.max} disabled={!editable || busy} onChange={e => setField(field.key,e.target.value)}/></div>)}
            <div className="space-y-2"><Label htmlFor="campaign-body">Email content</Label><Textarea id="campaign-body" value={value.body} required maxLength={15000} rows={8} className="min-h-36" disabled={!editable || busy} onChange={e => setField("body",e.target.value)}/><p className="text-xs text-muted-foreground">Plain text, paragraphs and line breaks. {value.body.length}/15,000</p></div>
            <div className="space-y-2 rounded-md border p-3">
              <Label>Marketing image (optional)</Label>
              {image && <img src={image.url} alt={image.altText} className="max-h-48 w-full object-contain rounded-md bg-muted" />}
              {editable && canReadMedia && <div className="flex flex-wrap gap-2">
                <MediaLibraryPicker label="Choose from Media Library" disabled={busy} onSelect={asset => { setField("imageMediaAssetId", asset.id); setImage({ url: asset.url, altText: asset.altText ?? "" }); }} />
                {image && <Button type="button" variant="outline" disabled={busy} onClick={() => { setField("imageMediaAssetId", null); setImage(null); }}>Remove image</Button>}
                {value.imageMediaAssetId !== undefined && <Button type="button" variant="ghost" disabled={busy} onClick={() => { setField("imageMediaAssetId", undefined); setImage(previewFrom(record)); }}>Undo image change</Button>}
              </div>}
              <p className="text-xs text-muted-foreground">Public marketing images only. Existing emails retain their saved URL and alt text; recipients may disable remote images.</p>
            </div>
            {fields.slice(3).map(field => <div key={field.key} className="space-y-2"><Label htmlFor={`campaign-${field.key}`}>{field.label}</Label><Input id={`campaign-${field.key}`} value={value[field.key]} maxLength={field.max} disabled={!editable || busy} onChange={e => setField(field.key,e.target.value)}/></div>)}
          </div>
          <Card className="min-w-0 self-start"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Mail className="size-4"/> Live Email Preview</CardTitle></CardHeader><CardContent><EmailPreview value={value} image={image}/></CardContent></Card>
        </div>
        {error && <p role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}
        <DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={onClose}>{editable ? "Cancel" : "Close"}</Button>{editable && <Button type="submit" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin"/>}{kind === "campaign" ? "Save Draft" : "Save Template"}</Button>}</DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
