import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { Loading, Notices, cardCls, limaDateTime, orderStatusClass, useLive, useNotice } from "../staff/common";

type Reservation = {
  id: string;
  starts_at: string;
  people: number;
  comment: string;
  status: "pendiente" | "confirmada" | "atendida" | "cancelada";
  profiles: { display_name: string } | null;
};

export default function Reservas() {
  const [rows, setRows] = useState<Reservation[]>([]);
  const [filter, setFilter] = useState<"proximas" | "todas">("proximas");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const notice = useNotice();

  const load = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("reservations")
        .select("id, starts_at, people, comment, status, profiles(display_name)")
        .order("starts_at", { ascending: false })
        .limit(100);
      if (error) notice.fail("No pudimos cargar las reservas.");
      else setRows(data as unknown as Reservation[]);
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
  useLive(["reservations"], load);

  async function setStatus(id: string, status: string, done: string) {
    setBusy(true);
    try {
      const { error } = await supabase.rpc("set_reservation_status", { p_id: id, p_status: status });
      if (error) notice.fail(error.message);
      else notice.ok(done);
      await load();
    } catch {
      notice.fail("Sin conexión.");
    } finally {
      setBusy(false);
    }
  }

  const cutoff = Date.now() - 3 * 3_600_000;
  const visible = rows
    .filter((r) => (filter === "todas" ? true : new Date(r.starts_at).getTime() > cutoff && r.status !== "cancelada"))
    .sort((a, b) => (filter === "proximas" ? a.starts_at.localeCompare(b.starts_at) : b.starts_at.localeCompare(a.starts_at)));

  return (
    <div className="mt-6">
      <nav className="flex gap-2" aria-label="Filtro de reservas">
        {(["proximas", "todas"] as const).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`rounded-full border px-4 py-2 text-sm ${
              filter === f ? "border-[#b73b28] bg-[#b73b28] text-white" : "border-[#ded8ce] bg-white"
            }`}
          >
            {f === "proximas" ? "Próximas" : "Todas"}
          </button>
        ))}
      </nav>
      <Notices error={notice.error} message={notice.message} />
      {loading ? (
        <Loading text="Cargando reservas…" />
      ) : visible.length === 0 ? (
        <p className="mt-6 text-[#756d62]">No hay reservas en esta vista.</p>
      ) : (
        <div className="mt-6 space-y-4">
          {visible.map((r) => (
            <article key={r.id} className={cardCls}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">
                    {limaDateTime(r.starts_at)} · {r.people} {r.people === 1 ? "persona" : "personas"}
                  </p>
                  <p className="text-sm text-[#756d62]">
                    {r.profiles?.display_name || "Cliente"}
                    {r.comment && ` · ${r.comment}`}
                  </p>
                </div>
                <span className={`status-badge ${r.status === "cancelada" ? "bad" : r.status === "atendida" ? "good" : orderStatusClass(r.status)}`}>
                  {r.status}
                </span>
              </div>
              {(r.status === "pendiente" || r.status === "confirmada") && (
                <div className="mt-4 flex flex-wrap gap-3">
                  {r.status === "pendiente" && (
                    <button type="button" className="primary-button px-4 py-2 text-sm" disabled={busy} onClick={() => setStatus(r.id, "confirmada", "Reserva confirmada.")}>
                      ✔ Confirmar
                    </button>
                  )}
                  {r.status === "confirmada" && (
                    <button type="button" className="primary-button px-4 py-2 text-sm" disabled={busy} onClick={() => setStatus(r.id, "atendida", "Reserva atendida.")}>
                      🍽️ Marcar atendida
                    </button>
                  )}
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy}
                    onClick={() => window.confirm("¿Cancelar esta reserva?") && setStatus(r.id, "cancelada", "Reserva cancelada.")}
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
