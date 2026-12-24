import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Gem, RotateCcw, Target, UserPlus, UsersRound } from "lucide-react";
import { formatMetric } from "../shared/periodComparison";

export interface CustomerMetricData {
  newCustomer: number;
  returningCustomer: number;
  totalUniqueCustomer: number;
  clv: number | null;
  clvByCurrency: Record<string, number>;
  cac: number | null;
  cacByCurrency: Record<string, number | null>;
  cacReason: "segment_unattributed" | "no_marketing_cost" | "no_new_customers" | null;
  totalMarketingCost: number | null;
  marketingByCurrency: Record<string, number>;
}

export function CustomerMoneyValues({ values }: { values: Record<string, number | null> }) {
  const entries = Object.entries(values).sort(([a], [b]) => a.localeCompare(b));
  if (!entries.length) return <div className="text-xl font-semibold">—</div>;
  return <div className="space-y-1">{entries.map(([code, value]) => (
    <div key={code} className="break-words text-xl font-semibold tabular-nums">{formatMetric(value, "money", code)}{value === null ? " (" + code + ")" : ""}</div>
  ))}</div>;
}

export default function CustomerMetrics({ data }: { data: CustomerMetricData }) {
  const cacDescription = data.cacReason === "segment_unattributed"
    ? "Tidak tersedia: biaya marketing belum memiliki atribusi B2B/B2C."
    : data.cacReason === "no_marketing_cost"
      ? "Tidak ada transaksi biaya marketing pada periode ini."
      : data.cacReason === "no_new_customers"
        ? "Tidak ada pelanggan baru; CAC tidak dapat dihitung."
        : "Biaya marketing per mata uang / pelanggan baru (All Cust).";
  const counts = [
    {label:"New Customer", value:data.newCustomer, Icon:UserPlus, description:"Pelanggan dengan order pertama sepanjang histori pada periode terpilih."},
    {label:"Returning Customer", value:data.returningCustomer, Icon:RotateCcw, description:"Pelanggan dengan ≥2 order dalam bulan kalender yang sama di periode terpilih."},
    {label:"Total Unique Customers", value:data.totalUniqueCustomer, Icon:UsersRound, description:"Pelanggan unik yang order pada periode terpilih. New dan returning dapat tumpang tindih."},
  ];
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {counts.map(({label,value,Icon,description}) => (
        <Card key={label} className="min-w-0 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{label}</CardTitle><Icon className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{formatMetric(value)}</div>
            <p className="mt-2 text-xs text-muted-foreground">{description}</p>
          </CardContent>
        </Card>
      ))}
      <Card className="min-w-0 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Customer Lifetime Value (Observed)</CardTitle>
          <Gem className="h-4 w-4 text-amber-600" />
        </CardHeader>
        <CardContent>
          <CustomerMoneyValues values={data.clvByCurrency} />
          <p className="mt-2 text-xs text-muted-foreground">Rata-rata nilai order historis hingga akhir periode per pelanggan aktif pada masing-masing mata uang. Bukan prediksi CLV masa depan.</p>
        </CardContent>
      </Card>
      <Card className="min-w-0 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Customer Acquisition Cost</CardTitle>
          <Target className="h-4 w-4 text-rose-600" />
        </CardHeader>
        <CardContent>
          <CustomerMoneyValues values={data.cacByCurrency} />
          <p className="mt-2 text-xs text-muted-foreground">{cacDescription}</p>
          {Object.keys(data.marketingByCurrency).length > 0 && (
            <div className="mt-3 border-t pt-2 text-xs text-muted-foreground">Marketing cost: {Object.entries(data.marketingByCurrency).map(([code,value]) => formatMetric(value,"money",code)).join(" · ")}</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
