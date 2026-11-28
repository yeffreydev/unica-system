"use client";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import IncomesReport from "@/components/reports/IncomesReport";
import ExpensesReport from "@/components/reports/ExpensesReport";

type Tab = "incomes" | "expenses";

const STORAGE_KEY = "reports.movements";
const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const FIRST_YEAR = 2024;

/** Month values are `${year}-${monthIndex}` (0-based month), as the report tables expect. */
function currentMonthValue() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}`;
}

function monthOptions() {
  const now = new Date();
  const out: { value: string; label: string }[] = [];
  for (let y = FIRST_YEAR; y <= now.getFullYear(); y++) {
    const last = y === now.getFullYear() ? now.getMonth() : 11;
    for (let m = 0; m <= last; m++) out.push({ value: `${y}-${m}`, label: `${MONTHS[m]} ${y}` });
  }
  return out;
}

function readSaved(): { tab: Tab; month: string } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if ((v.tab === "incomes" || v.tab === "expenses") && typeof v.month === "string") return v;
  } catch {
    /* ignore */
  }
  return null;
}

export default function MovementsReportPage() {
  const options = useMemo(monthOptions, []);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("incomes");
  const [month, setMonth] = useState(currentMonthValue());
  // Bumps on every entry so the active table always refetches.
  const [visit, setVisit] = useState(0);

  // Restore the last tab and month (falls back to Ingresos of the current month).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const forced = params.get("tab");
    const saved = readSaved();
    const validMonth = saved && options.some((o) => o.value === saved.month) ? saved.month : currentMonthValue();
    setMonth(validMonth);
    setTab(forced === "incomes" || forced === "expenses" ? forced : saved?.tab ?? "incomes");
    setVisit((v) => v + 1);
    setReady(true);
  }, [options]);

  // Remember where the user left.
  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ tab, month }));
  }, [ready, tab, month]);

  const index = options.findIndex((o) => o.value === month);
  const label = options[index]?.label ?? "";
  const go = (delta: number) => {
    const next = options[index + delta];
    if (next) setMonth(next.value);
  };

  const tabs: { id: Tab; label: string; icon: typeof TrendingUp }[] = [
    { id: "incomes", label: "Ingresos", icon: TrendingUp },
    { id: "expenses", label: "Egresos", icon: TrendingDown },
  ];

  return (
    <div className="space-y-4 py-5">
      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <CardTitle>Ingresos y Egresos</CardTitle>
              <p className="text-sm text-muted-foreground">Movimientos de {label}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={() => go(-1)} disabled={index <= 0} aria-label="Mes anterior">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Select value={month} onValueChange={setMonth}>
                <SelectTrigger className="w-[190px]">
                  <SelectValue placeholder="Selecciona un mes" />
                </SelectTrigger>
                <SelectContent>
                  {options.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="icon"
                onClick={() => go(1)}
                disabled={index < 0 || index >= options.length - 1}
                aria-label="Mes siguiente"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="inline-flex w-fit rounded-lg border bg-muted/40 p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
                  tab === t.id ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <t.icon className="h-4 w-4" />
                {t.label}
              </button>
            ))}
          </div>
        </CardHeader>
      </Card>

      {ready &&
        (tab === "incomes" ? (
          <IncomesReport key={`i-${month}-${visit}`} month={month} />
        ) : (
          <ExpensesReport key={`e-${month}-${visit}`} month={month} />
        ))}
    </div>
  );
}
