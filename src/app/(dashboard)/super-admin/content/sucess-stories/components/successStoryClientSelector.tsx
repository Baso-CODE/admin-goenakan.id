"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { FormControl, FormDescription } from "@/components/ui/form";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Check, ChevronsUpDown, Loader2, X } from "lucide-react";
import { useEffect, useMemo, useState, type Ref } from "react";
import {
  CLIENT_SELECTION_LIMIT,
  clientLabelIndex,
  describeClient,
  duplicateClientNames,
  filterClientOptions,
  removeClientId,
  toggleClientId,
  type ClientData,
} from "./successStoryClients";

type Props = {
  value: string[];
  onChange: (ids: string[]) => void;
  onBlur: () => void;
  triggerRef: Ref<HTMLButtonElement>;
  options: ClientData[];
  initialClients?: ClientData[];
  loading: boolean;
  loadError: boolean;
  onRetry: () => void;
  disabled: boolean;
};

export default function SuccessStoryClientSelector({
  value, onChange, onBlur, triggerRef, options, initialClients = [],
  loading, loadError, onRetry, disabled,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const labels = useMemo(() => clientLabelIndex(initialClients, options), [initialClients, options]);
  const duplicates = useMemo(() => duplicateClientNames(labels), [labels]);
  const visible = useMemo(() => filterClientOptions(options, query), [options, query]);
  const selected = new Set(value);
  const canChoose = !disabled && !loading && !loadError;
  const atLimit = value.length >= CLIENT_SELECTION_LIMIT;

  useEffect(() => {
    if (!canChoose) {
      setOpen(false);
      setQuery("");
    }
  }, [canChoose]);

  const changeOpen = (next: boolean) => {
    if (next && !canChoose) return;
    setOpen(next);
    if (!next) {
      setQuery("");
      onBlur();
    }
  };

  return (
    <div className="min-w-0 space-y-2">
      <Popover open={open && canChoose} onOpenChange={changeOpen}>
        <PopoverTrigger asChild>
          <FormControl>
            <Button
              ref={triggerRef}
              type="button"
              variant="outline"
              onBlur={() => { if (!open) onBlur(); }}
              disabled={!canChoose}
              className="w-full min-w-0 justify-between border-input bg-background px-3 text-foreground shadow-none hover:translate-y-0 hover:bg-accent"
            >
              <span className="min-w-0 truncate text-left font-normal">
                {loading ? "Memuat daftar klien..." : value.length ? `${value.length} klien dipilih` : "Pilih satu atau beberapa klien"}
              </span>
              {loading ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <ChevronsUpDown className="size-4 shrink-0 opacity-60" />}
            </Button>
          </FormControl>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          aria-label="Pilih klien Success Story"
          className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] p-0"
          onKeyDown={event => {
            // Command handles Enter first; suppress native form submission afterwards.
            if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
          }}
        >
          <Command shouldFilter={false} loop aria-label="Pilih klien Success Story">
            <CommandInput value={query} onValueChange={setQuery} placeholder="Cari nama klien..." aria-label="Cari nama klien" />
            <CommandList className="max-h-[min(16rem,calc(var(--radix-popover-content-available-height)_-_3rem))] overflow-y-auto">
              <CommandEmpty>Klien tidak ditemukan.</CommandEmpty>
              <CommandGroup heading="Daftar klien">
                {visible.map(client => {
                  const checked = selected.has(client.id);
                  const info = describeClient(client.id, labels, duplicates);
                  return (
                    <CommandItem
                      key={client.id}
                      value={client.id}
                      disabled={!canChoose || (!checked && atLimit)}
                      aria-label={`${info.name}${info.identifier ? " — " + info.identifier : ""}, ${checked ? "terpilih" : "belum dipilih"}`}
                      onSelect={() => {
                        if (canChoose) onChange(toggleClientId(value, client.id, options));
                      }}
                      className="min-w-0 cursor-pointer items-start gap-2 py-2"
                    >
                      {/* Decorative check indicator; do not nest a second interactive checkbox in the command option. */}
                      <span aria-hidden="true" className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border ${checked ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background"}`}>
                        {checked && <Check className="size-3.5 text-current" />}
                      </span>
                      <span className="min-w-0 flex-1 break-words whitespace-normal [overflow-wrap:anywhere]">
                        {info.name}
                        {info.identifier && <span className="block text-xs text-muted-foreground">{info.identifier}</span>}
                      </span>
                      {checked && value[0] === client.id && <span className="shrink-0 text-xs font-medium text-muted-foreground">Utama</span>}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <FormDescription aria-live="polite" className="text-xs">
          {value.length}/{CLIENT_SELECTION_LIMIT} klien dipilih. Pilihan pertama adalah klien utama.
        </FormDescription>
        {value.length > 0 && (
          <Button type="button" variant="ghost" size="sm" disabled={disabled}
            className="h-auto px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => { onChange([]); onBlur(); }}>
            Hapus semua
          </Button>
        )}
      </div>

      {value.length > 0 && (
        <div className="flex min-w-0 flex-wrap gap-1.5" role="group" aria-label="Klien terpilih">
          {value.map((id, index) => {
            const info = describeClient(id, labels, duplicates);
            return (
              <Badge key={id} variant="secondary" className="max-w-full min-w-0 gap-1 whitespace-normal py-1 pl-2 pr-1">
                <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                  {info.name}
                  {info.identifier && <span className="block text-[10px] text-muted-foreground">{info.identifier}</span>}
                  {index === 0 && <span className="font-medium"> · Utama</span>}
                </span>
                <Button type="button" variant="ghost" size="icon" disabled={disabled}
                  aria-label={`Hapus ${info.name}${info.identifier ? " — " + info.identifier : ""}`}
                  title="Hapus pilihan"
                  className="size-6 shrink-0 rounded-md p-0 text-foreground hover:bg-background/70"
                  onClick={() => { onChange(removeClientId(value, id)); onBlur(); }}>
                  <X className="size-3.5" />
                </Button>
              </Badge>
            );
          })}
        </div>
      )}

      {atLimit && <p className="text-xs text-muted-foreground">Batas maksimum tercapai. Hapus pilihan untuk menambah klien lain.</p>}
      {loadError && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-destructive">Gagal memuat daftar klien. Pilihan sebelumnya tetap tersimpan.</p>
          <Button type="button" variant="outline" size="sm" disabled={disabled || loading} onClick={onRetry}>Coba lagi</Button>
        </div>
      )}
    </div>
  );
}
