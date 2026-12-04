import { useEffect, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, RefreshCw, CirclePlus, CircleMinus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useSectionLoading } from "@/components/SectionLoading";
import { PASSBOOK_PAGE_SIZE, type PassbookTransaction } from "@/lib/admin-passbook";

type Result = { transactions: PassbookTransaction[]; total: number; balance: number; page: number; pageSize: number };

export function AdminPassbook({ user, onClose, load }: {
  user: { user_id: string; full_name: string; email: string };
  onClose: () => void;
  load: (request: { userId: string; page: number }) => Promise<Result>;
}) {
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useSectionLoading(loading);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    load({ userId: user.user_id, page }).then((data) => {
      if (active) setResult(data);
    }).catch((e: unknown) => {
      if (active) setError(e instanceof Error ? e.message : "Unable to load passbook");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user.user_id, page, refresh, load]);

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-3xl max-h-[90dvh] rounded-lg p-4 sm:p-6 flex flex-col">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="flex items-center gap-2 tracking-normal"><BookOpen className="size-5" />Passbook</DialogTitle>
          <DialogDescription className="break-all">{user.full_name || user.email}{user.full_name ? ` · ${user.email}` : ""}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between gap-3">
          <div className="text-sm text-muted-foreground">Current balance <strong className="block text-xl text-foreground">{result ? `₹${result.balance.toFixed(2)}` : "—"}</strong></div>
          <Button variant="outline" disabled={loading} onClick={() => setRefresh((value) => value + 1)}><RefreshCw />Refresh</Button>
        </div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : !loading && result ? (
          <>
            <div className="min-h-0 overflow-y-auto divide-y divide-border border-y border-border">
              {result.transactions.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No transactions yet.</p> : result.transactions.map((tx) => {
                const credit = tx.type === "credit" || tx.type.toLowerCase().includes("refund") || tx.type.toLowerCase().includes("topup");
                const Icon = credit ? CirclePlus : CircleMinus;
                return <div key={tx.id} className="flex justify-between gap-3 py-4">
                  <div className="flex gap-3 min-w-0">
                    <Icon className={`size-5 shrink-0 mt-1 ${credit ? "text-wallet-credit" : "text-destructive"}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{credit ? "Credit" : "Debit"}</p>
                      <p className="text-sm text-muted-foreground break-words">{tx.note || "—"}</p>
                      <p className="text-xs text-muted-foreground mt-1">{new Date(tx.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
                      {tx.ref_txn_id && <p className="text-xs text-muted-foreground break-all mt-1">{tx.ref_txn_id}</p>}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={`font-bold text-sm ${credit ? "text-wallet-credit" : "text-destructive"}`}>{credit ? "+" : "−"}₹{Number(tx.amount).toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground capitalize">{tx.status}</p>
                  </div>
                </div>;
              })}
            </div>
            <div className="flex flex-wrap justify-between items-center gap-3 text-sm text-muted-foreground">
              <span>{result.total === 0 ? "0 transactions" : `${(page - 1) * PASSBOOK_PAGE_SIZE + 1}–${Math.min(page * PASSBOOK_PAGE_SIZE, result.total)} of ${result.total}`}</span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" aria-label="Previous passbook page" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}><ChevronLeft /></Button>
                <span>Page {page} / {Math.max(1, Math.ceil(result.total / PASSBOOK_PAGE_SIZE))}</span>
                <Button variant="outline" size="icon" aria-label="Next passbook page" disabled={loading || page * PASSBOOK_PAGE_SIZE >= result.total} onClick={() => setPage(page + 1)}><ChevronRight /></Button>
              </div>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}