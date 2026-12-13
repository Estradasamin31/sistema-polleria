import { useCallback, useEffect, useState } from "react";
import { useAuth, type Role } from "../../auth/AuthProvider";
import { supabase } from "../../lib/supabase";
import { Loading, Notices, cardCls, limaDateTime, useNotice } from "../staff/common";

type User = { id: string; email: string; display_name: string; role: Role; created_at: string };
const ROLES: { id: Role; label: string }[] = [
  { id: "cliente", label: "Cliente" },
  { id: "cocina", label: "Cocina" },
  { id: "repartidor", label: "Repartidor" },
  { id: "administrador", label: "Administrador" },
];

export default function Usuarios() {
  const { session } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const notice = useNotice();

  const load = useCallback(async () => {
    try {
      const { data, error } = await supabase.rpc("admin_list_users");
      if (error) notice.fail(`No pudimos cargar los usuarios: ${error.message}`);
      else setUsers(data as User[]);
    } catch {
      notice.fail("Sin conexión.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function changeRole(user: User, role: Role) {
    const label = ROLES.find((r) => r.id === role)?.label;
    if (!window.confirm(`¿Dar el rol "${label}" a ${user.email}?`)) return load();
    setBusy(true);
    try {
      const { error } = await supabase.rpc("set_user_role", { p_user: user.id, p_role: role });
      if (error) notice.fail(error.message);
      else notice.ok("Rol actualizado. La persona debe recargar la página para verlo.");
      await load();
    } catch {
      notice.fail("Sin conexión.");
    } finally {
      setBusy(false);
    }
  }

  const q = query.trim().toLowerCase();
  const visible = users.filter((u) => !q || u.email.toLowerCase().includes(q) || u.display_name.toLowerCase().includes(q));

  return (
    <div className="mt-6">
      <p className="text-sm text-[#756d62]">
        Aquí das el rol de cocina, repartidor o administrador a una cuenta que ya se registró. No puedes cambiar tu propio rol.
      </p>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Buscar por correo o nombre"
        aria-label="Buscar usuario"
        className="mt-4 w-full rounded-lg border border-[#ded8ce] bg-white p-3"
      />
      <Notices error={notice.error} message={notice.message} />
      {loading ? (
        <Loading text="Cargando usuarios…" />
      ) : (
        <div className="mt-5 space-y-3">
          {visible.length === 0 && <p className="text-[#756d62]">No hay resultados.</p>}
          {visible.map((u) => (
            <article key={u.id} className={`${cardCls} flex flex-wrap items-center justify-between gap-3 !p-4`}>
              <div className="min-w-48">
                <p className="font-semibold">{u.display_name || "Sin nombre"}</p>
                <p className="break-all text-sm text-[#756d62]">
                  {u.email} · desde {limaDateTime(u.created_at)}
                </p>
              </div>
              <select
                aria-label={`Rol de ${u.email}`}
                value={u.role}
                disabled={busy || u.id === session?.user.id}
                onChange={(e) => changeRole(u, e.target.value as Role)}
                className="rounded-lg border border-[#ded8ce] bg-white p-2 text-sm"
              >
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
