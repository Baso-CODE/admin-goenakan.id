"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useApi } from "@/hooks/useApi";
import type { Product } from "@/app/(dashboard)/super-admin/orders/types/order.types";

export type PotentialProduct = {
  id: string; name: string; sku: string; uom: string; categoryId: string;
  category: { id: string; name_id: string };
};

export function asOrderPotentialProduct(p: PotentialProduct): Product {
  return { id: p.id, name: p.name, sku: p.sku, uom: p.uom,
    category: { id: p.categoryId, name: p.category.name_id }, basePrice: 0,
    isPotential: true, isCustom: false, stock: 0, availableAttributes: [], productVariants: [], priceTiers: [] };
}

export function PotentialProductPicker({ module, onPick }: { module: "quotations" | "orders"; onPick: (p: PotentialProduct) => void }) {
  const { fetchApi } = useApi();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [items, setItems] = useState<PotentialProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setState("loading"); setItems([]);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ search, page: String(page) });
        const res = await fetchApi("/" + module + "/potential-products?" + params, { signal: controller.signal });
        if (!res.ok) throw new Error("Failed to load");
        const result = await res.json();
        if (controller.signal.aborted) return;
        if (!Array.isArray(result.items) || !Number.isSafeInteger(result.total)) throw new Error("Invalid response");
        setItems(result.items); setTotal(result.total); setState("ready");
      } catch {
        if (!controller.signal.aborted) setState("error");
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, search, page, retry, module, fetchApi]);
  return (
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (value) { setSearch(""); setPage(1); setState("loading"); } }}>
      <DialogTrigger asChild><Button type="button" variant="outline" size="sm" className="w-full whitespace-normal h-auto min-h-8">Cari Potential Product</Button></DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>Potential Product</DialogTitle><DialogDescription>Produk internal, tidak dipublikasikan ke website. Harga diisi pada transaksi.</DialogDescription></DialogHeader>
        <Input aria-label="Cari Potential Product" placeholder="Cari nama atau SKU..." value={search} maxLength={191} onChange={(e) => { setState("loading"); setSearch(e.target.value); setPage(1); }} />
        <div className="max-h-[50vh] min-h-20 overflow-y-auto space-y-2" aria-live="polite">
          {state === "loading" ? <p className="text-sm text-muted-foreground">Memuat produk...</p>
            : state === "error" ? <div className="space-y-2"><p className="text-sm text-destructive">Gagal memuat Potential Product.</p><Button type="button" variant="outline" size="sm" onClick={() => setRetry((v) => v + 1)}>Coba lagi</Button></div>
            : !items.length ? <p className="text-sm text-muted-foreground">Tidak ada produk yang sesuai.</p>
            : items.map((p) => <button key={p.id} type="button" className="block w-full rounded-md border p-3 text-left hover:bg-muted focus-visible:ring-2" onClick={() => { onPick(p); setOpen(false); }}>
              <span className="block break-words font-medium text-sm">{p.name}</span><span className="block text-xs text-muted-foreground">{p.category.name_id} · {p.uom}</span>
            </button>)}
        </div>
        {state === "ready" && <div className="flex items-center justify-between gap-2">
          <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => { setState("loading"); setPage((p) => p - 1); }}>Sebelumnya</Button>
          <span className="text-xs">{page} / {Math.max(1, Math.ceil(total / 20))}</span>
          <Button type="button" variant="outline" size="sm" disabled={page * 20 >= total} onClick={() => { setState("loading"); setPage((p) => p + 1); }}>Berikutnya</Button>
        </div>}
      </DialogContent>
    </Dialog>
  );
}

export function PotentialQuotationFields({ name, categoryId, selectedId, onNameChange, onCategoryChange, onPick }: {
  name: string; categoryId?: string; selectedId?: string;
  onNameChange: (name: string) => void; onCategoryChange: (id: string) => void; onPick: (p: PotentialProduct) => void;
}) {
  const { fetchApi } = useApi();
  const [categories, setCategories] = useState<{ id: string; name_id: string }[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    (async () => {
      try {
        const res = await fetchApi("/quotations/potential-products/categories", { signal: controller.signal });
        if (!res.ok) throw new Error("Failed to load");
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error("Invalid response");
        if (!controller.signal.aborted) { setCategories(data); setState("ready"); }
      } catch { if (!controller.signal.aborted) setState("error"); }
    })();
    return () => controller.abort();
  }, [fetchApi, retry]);
  return <div className="space-y-2">
    <Input aria-label="Nama produk manual" placeholder="Nama barang/jasa manual..." value={name} maxLength={191} onChange={(e) => onNameChange(e.target.value)} />
    <label className="block text-xs font-medium">Kategori Potential Product
      <select className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm" value={categoryId || ""} disabled={state !== "ready"} onChange={(e) => onCategoryChange(e.target.value)}>
        <option value="">{state === "loading" ? "Memuat kategori..." : "Pilih kategori"}</option>
        {categoryId && !categories.some((c) => c.id === categoryId) && <option value={categoryId}>Kategori tersimpan (tidak aktif / belum dimuat)</option>}
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name_id}</option>)}
      </select>
    </label>
    {state === "error" && <Button type="button" variant="outline" size="sm" onClick={() => setRetry((v) => v + 1)}>Muat ulang kategori</Button>}
    <PotentialProductPicker module="quotations" onPick={onPick} />
    <p className="text-xs text-muted-foreground">{selectedId ? "Potential Product tersimpan dipilih." : "Disimpan sebagai produk internal saat quotation berhasil disimpan."}</p>
  </div>;
}
