"use client";

import { useEffect, useMemo, useState } from "react";
import { sileo } from "sileo";
import { Coins, Loader2, Minus, Plus, Search } from "lucide-react";
import apiClient from "@/config/apiClient";
import { money } from "@/lib/currency";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

interface PayoutRow {
  userId: string;
  name: string;
  lastname: string;
  periodShares: number;
  profit: number;
  saved: boolean;
  paid: number;
  capitalizedShares: number;
  capitalAmount: number;
  withdrawn: number;
  topUp: number;
}

interface Payout {
  isPayMonth: boolean;
  price: number;
  period?: { start: string; end: string; label: string };
  distributable?: number;
  rows: PayoutRow[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Capitalizado / retira / falta completar para N acciones. */
function split(profit: number, shares: number, price: number) {
  const capitalAmount = r2(shares * price);
  return {
    capitalAmount,
    withdrawn: r2(Math.max(0, profit - capitalAmount)),
    topUp: r2(Math.max(0, capitalAmount - profit)),
  };
}

/**
 * Asamblea del mes de reparto: antes de las compras nuevas, cada socio decide
 * cuánto de su utilidad capitaliza en acciones y cuánto retira. Si las
 * acciones capitalizadas cuestan más que su utilidad, completa la diferencia.
 */
export default function ProfitPayout({ runId, onLoaded }: { runId: string; onLoaded?: (isPayMonth: boolean) => void }) {
  const [data, setData] = useState<Payout | null>(null);
  const [draft, setDraft] = useState<Record<string, number>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!runId) return;
    apiClient
      .get<Payout>(`/profits/payout/${runId}`)
      .then((res) => {
        setData(res.data);
        setDraft(Object.fromEntries(res.data.rows.map((r) => [r.userId, r.capitalizedShares])));
        onLoaded?.(res.data.isPayMonth);
      })
      .catch(() => {
        setData({ isPayMonth: false, price: 0, rows: [] });
        onLoaded?.(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId]);

  const price = data?.price ?? 0;
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data?.rows ?? []).filter((r) => !term || `${r.lastname} ${r.name}`.toLowerCase().includes(term));
  }, [data, q]);

  const totals = useMemo(() => {
    const all = data?.rows ?? [];
    return all.reduce(
      (t, r) => {
        const s = split(r.profit, draft[r.userId] ?? 0, price);
        t.profit += r.profit;
        t.shares += draft[r.userId] ?? 0;
        t.capital += s.capitalAmount;
        t.withdrawn += s.withdrawn;
        t.topUp += s.topUp;
        t.saved += r.saved ? 1 : 0;
        return t;
      },
      { profit: 0, shares: 0, capital: 0, withdrawn: 0, topUp: 0, saved: 0 },
    );
  }, [data, draft, price]);

  if (!data) {
    return (
      <Card>
        <CardContent className="p-5 space-y-2">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
    );
  }
  if (!data.isPayMonth) return null;

  const setShares = (id: string, n: number) => setDraft((d) => ({ ...d, [id]: Math.max(0, Math.trunc(n) || 0) }));

  const save = async (row: PayoutRow) => {
    setSavingId(row.userId);
    try {
      const res = await apiClient.put<PayoutRow>(`/profits/payout/${runId}`, {
        userId: row.userId,
        capitalizedShares: draft[row.userId] ?? 0,
      });
      setData((d) => d && { ...d, rows: d.rows.map((r) => (r.userId === row.userId ? { ...r, ...res.data } : r)) });
      sileo.success({ title: "Guardado", description: `${row.name} ${row.lastname}: utilidad registrada.` });
    } catch (e: any) {
      const msg = e?.response?.data?.message;
      sileo.error({ title: "Error", description: (typeof msg === "string" && msg) || "No se pudo guardar." });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <Card className="w-full overflow-hidden border-primary/30">
      <CardHeader className="pb-3 pt-4 sm:pt-5 px-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">Paso previo · Reparto de utilidades</p>
            <CardTitle className="text-base font-semibold mt-0.5">Utilidades {data.period?.label}</CardTitle>
          </div>
          <Badge variant="outline" className="text-xs font-medium gap-1">
            <Coins className="w-3 h-3" />
            {money(price)} / acción
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Cada socio decide cuántas acciones capitaliza con su utilidad; el resto lo retira. Si las acciones cuestan más que su utilidad, completa la diferencia. Las compras nuevas van después, en acciones.
        </p>
        <div className="flex flex-wrap gap-2 mt-3 text-xs">
          <Stat label="A repartir" value={money(totals.profit)} />
          <Stat label="Capitaliza" value={`${totals.shares} acc · ${money(totals.capital)}`} />
          <Stat label="Retira" value={money(totals.withdrawn)} />
          {totals.topUp > 0 && <Stat label="Completan" value={money(totals.topUp)} />}
          <Stat label="Registrados" value={`${totals.saved}/${data.rows.length}`} />
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="px-3 sm:px-5 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar socio..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9 h-9 bg-muted/30 border-0 text-sm" />
          </div>
        </div>
        <div className="px-3 sm:px-5 pb-5 space-y-1.5 max-h-[520px] overflow-y-auto">
          {rows.map((r) => {
            const n = draft[r.userId] ?? 0;
            const s = split(r.profit, n, price);
            const dirty = !r.saved || n !== r.capitalizedShares;
            const full = price ? Math.floor(r.profit / price) : 0;
            const up = price ? Math.ceil(r.profit / price) : 0;
            return (
              <div key={r.userId} className="rounded-lg border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{r.lastname}, {r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Utilidad <span className="font-semibold text-foreground">{money(r.profit)}</span> · {r.periodShares} acciones en el período
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setShares(r.userId, n - 1)} disabled={n <= 0}>
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <Input
                      inputMode="numeric"
                      value={String(n)}
                      onChange={(e) => setShares(r.userId, Number(e.target.value.replace(/\D/g, "")))}
                      className="h-8 w-16 text-center tabular-nums"
                    />
                    <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setShares(r.userId, n + 1)}>
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="text-xs text-muted-foreground ml-1">acc.</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs">
                  <span>Capitaliza <b className="tabular-nums">{money(s.capitalAmount)}</b></span>
                  <span>Retira <b className="tabular-nums">{money(s.withdrawn)}</b></span>
                  {s.topUp > 0 && (
                    <span className="text-amber-700 dark:text-amber-400">
                      Falta completar <b className="tabular-nums">{money(s.topUp)}</b>
                    </span>
                  )}
                  <span className="flex gap-1 ml-auto">
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setShares(r.userId, 0)}>Retira todo</Button>
                    {full > 0 && (
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setShares(r.userId, full)}>{full} acc.</Button>
                    )}
                    {up !== full && (
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setShares(r.userId, up)}>{up} acc. (completa)</Button>
                    )}
                    <Button size="sm" className="h-7 px-3 text-xs" disabled={!dirty || savingId === r.userId} onClick={() => save(r)}>
                      {savingId === r.userId ? <Loader2 className="h-3 w-3 animate-spin" /> : r.saved && !dirty ? "Guardado" : "Guardar"}
                    </Button>
                  </span>
                </div>
              </div>
            );
          })}
          {rows.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">No hay utilidades para repartir.</p>}
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-muted/50">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold tabular-nums">{value}</span>
    </div>
  );
}
