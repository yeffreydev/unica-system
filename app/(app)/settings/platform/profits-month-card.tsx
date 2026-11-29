"use client";

import { useEffect, useState } from "react";
import { sileo } from "sileo";
import apiClient from "@/config/apiClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

/** Mes de cierre del período de utilidades: define el reporte y la app. */
export function ProfitsMonthCard() {
  const [month, setMonth] = useState(12);
  const [saved, setSaved] = useState(12);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get<{ month: number }>("/banks/profits-month")
      .then((res) => {
        setMonth(res.data.month ?? 12);
        setSaved(res.data.month ?? 12);
      })
      .catch(() => sileo.error({ title: "Error", description: "No se pudo cargar el mes de utilidades." }))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const res = await apiClient.put<{ month: number }>("/banks/profits-month", { month });
      setSaved(res.data.month);
      sileo.success({ title: "Guardado", description: "Mes de utilidades actualizado." });
    } catch {
      sileo.error({ title: "Error", description: "No se pudo guardar." });
    } finally {
      setSaving(false);
    }
  };

  const close = MONTHS[month - 1];
  const next = MONTHS[month % 12];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mes de utilidades</CardTitle>
        <CardDescription>
          Mes en que cierra el período de reparto. El reporte de utilidades y la app de los socios lo usan para calcular, mes a mes, la utilidad del período en curso.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2 max-w-xs">
          <Label>Mes de cierre</Label>
          <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))} disabled={loading}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTHS.map((m, i) => (
                <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="rounded-md border bg-muted/40 p-3 text-sm space-y-1">
          <p>El período va de <b>{close}</b> a <b>{close}</b> del año siguiente.</p>
          <p>La columna de {close} trae las acciones acumuladas (trabajan 12 meses); las ganancias cuentan desde <b>{next}</b>.</p>
          <p>El reparto se paga en <b>{next}</b>.</p>
        </div>
        <Button onClick={save} disabled={loading || saving || month === saved}>
          {saving ? "Guardando…" : "Guardar"}
        </Button>
      </CardContent>
    </Card>
  );
}
