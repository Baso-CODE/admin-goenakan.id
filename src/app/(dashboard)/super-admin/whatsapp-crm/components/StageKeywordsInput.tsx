"use client";

import React, { useState } from "react";
import { Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface StageKeywordsInputProps {
  id?: string;
  value: string[];
  onChange: (keywords: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
}

function normalizeKeywordDraft(raw: string): string[] {
  return raw
    .split(/[,\n]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function StageKeywordsInput({
  id = "stage-keywords-input",
  value,
  onChange,
  disabled = false,
  placeholder = "cth: penawaran, pricelist, minta quotation",
}: StageKeywordsInputProps) {
  const [draft, setDraft] = useState("");

  const addFromRaw = (raw: string) => {
    const incoming = normalizeKeywordDraft(raw);
    if (incoming.length === 0) return;

    const existingSet = new Set(value.map((k) => k.trim().toLowerCase()));
    const next = [...value];
    for (const kw of incoming) {
      if (!existingSet.has(kw)) {
        existingSet.add(kw);
        next.push(kw);
      }
    }
    onChange(next);
    setDraft("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addFromRaw(draft);
    } else if (e.key === "Backspace" && !draft && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const handleRemove = (target: string) => {
    onChange(value.filter((item) => item !== target));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <Input
          id={id}
          value={draft}
          disabled={disabled}
          onChange={(e) => {
            const val = e.target.value;
            if (val.includes(",")) {
              addFromRaw(val);
            } else {
              setDraft(val);
            }
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) addFromRaw(draft);
          }}
          placeholder={placeholder}
          className="h-8 text-xs flex-1"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || !draft.trim()}
          onClick={() => addFromRaw(draft)}
          className="h-8 px-2.5 text-xs shrink-0"
        >
          <Plus className="w-3.5 h-3.5 mr-1" />
          Tambah
        </Button>
      </div>

      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {value.map((kw) => (
            <span
              key={kw}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-stone-100 text-stone-700 border border-stone-200"
            >
              <span>{kw}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemove(kw)}
                  className="text-stone-400 hover:text-rose-600 transition-colors cursor-pointer"
                  aria-label={`Hapus keyword ${kw}`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      <p className="text-[11px] text-stone-400 leading-relaxed">
        Tekan <span className="font-medium text-stone-600">Enter</span> atau koma (<span className="font-medium text-stone-600">,</span>) untuk menambah keyword. Pesan masuk pelanggan yang cocok akan menggeser stage prospek secara otomatis (hanya maju).
      </p>
    </div>
  );
}
