import { useState } from "react";
import { Link, Navigate, Outlet } from "react-router";
import { useAuth, type Role } from "../auth/AuthProvider";
import { supabase } from "../lib/supabase";

export function Protected({ roles }: { roles?: Role[] }) {
  const { session, profile, loading, error, retry } = useAuth();
  if (loading)
    return (
      <div className="state-screen" role="status">
        Preparando tu cuenta…
      </div>
    );
  if (error)
    return (
      <div className="state-screen">
        <h1>No pudimos cargar tu cuenta</h1>
        <p role="alert">{error}</p>
        <button className="primary-button" onClick={retry}>
          Reintentar
        </button>
        <Link className="text-link" to="/salir">
          Cerrar sesión
        </Link>
      </div>
    );
  if (!session) return <Navigate to="/ingresar" replace />;
  if (!profile) return <div className="state-screen">Tu perfil no está disponible.</div>;
  if (roles && !roles.includes(profile.role))
    return (
      <div className="state-screen">
        <h1>Acceso restringido</h1>
        <p>Tu cuenta no tiene permisos para esta sección.</p>
        <Link className="text-link" to="/cuenta">
          Volver a mi cuenta
        </Link>
      </div>
    );
  return <Outlet />;
}
const roleNames: Record<Role, string> = {
  cliente: "Cliente",
  cocina: "Cocina",
  repartidor: "Repartidor",
  administrador: "Administrador",
};
const roleRoutes: Record<Role, string> = {
  cliente: "/cuenta",
  cocina: "/cocina",
  repartidor: "/repartidor",
  administrador: "/administracion",
};

export function SignOut() {
  const { session } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!session) return <Navigate to="/ingresar" replace />;
  return (
    <div className="state-screen">
      <h1>¿Quieres cerrar sesión?</h1>
      <p>Podrás volver a entrar cuando quieras.</p>
      {error && <p role="alert">{error}</p>}
      <button
        className="primary-button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const { error } = await supabase.auth.signOut({ scope: "local" });
            if (error) setError("No pudimos cerrar la sesión. Inténtalo otra vez.");
          } catch {
            setError("No pudimos conectar. Inténtalo otra vez.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Cerrando…" : "Sí, cerrar sesión"}
      </button>
      <Link className="text-link" to="/cuenta">
        Volver a mi cuenta
      </Link>
    </div>
  );
}

export default function Account({ title = "Tu lugar en Brasa." }: { title?: string }) {
  const { session, profile } = useAuth();
  if (!profile) return null;
  return (
    <main className="min-h-screen bg-[#f6f3ed] px-6 py-8 text-[#26231f] sm:px-12">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-5 border-b border-[#ded8ce] pb-6">
          <Link to="/cuenta" className="brand text-[#26231f]">
            BRASA<span>.</span>
          </Link>
          <div className="flex items-center gap-5 text-sm">
            <span className="rounded-full bg-[#ece5d8] px-4 py-2">{roleNames[profile.role]}</span>
            <Link to="/salir" className="text-link">
              Cerrar sesión
            </Link>
          </div>
        </header>
        <section className="py-16 sm:py-24">
          <p className="eyebrow text-[#ad3326]">MI CUENTA</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-6xl">{title}</h1>
          <p className="mt-5 text-lg text-[#756d62]">
            Hola, {profile.display_name || "bienvenido"}. Tu sesión está iniciada.
          </p>
          <p className="mt-2 break-all text-sm text-[#756d62]">{session?.user.email}</p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            <article className="rounded-2xl border border-[#ded8ce] bg-white p-7">
              <p className="eyebrow text-[#ad3326]">FASE 02</p>
              <h2 className="mt-3 text-xl font-semibold">Tu cuenta ya está lista</h2>
              <p className="mt-3 text-sm leading-6 text-[#756d62]">
                El rol se lee de la base de datos y no se puede cambiar desde tu perfil. Los
                permisos de acceso se aplican también en Supabase.
              </p>
              <Link to="/restablecer" className="text-link mt-5 inline-block">
                Cambiar contraseña
              </Link>
            </article>
            <article className="rounded-2xl border border-dashed border-[#cfc5b6] p-7">
              <p className="eyebrow text-[#756d62]">LO QUE VIENE</p>
              <h2 className="mt-3 text-xl font-semibold">Estamos encendiendo las brasas</h2>
              <p className="mt-3 text-sm leading-6 text-[#756d62]">
                La carta, los pedidos, las reservas y los paneles operativos se implementarán en las
                siguientes fases. Todavía no puedes hacer pedidos ni reservas.
              </p>
            </article>
          </div>
          <Link className="primary-button mr-3 mt-7 inline-flex" to="/carta">
            Ver la carta y pedir
          </Link>
          {profile.role !== "cliente" && (
            <Link className="primary-button mt-7 inline-flex" to={roleRoutes[profile.role]}>
              Ir a mi espacio de {roleNames[profile.role].toLowerCase()}
            </Link>
          )}
        </section>
      </div>
    </main>
  );
}
