"use client";

import { FormEvent, useState } from "react";
import { AlertTriangle, CloudOff, Loader2, RefreshCw, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SYNCED, SyncDot, UNSYNCED } from "@/components/desktop/SyncBadge";
import { SyncRunResult, useSync } from "@/context/SyncContext";
import { cn } from "@/lib/utils";

function timeAgo(iso: string | null): string {
  if (!iso) return "Nunca";
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "Recién";
  if (min < 60) return `Hace ${min} min`;
  const h = Math.floor(min / 60);
  return h < 24 ? `Hace ${h} h` : `Hace ${Math.floor(h / 24)} d`;
}

/**
 * Estado de la base local en el header: verde si la nube ya tiene todo, rojo si
 * falta subir algo. En el navegador no aparece: ahí no hay base local.
 */
export default function SyncButton() {
  const { desktop, status, syncing, sync } = useSync();
  const [result, setResult] = useState<SyncRunResult | null>(null);
  if (!desktop || !status) return null;

  const { pending, online, needsLogin, failed } = status;
  const synced = pending === 0;
  const label = syncing ? "Sincronizando" : synced ? "Todo sincronizado" : `${pending} sin sincronizar`;
  const progress = status.progress;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium tabular-nums outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
            synced ? SYNCED : UNSYNCED,
          )}
        >
          {syncing ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <SyncDot synced={synced} />}
          {label}
          {!online && !syncing && <CloudOff className="h-3.5 w-3.5 opacity-70" aria-label="Sin internet" />}
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 rounded-2xl p-0">
        <div className="border-b px-4 py-3.5">
          <p className="font-semibold">{synced ? "Todo está en la nube" : "Falta subir a la nube"}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {synced
              ? "Puedes seguir trabajando aunque se vaya el internet."
              : "Está guardado en esta computadora. Se sube solo cuando haya internet."}
          </p>
        </div>

        <dl className="space-y-2 px-4 py-3.5 text-sm">
          <Row label="Conexión">
            <span className="inline-flex items-center gap-1.5">
              {online ? <Wifi className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
              {online ? "Con internet" : "Sin internet"}
            </span>
          </Row>
          <Row label="Por subir">{pending}</Row>
          <Row label="Datos de la nube">{timeAgo(status.lastPulledAt)}</Row>
          <Row label="Asociación">{status.tenantCode}</Row>
        </dl>

        {syncing && progress && progress.total > 0 && (
          <div className="mx-4 mb-3.5 h-1.5 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full origin-left rounded-full bg-primary transition-transform duration-300"
              style={{ transform: `scaleX(${progress.done / progress.total})` }}
            />
          </div>
        )}

        {failed > 0 && (
          <Notice>
            La nube no aceptó {failed === 1 ? "un registro" : `${failed} registros`}. {status.failedMessage}
          </Notice>
        )}
        {status.lastError && !needsLogin && <Notice>{status.lastError}</Notice>}
        {result && !syncing && result.conflicts > 0 && (
          <Notice>
            {result.conflicts === 1 ? "Un registro cambió" : `${result.conflicts} registros cambiaron`} también en la nube después que acá. Quedó la versión de la nube.
          </Notice>
        )}

        {needsLogin ? (
          <SessionForm />
        ) : (
          <div className="flex flex-col gap-1 px-4 pb-4">
            <Button disabled={syncing} onClick={async () => setResult(await sync())}>
              <RefreshCw className={cn("mr-2 h-4 w-4", syncing && "animate-spin")} />
              {syncing ? "Sincronizando" : "Sincronizar ahora"}
            </Button>
            <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={syncing} onClick={async () => setResult(await sync({ full: true }))}>
              Volver a bajar todo
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** La sesión en la nube dura unos días; sin ella se trabaja pero no se sube. */
function SessionForm() {
  const { signIn } = useSync();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(username, password);
    } catch (err) {
      const message = (err as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(message ?? "No se pudo conectar con la nube.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 border-t px-4 py-4">
      <p className="text-sm font-medium">Confirma tu cuenta para seguir sincronizando</p>
      <Input aria-label="Usuario" placeholder="Usuario" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
      <Input aria-label="Contraseña" placeholder="Contraseña" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy || !username.trim() || !password}>
        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Conectar con la nube
      </Button>
    </form>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="mx-4 mb-3.5 flex items-start gap-2 rounded-xl bg-amber-500/10 px-3 py-2.5 text-sm leading-snug text-amber-800 dark:text-amber-200">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate font-medium tabular-nums">{children}</dd>
    </div>
  );
}
