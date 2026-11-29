"use client";

import { useEffect, useMemo, useState } from "react";
import { sileo } from "sileo";
import { ArrowDown, ArrowUp, ChevronsDown, ChevronsUp } from "lucide-react";
import apiClient from "@/config/apiClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Mode = "CUSTOM" | "REGISTRATION" | "NAME" | "LASTNAME";

interface Member {
  id: string;
  name: string;
  lastname: string;
  dni?: string;
  createdAt: string;
  sortOrder: number | null;
}

const MODES: { value: Mode; label: string; hint: string }[] = [
  { value: "CUSTOM", label: "Personalizado", hint: "Tú decides el orden de cada socio." },
  { value: "REGISTRATION", label: "Por llegada / registro", hint: "En el orden en que se registraron." },
  { value: "NAME", label: "Alfabético por nombre", hint: "A–Z por nombre." },
  { value: "LASTNAME", label: "Alfabético por apellido", hint: "A–Z por apellido." },
];

const collator = new Intl.Collator("es", { sensitivity: "base" });

function preview(members: Member[], mode: Mode, custom: string[]): Member[] {
  const list = [...members];
  const byDate = (a: Member, b: Member) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  if (mode === "CUSTOM") {
    const pos = new Map(custom.map((id, i) => [id, i]));
    return list.sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9) || byDate(a, b));
  }
  if (mode === "NAME") return list.sort((a, b) => collator.compare(`${a.name} ${a.lastname}`, `${b.name} ${b.lastname}`) || byDate(a, b));
  if (mode === "LASTNAME") return list.sort((a, b) => collator.compare(`${a.lastname} ${a.name}`, `${b.lastname} ${b.name}`) || byDate(a, b));
  return list.sort(byDate);
}

/** Orden en que se listan los socios en los reportes. */
export function MemberOrderCard() {
  const [members, setMembers] = useState<Member[]>([]);
  const [mode, setMode] = useState<Mode>("REGISTRATION");
  const [savedMode, setSavedMode] = useState<Mode>("REGISTRATION");
  const [custom, setCustom] = useState<string[]>([]);
  const [savedCustom, setSavedCustom] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get<{ mode: Mode; members: Member[] }>("/banks/member-order")
      .then((res) => {
        const ms = res.data.members ?? [];
        setMembers(ms);
        setMode(res.data.mode);
        setSavedMode(res.data.mode);
        // The custom list starts from the saved custom positions.
        const ids = preview(ms, "CUSTOM", [...ms].filter((m) => m.sortOrder != null).sort((a, b) => a.sortOrder! - b.sortOrder!).map((m) => m.id)).map((m) => m.id);
        setCustom(ids);
        setSavedCustom(ids);
      })
      .catch(() => sileo.error({ title: "Error", description: "No se pudo cargar el orden de socios." }))
      .finally(() => setLoading(false));
  }, []);

  const shown = useMemo(() => preview(members, mode, custom), [members, mode, custom]);
  const dirty = mode !== savedMode || (mode === "CUSTOM" && custom.join() !== savedCustom.join());

  const move = (id: string, to: number) =>
    setCustom((prev) => {
      const from = prev.indexOf(id);
      if (from < 0) return prev;
      const next = [...prev];
      next.splice(from, 1);
      next.splice(Math.max(0, Math.min(next.length, to)), 0, id);
      return next;
    });

  const save = async () => {
    setSaving(true);
    try {
      await apiClient.put("/banks/member-order", { mode, ids: mode === "CUSTOM" ? custom : undefined });
      setSavedMode(mode);
      setSavedCustom(custom);
      sileo.success({ title: "Orden guardado", description: "Los reportes ya listan a los socios en este orden." });
    } catch {
      sileo.error({ title: "Error", description: "No se pudo guardar. Solo un administrador puede hacerlo." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Orden de socios</CardTitle>
        <CardDescription>Orden en que aparecen los socios en todos los reportes.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>Ordenar por</Label>
          <Select value={mode} onValueChange={(v) => setMode(v as Mode)} disabled={loading || saving}>
            <SelectTrigger className="w-full sm:w-[280px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODES.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-sm text-muted-foreground">{MODES.find((m) => m.value === mode)?.hint}</p>
        </div>

        <ol className="max-h-[420px] overflow-y-auto rounded-md border divide-y">
          {loading ? (
            <li className="px-3 py-4 text-sm text-muted-foreground">Cargando…</li>
          ) : shown.length === 0 ? (
            <li className="px-3 py-4 text-sm text-muted-foreground">No hay socios.</li>
          ) : (
            shown.map((m, i) => (
              <li key={m.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="w-6 text-right tabular-nums text-muted-foreground">{i + 1}</span>
                <span className="flex-1 truncate">
                  {m.lastname}, {m.name}
                </span>
                {mode === "CUSTOM" && (
                  <span className="flex gap-1">
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title="Primero" onClick={() => move(m.id, 0)} disabled={i === 0}>
                      <ChevronsUp className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title="Subir" onClick={() => move(m.id, i - 1)} disabled={i === 0}>
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title="Bajar" onClick={() => move(m.id, i + 1)} disabled={i === shown.length - 1}>
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="h-7 w-7" title="Último" onClick={() => move(m.id, shown.length)} disabled={i === shown.length - 1}>
                      <ChevronsDown className="h-4 w-4" />
                    </Button>
                  </span>
                )}
              </li>
            ))
          )}
        </ol>

        <Button type="button" onClick={save} disabled={!dirty || saving || loading}>
          {saving ? "Guardando..." : "Guardar orden"}
        </Button>
      </CardContent>
    </Card>
  );
}
