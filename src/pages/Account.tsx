import { useState } from "react";
import { Link, Navigate, Outlet } from "react-router";
import { useAuth, type Role } from "../auth/AuthProvider";
import { supabase } from "../lib/supabase";
import { Mascot } from "../components/Art";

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

export default function Account({ title }: { title?: string }) {
  const { session, profile } = useAuth();
  if (!profile) return null;
  const staff = profile.role !== "cliente";
  const name = profile.display_name || "bienvenido";
  const actions = [
    { to: "/carta", icon: "🍗", title: "Ver la carta", text: "Pollo a la brasa, parrillas, combos y más." },
    { to: "/delivery", icon: "🛵", title: "Mis pedidos", text: "Pide delivery y sigue tu pedido en vivo." },
    { to: "/reservas", icon: "📅", title: "Reservar mesa", text: "Elige día y hora para venir con los tuyos." },
  ];
  return (
    <main className="pollitos-bg min-h-screen px-6 py-8 text-[#26231f] sm:px-12">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-5 border-b border-[#ded8ce] pb-6">
          <Link to="/carta" className="brand flex items-center gap-2 text-[#26231f]">
            <Mascot plate={false} className="h-10 w-10" />
            <span className="text-[#26231f]">
              BRASA<span>.</span>
            </span>
          </Link>
          <div className="flex items-center gap-5 text-sm">
            {staff && (
              <span className="rounded-full bg-[#efb745] px-4 py-2 font-semibold">
                {roleNames[profile.role]}
              </span>
            )}
            <Link to="/salir" className="text-link">
              Cerrar sesión
            </Link>
          </div>
        </header>

        <section className="hero-card mt-8">
          <div className="relative z-10">
            <p className="text-sm font-semibold tracking-widest text-[#ffe2a0]">
              {title ? title.toUpperCase() : "BIENVENIDO A BRASA"}
            </p>
            <h1 className="mt-2 text-4xl font-semibold capitalize tracking-tight sm:text-5xl">
              ¡Hola, {name}!
            </h1>
            <p className="mt-3 max-w-sm text-white/85">¿Qué se te antoja hoy?</p>
          </div>
          <Mascot className="mascot" />
        </section>

        <div className="mt-8 grid gap-5 sm:grid-cols-3">
          {actions.map((a) => (
            <Link
              key={a.to}
              to={a.to}
              className="block rounded-2xl border border-[#ded8ce] bg-white p-7 transition hover:-translate-y-1 hover:shadow-xl"
            >
              <span className="text-4xl" aria-hidden="true">
                {a.icon}
              </span>
              <h2 className="mt-3 text-xl font-semibold">{a.title}</h2>
              <p className="mt-2 text-sm leading-6 text-[#756d62]">{a.text}</p>
            </Link>
          ))}
        </div>

        {staff && (
          <Link className="primary-button mt-6 inline-flex" to={roleRoutes[profile.role]}>
            Ir a mi espacio de {roleNames[profile.role].toLowerCase()}
          </Link>
        )}

        <section className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ded8ce] bg-white/80 p-6 text-sm">
          <p className="break-all text-[#756d62]">
            Tu correo: <span className="font-semibold text-[#26231f]">{session?.user.email}</span>
          </p>
          <Link to="/restablecer" className="text-link">
            Cambiar contraseña
          </Link>
        </section>
      </div>
    </main>
  );
}
