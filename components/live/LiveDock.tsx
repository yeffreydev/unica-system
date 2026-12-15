"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Wallet, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLiveStatus } from "@/context/LiveContext";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn, formatCurrency } from "@/lib/utils";
import CashPanel from "./CashPanel";
import { useLiveCash } from "./useLiveCash";

// El acta arrastra el generador de PDF: se descarga recién al abrirla.
const ActaPanel = dynamic(() => import("./ActaPanel"), {
  ssr: false,
  loading: () => <div className="p-5"><Skeleton className="h-40 w-full" /></div>,
});

function LiveDot({ live, className }: { live: boolean; className?: string }) {
  return (
    <span className={cn("relative flex h-2 w-2 shrink-0", className)} aria-hidden>
      {live && <span className="absolute inset-0 rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />}
      <span className={cn("relative h-2 w-2 rounded-full", live ? "bg-emerald-400" : "bg-amber-400")} />
    </span>
  );
}

/**
 * Botón flotante con la caja y el acta en tiempo real.
 *
 * En pantallas anchas el panel se acopla a la derecha y el contenido se
 * acomoda, para poder registrar y ver el resultado a la vez. En tablet se abre
 * como panel lateral y en el celular como hoja inferior.
 */
export default function LiveDock() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("cash");
  const docked = useMediaQuery("(min-width: 1280px)");
  const phone = useMediaQuery("(max-width: 639px)");
  const live = useLiveStatus() === "live";
  const { cash, failed, refresh } = useLiveCash();

  const updated = cash
    ? new Date(cash.updatedAt).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    : null;
  const statusText = live ? "En vivo" : "Reconectando";

  const title = cash?.run?.topic || "Caja y acta";
  const subtitle = (
    <span className="flex items-center gap-2 text-xs text-muted-foreground">
      <LiveDot live={live} />
      {statusText}
      {updated && <span className="tabular-nums">Actualizado {updated}</span>}
    </span>
  );

  const body = (
    <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
      <div className="border-b px-4 pb-3 sm:px-5">
        <TabsList className="grid h-10 w-full grid-cols-2">
          <TabsTrigger value="cash" className="h-8">Caja</TabsTrigger>
          <TabsTrigger value="acta" className="h-8">Acta</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="cash" className="mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
        <CashPanel cash={cash} failed={failed} onRetry={() => void refresh()} />
      </TabsContent>
      <TabsContent value="acta" className="mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
        {cash ? (
          <ActaPanel runId={cash.run?.id ?? null} onNavigate={() => { if (!docked) setOpen(false); }} />
        ) : (
          <div className="p-5"><Skeleton className="h-40 w-full" /></div>
        )}
      </TabsContent>
    </Tabs>
  );

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Ver caja y acta en tiempo real${cash ? `. Saldo en caja ${formatCurrency(cash.balance)}` : ""}`}
          className="fixed right-4 z-40 flex h-12 items-center gap-2.5 rounded-full bg-primary pl-4 pr-5 text-primary-foreground shadow-lg shadow-black/20 hover:brightness-110 active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:right-6 print:hidden"
          style={{ bottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" }}
        >
          <span className="relative">
            <Wallet className="h-5 w-5" aria-hidden />
            <LiveDot live={live} className="absolute -right-1 -top-1" />
          </span>
          <span className="text-sm font-semibold tabular-nums">{cash ? formatCurrency(cash.balance) : "Caja"}</span>
        </button>
      )}

      {docked ? (
        open && (
          <aside
            aria-label="Caja y acta en tiempo real"
            className="flex w-[440px] shrink-0 flex-col border-l bg-card text-card-foreground 2xl:w-[540px] print:hidden"
          >
            <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-4">
              <div className="min-w-0 space-y-1">
                <h2 className="truncate text-base font-semibold">{title}</h2>
                {subtitle}
              </div>
              <Button variant="ghost" size="icon" className="-mr-2 h-9 w-9 shrink-0" onClick={() => setOpen(false)} aria-label="Cerrar panel">
                <X className="h-4 w-4" />
              </Button>
            </div>
            {body}
          </aside>
        )
      ) : (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            side={phone ? "bottom" : "right"}
            className={cn(
              "flex flex-col gap-0 bg-card p-0 text-card-foreground",
              phone ? "h-[90vh] h-[90dvh] rounded-t-2xl" : "w-[min(520px,100vw)] sm:max-w-none",
            )}
          >
            <div className="space-y-1 px-4 pb-3 pr-12 pt-4 sm:px-5">
              <SheetTitle className="truncate text-base">{title}</SheetTitle>
              <SheetDescription asChild>{subtitle}</SheetDescription>
            </div>
            {body}
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}
