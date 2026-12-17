'use client';
import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/useApi';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2, Search, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

type Usage = {
  assetId: string; archived: boolean; scannedAt: string; scannedSources: number; expectedSources: number;
  complete: boolean; status: 'INCOMPLETE' | 'REFERENCES_DETECTED' | 'NO_REFERENCES_DETECTED';
  matchingRecords: number; countIsLowerBound: boolean; orphanCandidate: boolean; physicalDeletionAllowed: false;
  matches: { model: string; records: number; capped: boolean; details?: { id: string; name: string; route: string; position: string }[]; detailsUnavailable?: boolean }[];
};
export function MediaUsageButton({ asset }: { asset: { id: string; originalName: string; archivedAt: string | null } }) {
  const { data: session, status } = useSession();
  const { fetchApi } = useApi();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Usage | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    request.current?.abort(); request.current = null;
    setBusy(false); setResult(null); setError('');
  }, [asset.id, asset.archivedAt]);
  function close() {
    request.current?.abort(); request.current = null;
    setOpen(false); setBusy(false); setResult(null); setError('');
  }
  async function scan() {
    if (request.current) return;
    const controller = new AbortController(); request.current = controller;
    setBusy(true); setError(''); setResult(null);
    try {
      const res = await fetchApi(`/admin/media-library/${encodeURIComponent(asset.id)}/usage`, { signal: controller.signal, cache: 'no-store' });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.message || 'Unable to inspect usage');
      if (payload?.data?.assetId !== asset.id || !Array.isArray(payload?.data?.matches)) throw new Error('Invalid usage response');
      if (!controller.signal.aborted) setResult(payload.data as Usage);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Usage scan failed');
    } finally {
      if (request.current === controller) { request.current = null; setBusy(false); }
    }
  }
  // Usage includes internal module counts. Other media roles retain their existing permissions.
  if (status !== 'authenticated' || session?.user?.role !== 'SUPER_ADMIN') return null;
  return <>
    <Button type="button" variant="outline" size="sm" onClick={() => { setOpen(true); void scan(); }}><Search className="mr-1 h-4 w-4" />Where used</Button>
    <Dialog open={open} onOpenChange={next => { if (!next) close(); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Media usage details</DialogTitle><DialogDescription className="break-all">{asset.originalName}</DialogDescription></DialogHeader>
        <p className="text-sm text-muted-foreground">Matching saved references, including draft and inactive records. Editorial records show title and an edit link; private modules show counts only.</p>
        <Button type="button" disabled={busy} onClick={() => void scan()}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{busy ? 'Scanning references…' : result ? 'Scan again' : 'Scan usage'}</Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {result && <div className="space-y-3" aria-live="polite">
          <div className="rounded-md border p-3 space-y-1">
            <p className="text-sm font-semibold">{!result.complete ? 'Incomplete scan' : result.matchingRecords ? 'References detected' : 'No references detected'}</p>
            <p className="text-2xl font-semibold tabular-nums">{result.countIsLowerBound ? '≥ ' : ''}{result.matchingRecords}</p>
            <p className="text-xs text-muted-foreground">Matching records · {result.scannedSources}/{result.expectedSources} sources scanned</p>
            <p className="text-xs text-muted-foreground">Checked: {new Date(result.scannedAt).toLocaleString()}</p>
          </div>
          {!result.complete && <p role="alert" className="text-sm text-amber-700 dark:text-amber-400">Scan stopped before all sources could be checked. Retry during a low-traffic period. No orphan conclusion can be made.</p>}
          {result.matches.map(m => <div key={m.model} className="space-y-2 rounded-md border p-3 text-sm">
            <div className="flex justify-between gap-3 font-medium"><span>{m.model.replace(/([a-z])([A-Z])/g, '$1 $2')}</span><span className="tabular-nums">{m.records}{m.capped ? '+' : ''} records</span></div>
            {m.details?.map(record => <div key={record.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-2"><div className="min-w-0 flex-1"><p className="break-words">{record.name}</p><p className="text-xs text-muted-foreground">{record.position}</p></div>{record.route.startsWith('/super-admin/') || record.route.startsWith('/admin-article/') ? <Button asChild size="sm" variant="outline"><Link href={record.route}>Open record</Link></Button> : null}</div>)}
            {m.detailsUnavailable ? <p className="text-xs text-muted-foreground">Record details unavailable; reference count is still reported.</p> : m.details && m.records > m.details.length ? <p className="text-xs text-muted-foreground">Up to 10 matching editorial records shown; multiple images may belong to the same item.</p> : null}
          </div>)}
          {result.orphanCandidate && <p className="text-sm font-medium">Archived orphan candidate — review only.</p>}
        </div>}
        <div className="flex items-start gap-2 rounded-md border p-3"><ShieldCheck className="h-5 w-5 shrink-0" /><p className="text-xs text-muted-foreground">Physical deletion is disabled. Even a complete zero-result scan cannot establish safety: external links, exported PDFs, sent emails, URL variants and concurrent changes may not be visible.</p></div>
      </DialogContent>
    </Dialog>
  </>;
}
