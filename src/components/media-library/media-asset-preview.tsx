"use client";

import { useState } from "react";
import { Copy, ExternalLink, Eye } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { MediaAsset } from "./media-library";
import { safeImageUrl } from "./import-ui-policy";
import { groupLabels } from "./media-category-policy";
import { formatLibraryDate, formatMediaBytes, libraryOriginLabel } from "./media-display-policy";

async function copyMetadata(value: string, label: string) {
  try { await navigator.clipboard.writeText(value); toast.success(`${label} copied`); }
  catch { toast.error(`Unable to copy ${label.toLowerCase()}`); }
}

export function MediaAssetPreview({ asset }: { asset: MediaAsset }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const safe = safeImageUrl(asset.url);
  const storageId = asset.publicId;
  const metadata = [
    ["File name", asset.originalName], ["Format", asset.format.toUpperCase()],
    ["Dimensions", `${asset.width} × ${asset.height} px`], ["File size", formatMediaBytes(asset.bytes)],
    ["Library origin", libraryOriginLabel(asset.origin)], ["Registered", formatLibraryDate(asset.createdAt, true)],
    ["Status", asset.archivedAt ? "Archived" : "Active"], ...(asset.archivedAt ? [["Archived on", formatLibraryDate(asset.archivedAt, true)]] : []),
    ["Alt text", asset.altText || "—"], ["Storage ID", asset.publicId || "—"],
  ];
  return <Dialog open={open} onOpenChange={next => { setOpen(next); if (next) setFailed(false); }}>
    <DialogTrigger asChild><Button type="button" size="sm" variant="outline"><Eye className="mr-1 h-3.5 w-3.5" />Preview</Button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] overflow-y-auto sm:max-w-4xl">
      <DialogHeader><DialogTitle>Image preview</DialogTitle><DialogDescription className="break-all">{asset.originalName}</DialogDescription></DialogHeader>
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <div className="flex min-h-40 items-center justify-center overflow-hidden rounded-md border bg-muted p-2">
          {open && safe && !failed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={asset.url} alt={asset.altText || asset.originalName} className="max-h-[55dvh] max-w-full object-contain" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
          ) : <p className="p-4 text-center text-sm text-muted-foreground">{safe ? "Image preview unavailable." : "Original URL does not match the supported Cloudinary image format."}</p>}
        </div>
        <div className="min-w-0 space-y-3">
          <dl className="divide-y rounded-md border px-3">
            {metadata.map(([label, value]) => <div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-2 py-2 text-sm"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 break-words text-right font-medium">{value}</dd></div>)}
          </dl>
          {asset.groups && <p className="break-words text-xs text-muted-foreground">Detected source labels: {groupLabels(asset.groups)?.join(", ")}. Labels reflect only the current scan, not a complete usage audit.</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {safe && <Button asChild size="sm" variant="outline"><a href={asset.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" />Open original</a></Button>}
        <Button type="button" size="sm" variant="outline" onClick={() => void copyMetadata(asset.url, "Image URL")}><Copy className="h-4 w-4" />Copy URL</Button>
        {storageId && <Button type="button" size="sm" variant="outline" onClick={() => void copyMetadata(storageId, "Storage ID")}><Copy className="h-4 w-4" />Copy storage ID</Button>}
      </div>
      <p className="text-xs text-muted-foreground">Registered date is when the asset entered Media Library, not the original creation or upload date for imported images.</p>
    </DialogContent>
  </Dialog>;
}
