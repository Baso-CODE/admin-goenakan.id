"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useId, useState } from "react";
import { formatMetric } from "../shared/periodComparison";

export interface ComparisonPoint {
  month: string;
  label: string;
  totalOrders: number;
  newOrderCount: number;
  repeatOrderCount: number;
  newOrderPct: number | null;
  repeatOrderPct: number | null;
  averageSalesByCurrency: Record<string, {new: number | null; repeat: number | null}>;
}
export default function CustomerComparisonGraphs({ data = [] }: { data?: ComparisonPoint[] }) {
  const selectId = useId();
  const currencies = [...new Set(data.flatMap(row => Object.keys(row.averageSalesByCurrency ?? {})))].sort();
  const [selected, setSelected] = useState("");
  const currency = currencies.includes(selected) ? selected : currencies.includes("IDR") ? "IDR" : currencies[0] ?? "";
  const amounts = data.map(row => ({
    ...row,
    avgNew: row.averageSalesByCurrency?.[currency]?.new ?? null,
    avgRepeat: row.averageSalesByCurrency?.[currency]?.repeat ?? null,
  }));
  const hasOrders = data.some(row => row.totalOrders > 0);
  const hasAverage = amounts.some(row => row.avgNew !== null || row.avgRepeat !== null);
  const allZero = hasAverage && amounts.every(row => (row.avgNew ?? 0) === 0 && (row.avgRepeat ?? 0) === 0);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
      <Card className="min-w-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Percentage New vs Repeat Customer Order by Month</CardTitle>
          <p className="text-xs text-muted-foreground">Order pertama sepanjang histori vs order berikutnya, berdasarkan tanggal order.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {hasOrders ? (
            <div className="h-[280px] min-w-0 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={data} margin={{top:10,right:10,left:0,bottom:8}}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{fontSize:11}} />
                  <YAxis domain={[0,100]} tickFormatter={value => value+"%"} tick={{fontSize:11}} />
                  <Tooltip formatter={(value: number) => value+"%"} />
                  <Legend />
                  <Bar stackId="orders" dataKey="newOrderPct" name="New Customer Order" fill="#10b981" maxBarSize={45} />
                  <Bar stackId="orders" dataKey="repeatOrderPct" name="Repeat Customer Order" fill="#0ea5e9" maxBarSize={45} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="flex min-h-[200px] items-center justify-center rounded-lg border p-4 text-center text-sm text-muted-foreground">Tidak ada order pada periode/filter ini.</p>}
          {data.length > 0 && <details className="text-xs">
            <summary className="cursor-pointer font-medium">Monthly order counts</summary>
            <div className="mt-2 overflow-x-auto rounded border"><table className="w-full min-w-[300px] text-left">
              <thead className="bg-muted/40"><tr><th className="p-2">Month</th><th className="p-2">New</th><th className="p-2">Repeat</th><th className="p-2">Total</th></tr></thead>
              <tbody>{data.map(row=><tr className="border-t" key={row.month}><td className="p-2">{row.label}</td><td className="p-2">{row.newOrderCount}</td><td className="p-2">{row.repeatOrderCount}</td><td className="p-2">{row.totalOrders}</td></tr>)}</tbody>
            </table></div>
          </details>}
        </CardContent>
      </Card>
      <Card className="min-w-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Average Sales: New vs Repeat Customer by Month</CardTitle>
          <p className="text-xs text-muted-foreground">Rata-rata nominal per order pada mata uang yang sama, tanpa konversi kurs.</p>
          {currencies.length > 0 && <div className="space-y-1">
            <label htmlFor={selectId} className="text-xs text-muted-foreground">Currency</label>
            <Select value={currency} onValueChange={setSelected}>
              <SelectTrigger id={selectId} className="w-full sm:w-[150px]"><SelectValue /></SelectTrigger>
              <SelectContent>{currencies.map(code => <SelectItem key={code} value={code}>{code}</SelectItem>)}</SelectContent>
            </Select>
          </div>}
        </CardHeader>
        <CardContent className="space-y-3">
          {hasAverage ? <>
            {allZero && <p className="text-xs text-muted-foreground">Nilai rata-rata valid 0 untuk data yang tersedia.</p>}
            <div className="h-[280px] min-w-0 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={amounts} margin={{top:10,right:10,left:10,bottom:8}}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{fontSize:11}} />
                  <YAxis tick={{fontSize:11}} tickFormatter={value => new Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:1}).format(value)} />
                  <Tooltip formatter={(value: number, name: string) => [formatMetric(value,"money",currency), name]} />
                  <Legend />
                  <Bar dataKey="avgNew" name="Avg Sales (New)" fill="#10b981" maxBarSize={30} />
                  <Bar dataKey="avgRepeat" name="Avg Sales (Repeat)" fill="#0ea5e9" maxBarSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </> : <p className="flex min-h-[200px] items-center justify-center rounded-lg border p-4 text-center text-sm text-muted-foreground">Tidak ada nominal order untuk periode/filter dan mata uang ini.</p>}
          {currency && <details className="text-xs">
            <summary className="cursor-pointer font-medium">Monthly average sales ({currency})</summary>
            <div className="mt-2 overflow-x-auto rounded border"><table className="w-full min-w-[320px] text-left">
              <thead className="bg-muted/40"><tr><th className="p-2">Month</th><th className="p-2">New</th><th className="p-2">Repeat</th></tr></thead>
              <tbody>{amounts.map(row=><tr className="border-t" key={row.month}><td className="p-2">{row.label}</td><td className="p-2">{formatMetric(row.avgNew,"money",currency)}</td><td className="p-2">{formatMetric(row.avgRepeat,"money",currency)}</td></tr>)}</tbody>
            </table></div>
          </details>}
        </CardContent>
      </Card>
    </div>
  );
}
