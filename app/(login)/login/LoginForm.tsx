"use client";
import { AuthContext } from "@/context/auth/AuthContex";
import apiClient from "@/config/apiClient";
import { useRouter } from "next/navigation";
import {
  ChangeEvent,
  CSSProperties,
  FormEvent,
  KeyboardEvent,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Globe, Loader2, Lock, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { LinkProgress } from "@/components/desktop/LinkProgress";
import { useTenant } from "@/context/TenantContext";
import { authButton, authIcon, authInput, ButtonSheen } from "@/components/auth/AuthShell";

const REMEMBER_KEY = "aquinace.login.username";

/** Posición del bloque en la cascada de entrada. */
const order = (i: number) => ({ "--i": i }) as CSSProperties;

export const LoginForm = () => {
  const { loginUser } = useContext(AuthContext);
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [remember, setRemember] = useState(false);
  const [shake, setShake] = useState(false);
  const userRef = useRef<HTMLInputElement>(null);

  // Instalación de escritorio recién puesta: la base local está vacía, así que
  // el primer ingreso necesita internet una sola vez para bajar la asociación.
  const [needsLink, setNeedsLink] = useState(false);
  const [tenantCode, setTenantCode] = useState("");
  const [linking, setLinking] = useState(false);
  const { desktop, refresh: refreshTenant } = useTenant();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_KEY);
      if (saved) {
        setForm((f) => ({ ...f, username: saved }));
        setRemember(true);
      }
    } catch {}
    userRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!desktop) return;
    // Si el sidecar todavía no está enlazado, se pide el dominio de una.
    apiClient
      .get("/sync/status")
      .then(({ data }) => {
        if (!data?.ready) setNeedsLink(true);
        if (data?.tenantCode) setTenantCode(data.tenantCode);
      })
      .catch(() => undefined);
  }, [desktop]);

  const fail = (message: string) => {
    setError(message);
    setShake(true);
    setTimeout(() => setShake(false), 450);
  };

  /** Baja la asociación completa a la base local y entra. */
  const linkAndLogin = async () => {
    setLinking(true);
    setError(null);
    try {
      await apiClient.post("/sync/link", {
        tenantCode: tenantCode.trim(),
        username: form.username,
        password: form.password,
      });
      setNeedsLink(false);
      await refreshTenant();
      await postLogin();
    } catch (e: any) {
      fail(
        e?.response?.data?.message ||
          "No se pudo enlazar la asociación. Revisa el dominio y tu conexión.",
      );
    } finally {
      setLinking(false);
    }
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError(null);
  };

  const onPasswordKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === "function") {
      setCapsLock(e.getModifierState("CapsLock"));
    }
  };

  const postLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.post("/auth/login", {
        username: form.username.trim(),
        password: form.password,
      });
      if (res.data) {
        try {
          if (remember) localStorage.setItem(REMEMBER_KEY, form.username.trim());
          else localStorage.removeItem(REMEMBER_KEY);
        } catch {}
        // Aprovecha la contraseña para renovar la sesión en la nube. Sin
        // internet no pasa nada: se entra igual y se renueva otro día.
        if (desktop) {
          void apiClient
            .post("/sync/session", { username: form.username.trim(), password: form.password })
            .catch(() => undefined);
        }
        loginUser(res.data.accessToken);
        router.push("/");
      }
    } catch (error: any) {
      setIsLoading(false);
      const status = error?.response?.status;
      const serverMsg = error?.response?.data?.message;
      const message =
        status === 401 && (!serverMsg || /unauthorized|invalid/i.test(String(serverMsg)))
          ? "Usuario o contraseña incorrectos. Revísalos e inténtalo otra vez."
          : !error?.response
            ? desktop
              ? "La app todavía está abriendo tus datos. Inténtalo de nuevo en unos segundos."
              : "No pudimos conectarnos con el servidor. Revisa tu internet."
            : serverMsg || (error instanceof Error ? error.message : "Error al iniciar sesión");
      fail(message);
      console.error(error);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.username.trim() || !form.password) {
      fail("Escribe tu usuario y tu contraseña.");
      return;
    }
    if (desktop && needsLink) {
      void linkAndLogin();
      return;
    }
    void postLogin();
  };

  const busy = isLoading || linking;

  if (linking) return <LinkProgress />;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={cn("flex w-full flex-col gap-6", shake && "an-shake")}
    >
      <div className="an-rise flex flex-col gap-1.5" style={order(1)}>
        <h2 className="text-3xl font-semibold tracking-tight text-foreground">{desktop && needsLink ? "Conecta tu asociación" : "Iniciar sesión"}</h2>
        <p className="leading-relaxed text-muted-foreground">
          {desktop && needsLink
            ? "Conecta esta computadora una sola vez. Después trabajas con o sin internet."
            : "Ingresa con tu usuario de socio."}
        </p>
      </div>

      <div className="flex flex-col gap-4">
        {desktop && needsLink && (
          <label className="an-rise flex flex-col gap-1.5">
            <span className="ml-1 text-sm font-medium text-foreground/80">Dominio de la asociación</span>
            <span className="relative block">
              <input
                name="tenantCode"
                autoFocus
                value={tenantCode}
                onChange={(e) => setTenantCode(e.target.value)}
                placeholder="miasociacion.aquinace.com"
                className={authInput}
                type="text"
                autoComplete="off"
                disabled={busy}
              />
              <Globe className={authIcon} />
            </span>
          </label>
        )}

        <label className="an-rise flex flex-col gap-1.5" style={order(2)}>
          <span className="ml-1 text-sm font-medium text-foreground/80">Usuario</span>
          <span className="relative block">
            <input
              ref={userRef}
              name="username"
              cy-data="username"
              value={form.username}
              onChange={handleChange}
              placeholder="Tu DNI o usuario"
              className={authInput}
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              disabled={busy}
            />
            <UserRound className={authIcon} />
          </span>
        </label>

        <label className="an-rise flex flex-col gap-1.5" style={order(3)}>
          <span className="ml-1 text-sm font-medium text-foreground/80">Contraseña</span>
          <span className="relative block">
            <input
              name="password"
              cy-data="password"
              value={form.password}
              onChange={handleChange}
              onKeyUp={onPasswordKey}
              onKeyDown={onPasswordKey}
              placeholder="Tu contraseña"
              className={cn(authInput, "pr-14")}
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              disabled={busy}
            />
            <Lock className={authIcon} />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              aria-pressed={showPassword}
              className="absolute right-2 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              {showPassword ? <EyeOff key="off" className="an-pop h-[18px] w-[18px]" /> : <Eye key="on" className="an-pop h-[18px] w-[18px]" />}
            </button>
          </span>
          {capsLock && (
            <span className="an-rise ml-1 text-xs text-amber-700 dark:text-amber-400">
              Tienes las mayúsculas activadas.
            </span>
          )}
        </label>

        <label
          className="an-rise ml-1 flex cursor-pointer select-none items-center gap-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          style={order(4)}
        >
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 rounded border-input accent-[hsl(var(--primary))]"
          />
          Recordar mi usuario en este equipo
        </label>
      </div>

      {error && (
        <div
          role="alert"
          className="an-pop flex items-start gap-2.5 rounded-2xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="leading-snug">{error}</span>
        </div>
      )}

      <div className="an-rise" style={order(5)}>
        <button
          className={authButton}
          type="submit"
          disabled={busy || (desktop && needsLink && !tenantCode.trim())}
        >
          {busy ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Entrando...
            </>
          ) : (
            <>
              {desktop && needsLink ? "Conectar y entrar" : "Entrar"}
              <ArrowRight className="h-[18px] w-[18px] transition-transform duration-200 group-hover:translate-x-1" />
            </>
          )}
          <ButtonSheen />
        </button>
        <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
          ¿Olvidaste tu clave? Pídele al administrador de tu asociación que la restablezca.
        </p>
      </div>
    </form>
  );
};
