"use client";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import apiClient from "@/config/apiClient";
import { money } from "@/lib/currency";
import { cn } from "@/lib/utils";

export interface LoanRef {
  id: string;
  userId: string;
  amount: number;
  date: string;
  /** 1 = oldest loan of the member; the most recent has the highest number. */
  number: number;
  /** Capital payments of the loan, oldest first. */
  payments: { date: number; amount: number }[];
}

/** Outstanding balance of a loan at the end of `asOf` (amount minus capital paid until then). */
export function balanceAt(ref: LoanRef | undefined, asOf: Date): number | null {
  if (!ref) return null;
  const t = asOf.getTime();
  const paid = ref.payments.reduce((s, p) => (p.date <= t ? s + p.amount : s), 0);
  return Math.max(0, Math.round((ref.amount - paid) * 100) / 100);
}

interface RawLoan {
  id: string;
  userId: string;
  amount: number;
  date: string;
  createdAt?: string;
  deletedAt?: string | null;
}

/** Every loan of the association, numbered per member in chronological order. */
export function useLoanIndex() {
  const [index, setIndex] = useState<Record<string, LoanRef>>({});
  useEffect(() => {
    let alive = true;
    Promise.all([
      apiClient.get<RawLoan[]>("/loans"),
      apiClient
        .get<{ loanId?: string | null; amount: number; date: string; deletedAt?: string | null }[]>("/incomes/loan-payments")
        .catch(() => ({ data: [] as { loanId?: string | null; amount: number; date: string; deletedAt?: string | null }[] })),
    ])
      .then(([res, pays]) => {
        if (!alive) return;
        const paysByLoan: Record<string, { date: number; amount: number }[]> = {};
        for (const p of pays.data ?? []) {
          if (!p.loanId || p.deletedAt) continue;
          (paysByLoan[p.loanId] ??= []).push({ date: new Date(p.date).getTime(), amount: Number(p.amount) || 0 });
        }
        const byUser: Record<string, RawLoan[]> = {};
        for (const l of res.data ?? []) {
          if (l.deletedAt) continue;
          (byUser[l.userId] ??= []).push(l);
        }
        const out: Record<string, LoanRef> = {};
        for (const list of Object.values(byUser)) {
          list
            .sort(
              (a, b) =>
                new Date(a.date).getTime() - new Date(b.date).getTime() ||
                new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime(),
            )
            .forEach((l, i) => {
              out[l.id] = {
                id: l.id,
                userId: l.userId,
                amount: Number(l.amount),
                date: l.date,
                number: i + 1,
                payments: (paysByLoan[l.id] ?? []).sort((a, b) => a.date - b.date),
              };
            });
        }
        setIndex(out);
      })
      .catch(() => alive && setIndex({}));
    return () => {
      alive = false;
    };
  }, []);
  return index;
}

const fmtDate = (d: string | Date) =>
  new Date(d).toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

export function ExpandButton({ open, onClick, disabled }: { open: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={open ? "Ocultar detalle" : "Ver detalle por préstamo"}
      className={cn(
        "mr-1 inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:invisible",
      )}
    >
      <ChevronRight className={cn("h-4 w-4 transition-transform", open && "rotate-90")} />
    </button>
  );
}

interface PaymentLike {
  id: string;
  amount: number;
  interest?: number | null;
  loanId?: string | null;
  description?: string | null;
}

/** Ingresos: capital e interés pagados en el mes, agrupados por préstamo. */
export function PaymentsByLoan({ payments, index, asOf }: { payments: PaymentLike[]; index: Record<string, LoanRef>; asOf: Date }) {
  const groups = new Map<string, { ref?: LoanRef; label: string; capital: number; interest: number }>();
  for (const p of payments) {
    const ref = p.loanId ? index[p.loanId] : undefined;
    const key = ref?.id ?? `sin-${p.description ?? ""}`;
    const g = groups.get(key) ?? {
      ref,
      label: ref ? `Préstamo #${ref.number}` : p.description || "Sin préstamo asociado",
      capital: 0,
      interest: 0,
    };
    g.capital += Number(p.amount) || 0;
    g.interest += Number(p.interest) || 0;
    groups.set(key, g);
  }
  const rows = [...groups.values()].sort((a, b) => (a.ref?.number ?? 999) - (b.ref?.number ?? 999));

  return (
    <div className="rounded-md border bg-muted/30">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-3 py-2 font-medium">Préstamo</th>
            <th className="px-3 py-2 font-medium">Monto / fecha</th>
            <th className="px-3 py-2 text-right font-medium">Capital pagado</th>
            <th className="px-3 py-2 text-right font-medium">Interés pagado</th>
            <th className="px-3 py-2 text-right font-medium">Saldo vigente</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((g, i) => (
            <tr key={i} className="border-t">
              <td className="px-3 py-1.5 font-medium">{g.label}</td>
              <td className="px-3 py-1.5 text-muted-foreground">
                {g.ref ? (
                  <>
                    {money(g.ref.amount)} · {fmtDate(g.ref.date)}{" "}
                    {(() => {
                      const prev = balanceAt(g.ref, new Date(new Date(asOf.getFullYear(), asOf.getMonth(), 1).getTime() - 1));
                      return prev !== null && new Date(g.ref.date).getTime() < new Date(asOf.getFullYear(), asOf.getMonth(), 1).getTime() ? (
                        <span className="text-foreground">(saldo anterior {money(prev)})</span>
                      ) : null;
                    })()}
                  </>
                ) : (
                  "—"
                )}
              </td>
              <td className="px-3 py-1.5 text-right tabular-nums">{money(g.capital)}</td>
              <td className="px-3 py-1.5 text-right tabular-nums">{money(g.interest)}</td>
              <SaldoCell value={balanceAt(g.ref, asOf)} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Egresos: préstamos otorgados en el mes, con su número. */
export function LoansGranted({ loans, index, asOf }: { loans: { id: string; amount: number; date: string | Date }[]; index: Record<string, LoanRef>; asOf: Date }) {
  const rows = [...loans].sort((a, b) => (index[a.id]?.number ?? 999) - (index[b.id]?.number ?? 999));
  return (
    <div className="rounded-md border bg-muted/30">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-3 py-2 font-medium">Préstamo</th>
            <th className="px-3 py-2 font-medium">Fecha</th>
            <th className="px-3 py-2 text-right font-medium">Monto</th>
            <th className="px-3 py-2 text-right font-medium">Saldo vigente</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l) => (
            <tr key={l.id} className="border-t">
              <td className="px-3 py-1.5 font-medium">{index[l.id] ? `Préstamo #${index[l.id].number}` : "Préstamo"}</td>
              <td className="px-3 py-1.5 text-muted-foreground">{fmtDate(l.date)}</td>
              <td className="px-3 py-1.5 text-right tabular-nums">{money(Number(l.amount))}</td>
              <SaldoCell value={balanceAt(index[l.id], asOf)} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SaldoCell({ value }: { value: number | null }) {
  return (
    <td className="px-3 py-1.5 text-right tabular-nums font-medium">
      {value === null ? (
        "—"
      ) : value === 0 ? (
        <span className="text-emerald-600 dark:text-emerald-400">Cancelado</span>
      ) : (
        money(value)
      )}
    </td>
  );
}
