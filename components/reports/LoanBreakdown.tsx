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
    apiClient
      .get<RawLoan[]>("/loans")
      .then((res) => {
        if (!alive) return;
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
              out[l.id] = { id: l.id, userId: l.userId, amount: Number(l.amount), date: l.date, number: i + 1 };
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
export function PaymentsByLoan({ payments, index }: { payments: PaymentLike[]; index: Record<string, LoanRef> }) {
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
          </tr>
        </thead>
        <tbody>
          {rows.map((g, i) => (
            <tr key={i} className="border-t">
              <td className="px-3 py-1.5 font-medium">{g.label}</td>
              <td className="px-3 py-1.5 text-muted-foreground">
                {g.ref ? `${money(g.ref.amount)} · ${fmtDate(g.ref.date)}` : "—"}
              </td>
              <td className="px-3 py-1.5 text-right tabular-nums">{money(g.capital)}</td>
              <td className="px-3 py-1.5 text-right tabular-nums">{money(g.interest)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Egresos: préstamos otorgados en el mes, con su número. */
export function LoansGranted({ loans, index }: { loans: { id: string; amount: number; date: string | Date }[]; index: Record<string, LoanRef> }) {
  const rows = [...loans].sort((a, b) => (index[a.id]?.number ?? 999) - (index[b.id]?.number ?? 999));
  return (
    <div className="rounded-md border bg-muted/30">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-3 py-2 font-medium">Préstamo</th>
            <th className="px-3 py-2 font-medium">Fecha</th>
            <th className="px-3 py-2 text-right font-medium">Monto</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l) => (
            <tr key={l.id} className="border-t">
              <td className="px-3 py-1.5 font-medium">{index[l.id] ? `Préstamo #${index[l.id].number}` : "Préstamo"}</td>
              <td className="px-3 py-1.5 text-muted-foreground">{fmtDate(l.date)}</td>
              <td className="px-3 py-1.5 text-right tabular-nums">{money(Number(l.amount))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
