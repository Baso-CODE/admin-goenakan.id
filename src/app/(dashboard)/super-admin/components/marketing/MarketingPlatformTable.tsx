"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowUpDown } from "lucide-react";
import React, { useMemo, useState } from "react";
import {
  formatIdr,
  formatInt,
  MarketingPlatformRow,
} from "./marketingDashboard.types";

type SortKey =
  | "rowLabel"
  | "leads"
  | "hot"
  | "warm"
  | "cold"
  | "sample"
  | "paidSales"
  | "revenue"
  | "spend"
  | "costPerLead"
  | "roas"
  | "roi";

export function MarketingPlatformTable({
  rows,
}: {
  rows: MarketingPlatformRow[];
}) {
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    return [...rows].sort((a, b) => {
      if (sortKey === "rowLabel") {
        return sortDir === "asc"
          ? a.rowLabel.localeCompare(b.rowLabel)
          : b.rowLabel.localeCompare(a.rowLabel);
      }
      const av = a[sortKey] ?? -Infinity;
      const bv = b[sortKey] ?? -Infinity;
      return sortDir === "asc" ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
  }, [rows, sortKey, sortDir]);

  const HeaderBtn = ({ label, k, right = true }: { label: string; k: SortKey; right?: boolean }) => (
    <button
      type="button"
      onClick={() => handleSort(k)}
      className={`inline-flex items-center gap-1 hover:text-stone-900 cursor-pointer ${
        right ? "justify-end w-full" : ""
      }`}
    >
      <span>{label}</span>
      <ArrowUpDown className="w-3 h-3 text-stone-400" />
    </button>
  );

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-base font-bold text-stone-900">D. Performance by Platform</h2>
        <p className="text-xs text-stone-500">
          Klik header kolom untuk mengurutkan. Order tanpa link lead otomatis masuk baris No Source.
        </p>
      </div>

      <Card className="shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">16 Channel Group - Platform Matrix</CardTitle>
          <CardDescription className="text-xs">
            Spend bersumber dari transaksi Finance kategori Marketing sesuai platform
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader className="bg-stone-50">
              <TableRow>
                <TableHead className="text-xs min-w-[210px]">
                  <HeaderBtn label="Channel Group - Platform" k="rowLabel" right={false} />
                </TableHead>
                <TableHead className="text-xs text-right"><HeaderBtn label="Leads" k="leads" /></TableHead>
                <TableHead className="text-xs text-right"><HeaderBtn label="Hot" k="hot" /></TableHead>
                <TableHead className="text-xs text-right"><HeaderBtn label="Warm" k="warm" /></TableHead>
                <TableHead className="text-xs text-right"><HeaderBtn label="Cold" k="cold" /></TableHead>
                <TableHead className="text-xs text-right"><HeaderBtn label="Sample" k="sample" /></TableHead>
                <TableHead className="text-xs text-right"><HeaderBtn label="Paid Sales" k="paidSales" /></TableHead>
                <TableHead className="text-xs text-right"><HeaderBtn label="Revenue" k="revenue" /></TableHead>
                <TableHead className="text-xs text-right"><HeaderBtn label="Spend" k="spend" /></TableHead>
                <TableHead className="text-xs text-right"><HeaderBtn label="Cost/Lead" k="costPerLead" /></TableHead>
                <TableHead className="text-xs text-right"><HeaderBtn label="ROAS" k="roas" /></TableHead>
                <TableHead className="text-xs text-right"><HeaderBtn label="ROI" k="roi" /></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedRows.map((row) => (
                <TableRow key={row.rowLabel}>
                  <TableCell className="text-xs font-medium text-stone-800">{row.rowLabel}</TableCell>
                  <TableCell className="text-xs text-right font-mono">{formatInt(row.leads)}</TableCell>
                  <TableCell className="text-xs text-right font-mono">{formatInt(row.hot)}</TableCell>
                  <TableCell className="text-xs text-right font-mono">{formatInt(row.warm)}</TableCell>
                  <TableCell className="text-xs text-right font-mono">{formatInt(row.cold)}</TableCell>
                  <TableCell className="text-xs text-right font-mono">{formatInt(row.sample)}</TableCell>
                  <TableCell className="text-xs text-right font-mono">{formatInt(row.paidSales)}</TableCell>
                  <TableCell className="text-xs text-right font-mono">{formatIdr(row.revenue)}</TableCell>
                  <TableCell className="text-xs text-right font-mono">{formatIdr(row.spend)}</TableCell>
                  <TableCell className="text-xs text-right font-mono">
                    {row.costPerLead !== null ? formatIdr(row.costPerLead) : "-"}
                  </TableCell>
                  <TableCell className="text-xs text-right font-mono">
                    {row.roas !== null ? `${row.roas.toFixed(2)}x` : "-"}
                  </TableCell>
                  <TableCell className="text-xs text-right font-mono">
                    {row.roi !== null ? `${row.roi.toFixed(1)}%` : "-"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </section>
  );
}
