import { isDesktop } from "@/config/runtime";

type Invoke = (command: string, args?: Record<string, unknown>) => Promise<unknown>;

/** Llama a un comando de la app de escritorio (src-tauri/src/lib.rs). */
export function desktopInvoke<T = unknown>(command: string, args?: Record<string, unknown>): Promise<T> {
  const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } }).__TAURI_INTERNALS__;
  return internals.invoke(command, args) as Promise<T>;
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * La ventana de escritorio no descarga archivos ni abre pestañas como un
 * navegador. Acá se atrapan los enlaces: los que descargan (actas, PDF,
 * reportes) se guardan en Descargas y se abren; los externos van al navegador.
 * Así el resto de la web sigue exportando como siempre.
 */
export function installDesktopLinks(onSaved: (path: string) => void, onError: () => void): () => void {
  if (!isDesktop()) return () => {};

  const handle = (a: HTMLAnchorElement): boolean => {
    if (a.hasAttribute("download") && /^(blob|data):/.test(a.href)) {
      const name = a.download || "archivo";
      // El blob se lee ya mismo: quien lo creó suele liberarlo enseguida.
      void fetch(a.href)
        .then((r) => r.blob())
        .then(toBase64)
        .then((data) => desktopInvoke<string>("save_download", { name, data }))
        .then(onSaved)
        .catch(onError);
      return true;
    }
    if (/^(https?|mailto|tel):/.test(a.href) && new URL(a.href).origin !== window.location.origin) {
      void desktopInvoke("open_external", { url: a.href }).catch(onError);
      return true;
    }
    return false;
  };

  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.("a");
    if (a && handle(a)) e.preventDefault();
  };
  document.addEventListener("click", onClick, true);

  // Las librerías de exportación usan enlaces que nunca entran al documento.
  const proto = HTMLAnchorElement.prototype;
  const { click, dispatchEvent } = proto;
  proto.click = function () {
    if (this.isConnected || !handle(this)) click.call(this);
  };
  proto.dispatchEvent = function (event: Event) {
    if (event.type === "click" && !this.isConnected && handle(this)) return true;
    return dispatchEvent.call(this, event);
  };

  return () => {
    document.removeEventListener("click", onClick, true);
    proto.click = click;
    proto.dispatchEvent = dispatchEvent;
  };
}
