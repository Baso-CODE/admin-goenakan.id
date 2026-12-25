import Link from "next/link";
import { Button } from "@/components/ui/button";
import TableFinance from "./components/tableFinance";

export default function FinancePage() {
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href="/super-admin/finance/operational-bills">Tagihan Operasional &amp; Jatuh Tempo</Link>
        </Button>
      </div>
      <TableFinance />
    </>
  );
}
