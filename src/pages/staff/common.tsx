import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Mascot } from "../../components/Art";
import { useAuth } from "../../auth/AuthProvider";
import { supabase } from "../../lib/supabase";

export const money = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
export const limaDateTime = (iso: string) =>
  new Date(iso).toLocaleString("es-PE", { timeZone: "America/Lima", dateStyle: "short", timeStyle: "short" });
export const inputCls = "rounded-lg border border-[#ded8ce] bg-white px-3 py-2 text-sm";
export const selectCls = "mt-2 block w-full rounded-lg border border-[#ded8ce] bg-white p-3";
export const cardCls = "rounded-2xl border border-[#ded8ce] bg-white p-5";

export const orderStatusClass = (s: string) =>
  s === "cancelado" ? "bad" : s === "entregado" ? "good" : "";

/** Recarga datos cuando cambian las tablas indicadas (Supabase Realtime; respeta RLS). */
export function useLive(tables: string[], reload: () => void) {
  const ref = useRef(reload);
  ref.current = reload;
  const key = tables.join(",");
  useEffect(() => {
    const id = Math.random().toString(36).slice(2);
    let channel = supabase.channel(`live-${key}-${id}`);
    for (const table of key.split(",")) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table }, () => ref.current());
    }
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [key]);
}

/** Avisos de éxito y error para una pantalla. */
export function useNotice() {
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  return {
    error,
    message,
    fail: (m: string) => {
      setError(m);
      setMessage("");
    },
    ok: (m: string) => {
      setMessage(m);
      setError("");
    },
  };
}

export function Notices({ error, message }: { error: string; message: string }) {
  return (
    <>
      {error && (
        <p className="notice error mt-4" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="notice mt-4" role="status">
          {message}
        </p>
      )}
    </>
  );
}

export function StaffShell({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  const { profile } = useAuth();
  return (
    <main className="pollitos-bg min-h-screen px-5 py-8 text-[#26231f] sm:px-10">
      <div className={`mx-auto ${wide ? "max-w-6xl" : "max-w-4xl"}`}>
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ded8ce] pb-5">
          <Link to="/cuenta" className="brand flex items-center gap-2 text-[#26231f]">
            <Mascot plate={false} className="h-10 w-10" />
            <span className="text-[#26231f]">
              BRASA<span>.</span>
            </span>
          </Link>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            {profile?.role === "administrador" && (
              <>
                <Link to="/administracion" className="text-link">
                  Administración
                </Link>
                <Link to="/cocina" className="text-link">
                  Cocina
                </Link>
                <Link to="/repartidor" className="text-link">
                  Reparto
                </Link>
              </>
            )}
            <Link to="/cuenta" className="text-link">
              Mi cuenta
            </Link>
            <Link to="/salir" className="text-link">
              Cerrar sesión
            </Link>
          </div>
        </header>
        <h1 className="mt-8 text-3xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
        {children}
      </div>
    </main>
  );
}

export function Loading({ text = "Cargando…" }: { text?: string }) {
  return (
    <p className="mt-8 text-[#756d62]" role="status">
      {text}
    </p>
  );
}

/** Minutos transcurridos, refrescados cada 30 s. */
export function useMinutesSince(iso: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  return Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
}
