"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency } from "@/lib/utils";
import type { CashMovement, LiveCash } from "./useLiveCash";

const CATEGORY_LABEL: Record<string, string> = {
  deposits: "Ahorros",
  loanPayments: "Pagos de préstamos",
  shares: "Acciones",
  socialFundsIncome: "Fondos sociales",
  fines: "Multas",
  otherIncomes: "Otros ingresos",
  withdrawals: "Retiros de ahorro",
  loans: "Préstamos otorgados",
  payouts: "Intereses a ahorristas",
  socialFundsExpense: "Gastos de fondos sociales",
  otherExpenses: "Otros egresos",
  dividends: "Utilidades pagadas",
  administrative: "Gastos administrativos",
};
const labelOf = (category: string) => CATEGORY_LABEL[category] ?? category;

const INCOME = "text-emerald-700 dark:text-emerald-400";
const EXPENSE = "text-rose-700 dark:text-rose-400";
const HIGHLIGHT_MS = 4000;

/** Ids que aparecieron desde la última actualización, por unos segundos. */
function useFreshIds(movements: CashMovement[] | undefined) {
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!movements) return;
    const known = seen.current;
    seen.current = new Set(movements.map((m) => m.id));
    if (!known) return;
    const added = movements.filter((m) => !known.has(m.id)).map((m) => m.id);
    if (added.length) setFresh(new Set(added));
  }, [movements]);

  useEffect(() => {
    if (!fresh.size) return;
    const id = setTimeout(() => setFresh(new Set()), HIGHLIGHT_MS);
    return () => clearTimeout(id);
  }, [fresh]);

  return fresh;
}

function movementTime(iso: string) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === new Date().toDateString()) return time;
  return `${date.toLocaleDateString("es-PE", { day: "2-digit", month: "short" })}, ${time}`;
}

function Line({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("font-medium tabular-nums whitespace-nowrap", className)}>{value}</dd>
    </div>
  );
}

export default function CashPanel({
  cash,
  failed,
  onRetry,
}: {
  cash: LiveCash | null;
  failed: boolean;
  onRetry: () => void;
}) {
  const fresh = useFreshIds(cash?.movements);

  if (!cash) {
    if (failed) {
      return (
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <p className="text-sm text-muted-foreground">No se pudo cargar la caja.</p>
          <Button variant="outline" size="sm" onClick={onRetry}>Reintentar</Button>
        </div>
      );
    }
    return (
      <div className="space-y-4 p-4 sm:p-5">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const inAssembly = Boolean(cash.run);
  const groups = [
    { kind: "income" as const, title: "Ingresos", tone: INCOME },
    { kind: "expense" as const, title: "Egresos", tone: EXPENSE },
  ];

  return (
    <div className="space-y-6 p-4 sm:p-5">
      <section aria-live="polite">
        <p className="text-sm text-muted-foreground">Saldo en caja</p>
        <p className={cn("mt-0.5 text-3xl font-semibold tabular-nums tracking-tight", cash.balance < 0 && EXPENSE)}>
          {formatCurrency(cash.balance)}
        </p>
        <dl className="mt-3 border-t pt-2">
          <Line label={inAssembly ? "Antes de la asamblea" : "Antes de este mes"} value={formatCurrency(cash.opening)} />
          <Line label="Ingresos" value={`+ ${formatCurrency(cash.incomes)}`} className={INCOME} />
          <Line label="Egresos" value={`− ${formatCurrency(cash.expenses)}`} className={EXPENSE} />
        </dl>
      </section>

      {cash.movements.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          {inAssembly
            ? "Todavía no hay movimientos en esta asamblea. Aparecerán aquí apenas se registren."
            : "Todavía no hay movimientos este mes. Aparecerán aquí apenas se registren."}
        </p>
      ) : (
        <>
          {groups.map(({ kind, title, tone }) => {
            const rows = cash.categories.filter((c) => c.kind === kind);
            if (!rows.length) return null;
            return (
              <section key={kind}>
                <h3 className="text-sm font-semibold">{title}</h3>
                <ul className="mt-1 divide-y">
                  {rows.map((c) => (
                    <li key={c.category} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                      <span className="min-w-0">
                        {labelOf(c.category)}
                        <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">({c.count})</span>
                      </span>
                      <span className={cn("font-medium tabular-nums whitespace-nowrap", tone)}>{formatCurrency(c.amount)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          <section>
            <h3 className="text-sm font-semibold">Últimos movimientos</h3>
            <ul className="mt-1 -mx-2">
              {cash.movements.map((m) => {
                const income = m.kind === "income";
                const Icon = income ? ArrowDownLeft : ArrowUpRight;
                return (
                  <li
                    key={m.id}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-2 py-2 transition-colors duration-700",
                      fresh.has(m.id) && "bg-primary/15",
                    )}
                  >
                    <Icon className={cn("h-4 w-4 shrink-0", income ? INCOME : EXPENSE)} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{m.person ?? m.description ?? labelOf(m.category)}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {labelOf(m.category)}, {movementTime(m.createdAt)}
                      </p>
                    </div>
                    <span className={cn("text-sm font-medium tabular-nums whitespace-nowrap", income ? INCOME : EXPENSE)}>
                      {income ? "+" : "−"} {formatCurrency(m.amount)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
