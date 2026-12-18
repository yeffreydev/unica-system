"use client";

import { useEffect } from "react";
import { sileo } from "sileo";
import { installDesktopLinks } from "@/lib/desktop";

/** Descargas y enlaces externos dentro de la ventana de escritorio. */
export function DesktopBridge() {
  useEffect(
    () =>
      installDesktopLinks(
        (path) => sileo.success({ title: "Guardado en Descargas", description: path.split(/[\\/]/).pop() }),
        () => sileo.error({ title: "No se pudo abrir o guardar el archivo" }),
      ),
    [],
  );
  return null;
}
