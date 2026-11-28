"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Ingresos y Egresos now live together in /reports/movements. */
export default function Redirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/reports/movements/?tab=expenses");
  }, [router]);
  return null;
}
