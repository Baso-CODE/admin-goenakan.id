"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface RetentionPoint {
  month: string;
  label: string;
  activeCustomers: number;
  repeatCustomers: number;
  eligibleCustomers: number;
  churnedCustomers: number;
  repeatRate: number | null;
  churnRate: number | null;
  asOf: string;
}
const display = (value: number | null) => value === null ? "—" : value + "%";

function RetentionChart({data, churn}: {data: RetentionPoint[]; churn: boolean}) {
  const key = churn ? "churnRate" : "repeatRate";
  const title = churn ? "Percentage Churned Customer by Month" : "Repeat Purchase Rate per Month";
  const hasData = data.some(row => row[key] !== null);
  const allZero = hasData && data.every(row => row[key] === null || row[key] === 0);
  return (
    <Card className="min-w-0 shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">{title}</CardTitle>
        <p className="text-xs text-muted-foreground">{churn
          ? "Pelanggan yang terakhir order >90 hari kalender WIB / pelanggan dengan order pertama >90 hari sebelum akhir potongan bulan."
          : "Pelanggan dengan ≥2 order / pelanggan unik yang order dalam potongan bulan terpilih."}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {!hasData ? (
          <p className="flex min-h-[200px] items-center justify-center rounded-lg border p-4 text-center text-sm text-muted-foreground">
            {churn ? "Belum ada pelanggan yang memenuhi kohort 90 hari pada periode/filter ini." : "Tidak ada order pelanggan pada periode/filter ini."}
          </p>
        ) : (
          <>
            {allZero && <p className="text-xs text-muted-foreground">Nilai valid 0% pada semua bulan yang memiliki data.</p>}
            <div className="h-[280px] min-w-0 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={data} margin={{top:10,right:12,left:0,bottom:8}}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{fontSize:11}} />
                  <YAxis domain={[0,100]} tickFormatter={value => value + "%"} tick={{fontSize:11}} />
                  <Tooltip formatter={(value: number) => [display(value), churn ? "Churn Rate" : "Repeat Purchase Rate"]} />
                  <Bar dataKey={key} name={churn ? "Churn Rate" : "Repeat Purchase Rate"} fill={churn ? "#f43f5e" : "#3b82f6"} radius={[4,4,0,0]} maxBarSize={45} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
        {data.length > 0 && <details className="text-xs">
          <summary className="cursor-pointer font-medium">Monthly calculation</summary>
          <div className="mt-2 overflow-x-auto rounded border">
            <table className="w-full min-w-[330px] text-left">
              <thead className="bg-muted/40"><tr><th className="p-2">Month</th><th className="p-2">{churn ? "Churned / eligible" : "Repeat / active"}</th><th className="p-2">Rate</th></tr></thead>
              <tbody>{data.map(row => <tr key={row.month} className="border-t">
                <td className="p-2">{row.label}{churn && <span className="block text-muted-foreground">As of {row.asOf}</span>}</td>
                <td className="p-2">{churn ? row.churnedCustomers + " / " + row.eligibleCustomers : row.repeatCustomers + " / " + row.activeCustomers}</td>
                <td className="p-2">{display(row[key])}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </details>}
      </CardContent>
    </Card>
  );
}

export default function CustomerRetentionGraphs({ data = [] }: { data?: RetentionPoint[] }) {
  return <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
    <RetentionChart data={data} churn={false} /><RetentionChart data={data} churn />
  </div>;
}
