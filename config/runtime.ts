/**
 * Dónde está corriendo la app y, por lo tanto, con qué servidor habla.
 *
 * En el navegador es la API en la nube de siempre. Dentro del instalador de
 * escritorio (Tauri) habla con el sidecar en 127.0.0.1: ese proceso tiene su
 * propia base SQLite, hace todos los cálculos sin internet y después
 * sincroniza contra la nube.
 */

/** El instalador expone `__TAURI_INTERNALS__` en la ventana. */
export function isDesktop(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.__TAURI_INTERNALS__ ?? w.__TAURI__);
}

/**
 * Dirección del sidecar. La app elige un puerto libre al arrancar y lo deja en
 * la ventana antes de que cargue la página (src-tauri/src/lib.rs).
 */
function localApiHost(): string {
  const port = (window as unknown as { __AN_LOCAL_PORT__?: number }).__AN_LOCAL_PORT__ ?? 4100;
  return `http://127.0.0.1:${port}`;
}

/** Base URL efectiva de la API para esta ejecución. */
export function resolveApiHost(cloudHost: string | undefined): string {
  return isDesktop() ? localApiHost() : (cloudHost ?? "");
}
