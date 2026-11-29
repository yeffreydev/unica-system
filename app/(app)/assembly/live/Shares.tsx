"use client";

import { money } from "@/lib/currency";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PlusCircle, Search, BarChart3, Minus, Plus } from "lucide-react";
import { sileo } from "sileo";
import { useContext, useEffect, useState } from "react";
import { AppContext } from "@/context/AppContext";
import { IUser } from "@/types/IUser";
import { apiBuySharesInAssembly, apiGetAssemblyRun, apiGetPartnersWithShares } from "../api";
import { IAssemblyScheduleRun, IPartnerShares, IUserStock } from "../types";
import { useAssembly } from "../AssemblyContext";
import { getParticipantUserIds } from "./utils";
import ProfitPayout from "./ProfitPayout";

export default function Shares() {
  const { users, bank } = useContext(AppContext);
  const { assembly } = useAssembly();

  const [assemblyRun, setAssemblyRun] = useState<IAssemblyScheduleRun | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [partnerShares, setPartnerShares] = useState<IPartnerShares[]>([]);
  const [selectedUser, setSelectedUser] = useState<IUser | null>(null);
  // El input se maneja como string para poder representar "0" y el estado vacío mientras se escribe.
  const [quantityInput, setQuantityInput] = useState("0");
  // "buy" registra acciones en positivo; "withdraw" las registra en negativo (retiro).
  const [mode, setMode] = useState<"buy" | "withdraw">("buy");
  const [saving, setSaving] = useState(false);
  const price = bank?.mainStock?.price ?? 0;
  const [searchQuery, setSearchQuery] = useState("");
  const [isPayMonth, setIsPayMonth] = useState(false);

  const quantity = quantityInput === "" ? 0 : Number(quantityInput);
  const signedQuantity = mode === "withdraw" ? -quantity : quantity;

  // Acciones que el socio tiene acumuladas fuera de esta asamblea (tope del retiro).
  const heldOutsideRun = (user: IPartnerShares | null) => {
    if (!user) return 0;
    const own = new Set(user.shares.map((s) => s.id));
    return (user.userStock ?? [])
      .filter((s) => !s.deletedAt && !own.has(s.id))
      .reduce((sum, s) => sum + s.quantity, 0);
  };

  // Solo dígitos, sin negativos y sin ceros a la izquierda ("05" -> "5").
  const sanitizeQuantity = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (digits === "") return "";
    const normalized = digits.replace(/^0+(?=\d)/, "");
    return normalized;
  };

  const handleAddShares = (user: IPartnerShares) => {
    setSelectedUser(user);
    const currentShares = user.shares.reduce((sum, share) => sum + share.quantity, 0);
    // Se precarga el valor real (incluido 0), no un 1 por defecto. Un registro
    // negativo es un retiro: se abre en modo retiro con la cantidad en positivo.
    setMode(currentShares < 0 ? "withdraw" : "buy");
    setQuantityInput(String(Math.abs(currentShares)));
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setSelectedUser(null);
    setQuantityInput("0");
    setMode("buy");
  };

  const confirmPurchase = async () => {
    if (!selectedUser || saving) return;

    const hadShares = (partnerShares.find((p) => p.id === selectedUser.id)?.shares?.length ?? 0) > 0;

    // Sin registro previo y cantidad 0: no hay nada que guardar (el backend rechaza crear con 0).
    if (quantity === 0 && !hadShares) {
      closeModal();
      return;
    }

    const partner = partnerShares.find((p) => p.id === selectedUser.id) ?? null;
    if (mode === "withdraw" && quantity > heldOutsideRun(partner)) {
      sileo.error({
        title: "Retiro no válido",
        description: `${selectedUser.name} solo tiene ${heldOutsideRun(partner)} acciones.`,
      });
      return;
    }

    try {
      setSaving(true);
      const data: IUserStock = await apiBuySharesInAssembly(assemblyRun?.id || "", {
        userId: selectedUser.id,
        shares: signedQuantity,
        date: assemblyRun?.startAt ?? new Date(),
      });

      const updatedShares = partnerShares.map((partner) => {
        if (partner.id !== selectedUser.id) return partner;
        // Con 0 el backend elimina el registro: se limpia también en el cliente
        // para que la próxima edición no arrastre valores viejos.
        if (quantity === 0) return { ...partner, shares: [] };
        // Un socio tiene como máximo un registro por asamblea: se reemplaza, nunca se acumula.
        return { ...partner, shares: [data] };
      });
      setPartnerShares(updatedShares);

      sileo.success({
        title:
          quantity === 0
            ? "Registro eliminado"
            : hadShares
              ? "Acciones actualizadas"
              : mode === "withdraw"
                ? "Retiro registrado"
                : "Compra registrada",
        description:
          quantity === 0
            ? `Se quitó el registro de acciones de ${selectedUser.name} ${selectedUser.lastname}.`
            : mode === "withdraw"
              ? `Retiro de ${quantity} acciones de ${selectedUser.name} ${selectedUser.lastname} (-${money(quantity * price)}).`
              : `${quantity} acciones para ${selectedUser.name} ${selectedUser.lastname} (${money(quantity * price)}).`,
      });

      closeModal();
    } catch (error: any) {
      console.error("Error confirming purchase:", error);
      const msg = error?.response?.data?.message;
      sileo.error({ title: "Error", description: (typeof msg === "string" && msg) || "No se pudo registrar las acciones." });
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    (async () => {
      if (!assembly?.lastRun) return;
      const data = await apiGetAssemblyRun(assembly.lastRun.id);
      setAssemblyRun(data);
    })();
  }, [assembly?.lastRun]);

  useEffect(() => {
    if (!assemblyRun) return;
    const fetchPartnersWithShares = async () => {
      try {
        const data = await apiGetPartnersWithShares(assemblyRun?.id || "");
        setPartnerShares(data);
      } catch (error) {
        console.error("Error fetching partners with shares:", error);
        sileo.error({ title: "Error", description: "No se pudieron cargar las acciones." });
      }
    };
    fetchPartnersWithShares();
  }, [assemblyRun]);

  // Solo participantes de la asamblea. Los no-participantes no se listan ni cuentan.
  const participantIds = getParticipantUserIds(assemblyRun);
  const participantShares = partnerShares.filter((u) => participantIds.has(u.id));

  const totalShares = participantShares.reduce((sum, user) => sum + user.shares.reduce((s, share) => s + share.quantity, 0), 0);
  const totalAmount = participantShares.reduce((sum, user) => sum + user.shares.reduce((s, share) => s + share.quantity * share.price, 0), 0);
  const buyersCount = participantShares.filter((u) => u.shares.reduce((s, sh) => s + sh.quantity, 0) > 0).length;
  const withdrawersCount = participantShares.filter((u) => u.shares.reduce((s, sh) => s + sh.quantity, 0) < 0).length;

  const isUpdate = selectedUser ? (partnerShares.find((p) => p.id === selectedUser.id)?.shares?.length ?? 0) > 0 : false;

  return (
    <div className="space-y-4">
    {assemblyRun && <ProfitPayout runId={assemblyRun.id} onLoaded={setIsPayMonth} />}
    <Card className="w-full overflow-hidden">
      {/* Header */}
      <CardHeader className="pb-0 pt-4 sm:pt-5 px-3 sm:px-5">
        <div className="flex items-center justify-between mb-4">
          <CardTitle className="text-base font-semibold">{isPayMonth ? "Acciones nuevas: compra y retiro" : "Compra y Retiro de Acciones"}</CardTitle>
          <Badge variant="outline" className="text-xs font-medium gap-1">
            <BarChart3 className="w-3 h-3" />
            {money(price)} / acción
          </Badge>
        </div>

        {/* Stats */}
        {assemblyRun && (
          <div className="flex items-center gap-2 flex-wrap pb-4">
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-muted/50 text-xs">
              <div className="w-2 h-2 rounded-full bg-primary" />
              <span className="font-semibold tabular-nums">{buyersCount}</span>
              <span className="text-muted-foreground">Compraron</span>
            </div>
            {withdrawersCount > 0 && (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-muted/50 text-xs">
                <div className="w-2 h-2 rounded-full bg-rose-500" />
                <span className="font-semibold tabular-nums">{withdrawersCount}</span>
                <span className="text-muted-foreground">Retiraron</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-muted/50 text-xs">
              <span className="font-semibold tabular-nums">{totalShares}</span>
              <span className="text-muted-foreground">Acciones</span>
            </div>
            {totalAmount !== 0 && (
              <>
                <div className="h-4 w-px bg-border mx-1" />
                <span className={`text-xs font-semibold ${totalAmount < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>{money(totalAmount)}</span>
              </>
            )}
          </div>
        )}
      </CardHeader>

      <CardContent className="p-0">
        {!assemblyRun ? (
          <div className="px-3 sm:px-5 pb-5 space-y-1.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 p-3 rounded-lg border">
                <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-32 mb-1" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="h-8 w-20" />
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* Search */}
            <div className="px-3 sm:px-5 pt-1 pb-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nombre..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 bg-muted/30 border-0 focus-visible:ring-1 text-sm"
                />
              </div>
            </div>

            {/* Partners List */}
            <div className="px-3 sm:px-5 pb-5 space-y-1.5 max-h-[500px] overflow-y-auto">
              {[...participantShares]
                .filter((user) => {
                  if (!searchQuery.trim()) return true;
                  const fullName = `${user.lastname} ${user.name}`.toLowerCase();
                  return fullName.includes(searchQuery.toLowerCase());
                })
                .sort((a, b) => {
                  const lastNameCompare = (a.lastname || "").localeCompare(b.lastname || "", "es");
                  if (lastNameCompare !== 0) return lastNameCompare;
                  return (a.name || "").localeCompare(b.name || "", "es");
                })
                .map((user: IPartnerShares) => {
                  const shares = user.shares.reduce((sum, share) => sum + share.quantity, 0);
                  const totalForUser = user.shares.reduce((sum, share) => sum + share.quantity * share.price, 0);
                  return (
                    <div
                      key={user.id}
                      className="group flex flex-wrap items-center gap-2 sm:gap-3 p-2.5 sm:p-3 rounded-xl border bg-card hover:shadow-sm transition-all cursor-pointer"
                      onClick={() => handleAddShares(user)}
                    >
                      {/* Avatar */}
                      <div className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
                        {user.name?.[0]}
                        {user.lastname?.[0]}
                      </div>

                      {/* Name & shares */}
                      <div className="flex-1 min-w-[140px]">
                        <div className="font-medium text-sm truncate">
                          {user.lastname}, {user.name}
                        </div>
                        {shares > 0 ? (
                          <div className="flex items-center gap-2 mt-0.5">
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 font-medium border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800">
                              {shares} {shares === 1 ? "acción" : "acciones"}
                            </Badge>
                            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                              {money(totalForUser)}
                            </span>
                          </div>
                        ) : shares < 0 ? (
                          <div className="flex items-center gap-2 mt-0.5">
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 font-medium border bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800">
                              Retiro {Math.abs(shares)} {Math.abs(shares) === 1 ? "acción" : "acciones"}
                            </Badge>
                            <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                              {money(totalForUser)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Sin acciones</span>
                        )}
                      </div>

                      {/* Action */}
                      <Button
                        size="sm"
                        variant={shares !== 0 ? "outline" : "default"}
                        className="gap-1.5 h-8 text-xs shrink-0 opacity-80 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddShares(user);
                        }}
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        {shares !== 0 ? "Editar" : "Registrar"}
                      </Button>
                    </div>
                  );
                })}
              {participantShares.length === 0 && (
                <div className="py-8 text-center text-sm text-muted-foreground">No hay participantes en la asamblea</div>
              )}
            </div>
          </>
        )}
      </CardContent>

      {/* Purchase Dialog */}
      <Dialog open={modalOpen} onOpenChange={(open) => (open ? setModalOpen(true) : closeModal())}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {isUpdate ? "Actualizar Acciones" : mode === "withdraw" ? "Retirar Acciones" : "Comprar Acciones"}
            </DialogTitle>
            <DialogDescription>
              {selectedUser && `${selectedUser.name} ${selectedUser.lastname}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-2">
            {/* Tipo de movimiento */}
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted/50 p-1">
              {(["buy", "withdraw"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`h-9 rounded-md text-sm font-medium transition-colors ${
                    mode === m
                      ? m === "withdraw"
                        ? "bg-background text-rose-600 shadow-sm dark:text-rose-400"
                        : "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m === "buy" ? "Comprar" : "Retirar"}
                </button>
              ))}
            </div>
            {mode === "withdraw" && (
              <p className="-mt-3 text-xs text-muted-foreground">
                Tiene {heldOutsideRun(partnerShares.find((p) => p.id === selectedUser?.id) ?? null)} acciones acumuladas. Se
                registran en negativo.
              </p>
            )}

            {/* Quantity with stepper */}
            <div className="space-y-2">
              <Label className="text-sm">{mode === "withdraw" ? "Acciones a retirar" : "Cantidad de acciones"}</Label>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-10 w-10 p-0 shrink-0"
                  disabled={quantity === 0}
                  onClick={() => setQuantityInput(String(Math.max(0, quantity - 1)))}
                >
                  <Minus className="w-4 h-4" />
                </Button>
                <Input
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  value={quantityInput}
                  // Al enfocar se selecciona todo: escribir reemplaza el valor precargado
                  // en vez de concatenarse con él (antes 5 + "3" quedaba en 53).
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setQuantityInput(sanitizeQuantity(e.target.value))}
                  onBlur={() => setQuantityInput((v) => (v === "" ? "0" : v))}
                  className="text-center text-lg font-semibold h-10"
                />
                <Button variant="outline" size="sm" className="h-10 w-10 p-0 shrink-0" onClick={() => setQuantityInput(String(quantity + 1))}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Summary */}
            <div className="rounded-lg bg-muted/50 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Precio unitario</span>
                <span>{money(price)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Cantidad</span>
                <span className="font-medium">{signedQuantity}</span>
              </div>
              <div className="border-t border-border pt-1.5 flex items-center justify-between">
                <span className="text-sm font-medium">{mode === "withdraw" ? "Total a devolver" : "Total"}</span>
                <span className={`text-lg font-bold ${mode === "withdraw" ? "text-rose-600 dark:text-rose-400" : "text-primary"}`}>
                  {money(signedQuantity * price)}
                </span>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={closeModal} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={confirmPurchase} disabled={saving}>
              {quantity === 0 && isUpdate
                ? "Quitar registro"
                : isUpdate
                  ? "Actualizar"
                  : mode === "withdraw"
                    ? "Confirmar Retiro"
                    : "Confirmar Compra"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
    </div>
  );
}
