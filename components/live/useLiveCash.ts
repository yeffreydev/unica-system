"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import apiClient from "@/config/apiClient";
import { useLiveUpdate } from "@/context/LiveContext";

type Kind = "income" | "expense";

export interface CashMovement {
  id: string;
  kind: Kind;
  category: string;
  description: string | null;
  person: string | null;
  amount: number;
  createdAt: string;
}

export interface LiveCash {
  /** Asamblea en curso; null cuando el detalle es del mes. */
  run: { id: string; topic: string; startAt: string | null } | null;
  opening: number;
  incomes: number;
  expenses: number;
  balance: number;
  categories: Array<{ kind: Kind; category: string; amount: number; count: number }>;
  movements: CashMovement[];
  updatedAt: string;
}

/** Caja de la asociación, siempre al día. */
export function useLiveCash() {
  const [cash, setCash] = useState<LiveCash | null>(null);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++request.current;
    try {
      const { data } = await apiClient.get<LiveCash>("/live/cash");
      if (current !== request.current) return;
      setCash(data);
      setFailed(false);
    } catch {
      if (current === request.current) setFailed(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    return () => {
      request.current += 1;
    };
  }, [refresh]);
  useLiveUpdate(refresh);

  return { cash, failed, refresh };
}
