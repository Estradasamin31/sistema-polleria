import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { supabase } from "../lib/supabase";
import { Mascot } from "../components/Art";

type Slot = { slot_start: string; free: number };
type Reservation = {
  id: string;
  starts_at: string;
  ends_at: string;
  people: number;
  comment: string;
  status: "pendiente" | "confirmada" | "atendida" | "cancelada";
};

const TZ = "America/Lima";
// "sv-SE" produce AAAA-MM-DD, el formato que espera <input type="date">.
const limaDay = (ms: number) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: TZ });
const hour = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-PE", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("es-PE", { timeZone: TZ, dateStyle: "medium", timeStyle: "short" });

export default function Reservas() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const today = limaDay(Date.now());
  const lastDay = limaDay(Date.now() + 90 * 86_400_000);

  const [day, setDay] = useState(today);
  const [people, setPeople] = useState(2);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState("");
  const [chosen, setChosen] = useState("");
  const [mine, setMine] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);

  const loadMine = useCallback(async () => {
    if (!userId) return;
    try {
      const { data, error: err } = await supabase
        .from("reservations")
        .select("id, starts_at, ends_at, people, comment, status")
        .eq("customer_id", userId)
        .order("starts_at", { ascending: false })
        .limit(20);
      if (err) setLoadError("No pudimos cargar tus reservas. Inténtalo otra vez.");
      else {
        setMine(data as Reservation[]);
        setLoadError("");
      }
    } catch {
      setLoadError("No pudimos conectar. Revisa tu conexión.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const loadSlots = useCallback(async () => {
    if (!day || day < today || day > lastDay) {
      setSlots([]);
      return;
    }
    setSlotsLoading(true);
    setSlotsError("");
    try {
      const { data, error: err } = await supabase.rpc("reservation_availability", { p_day: day });
      if (err) setSlotsError("No pudimos consultar los horarios.");
      else setSlots(data as Slot[]);
    } catch {
      setSlotsError("No pudimos conectar. Revisa tu conexión.");
    } finally {
      setSlotsLoading(false);
    }
  }, [day, today, lastDay]);

  useEffect(() => {
    loadMine();
  }, [loadMine, attempt]);

  useEffect(() => {
    setChosen("");
    loadSlots();
  }, [loadSlots, attempt]);

  // Seguimiento en vivo: si administración confirma o cancela, la lista se actualiza sola.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`reservas-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reservations", filter: `customer_id=eq.${userId}` },
        () => {
          loadMine();
          loadSlots();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, loadMine, loadSlots]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!chosen) {
      setError("Elige un horario.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    const comment = String(new FormData(event.currentTarget).get("comment") || "").trim();
    try {
      const { error: err } = await supabase.rpc("create_reservation", {
        p_starts_at: chosen,
        p_people: people,
        p_comment: comment,
      });
      if (err) {
        setError(`No se pudo reservar: ${err.message}`);
        setAttempt((n) => n + 1);
        return;
      }
      setMessage("¡Reserva enviada! Te avisaremos cuando administración la confirme.");
      event.currentTarget.reset();
      setAttempt((n) => n + 1);
    } catch {
      setError("No pudimos conectar. Revisa Mis reservas antes de volver a enviar.");
      setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id: string) {
    if (!window.confirm("¿Cancelar esta reserva?")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error: err } = await supabase.rpc("set_reservation_status", {
        p_id: id,
        p_status: "cancelada",
      });
      if (err) setError(`No se pudo cancelar: ${err.message}`);
      else setMessage("Reserva cancelada.");
      setAttempt((n) => n + 1);
    } catch {
      setError("No pudimos conectar. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  }

  if (loading)
    return (
      <div className="state-screen" role="status">
        Cargando tus reservas…
      </div>
    );

  return (
    <main className="pollitos-bg min-h-screen px-5 py-8 text-[#26231f] sm:px-12">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center justify-between border-b border-[#ded8ce] pb-6">
          <Link to="/carta" className="brand flex items-center gap-2 text-[#26231f]">
            <Mascot plate={false} className="h-10 w-10" />
            <span className="text-[#26231f]">
              BRASA<span>.</span>
            </span>
          </Link>
          <Link to="/carta" className="text-link">
            Volver a la carta
          </Link>
        </header>

        <h1 className="mt-10 text-4xl font-semibold tracking-tight">📅 Reserva tu mesa.</h1>
        <p className="mt-3 text-[#756d62]">
          Cada reserva dura 90 minutos. Atendemos de 12:00 a 23:00 (hora de Lima).
        </p>

        {error && (
          <p className="notice error mt-6" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="notice mt-6" role="status">
            {message}
          </p>
        )}
        {loadError && (
          <p className="notice error mt-6" role="alert">
            {loadError}{" "}
            <button type="button" className="text-link" onClick={() => setAttempt((n) => n + 1)}>
              Reintentar
            </button>
          </p>
        )}

        <form onSubmit={submit} className="mt-8 space-y-5">
          <label className="field">
            Fecha
            <input
              type="date"
              required
              min={today}
              max={lastDay}
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </label>
          <label className="field">
            Personas (1 a 40)
            <input
              type="number"
              required
              min={1}
              max={40}
              value={people}
              onChange={(e) => {
                setPeople(Math.min(40, Math.max(1, Number(e.target.value) || 1)));
                setChosen("");
              }}
            />
          </label>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Horario</legend>
            {slotsLoading && (
              <p className="text-sm text-[#756d62]" role="status">
                Consultando disponibilidad…
              </p>
            )}
            {slotsError && (
              <p className="notice error" role="alert">
                {slotsError}
              </p>
            )}
            {!slotsLoading && !slotsError && slots.length === 0 && (
              <p className="text-sm text-[#756d62]">No quedan horarios para esta fecha.</p>
            )}
            <div className="flex flex-wrap gap-2">
              {slots.map((s) => {
                const enough = s.free >= people;
                return (
                  <button
                    key={s.slot_start}
                    type="button"
                    disabled={!enough}
                    aria-pressed={chosen === s.slot_start}
                    title={enough ? `${s.free} lugares libres` : "No alcanzan los lugares"}
                    onClick={() => setChosen(s.slot_start)}
                    className={`cursor-pointer rounded-full border px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 ${
                      chosen === s.slot_start
                        ? "border-[#b73b28] bg-[#b73b28] text-white"
                        : "border-[#ded8ce] bg-white"
                    }`}
                  >
                    {hour(s.slot_start)}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="field">
            Comentario (opcional)
            <input name="comment" maxLength={1000} placeholder="Cumpleaños, silla para bebé…" />
          </label>
          <button type="submit" className="primary-button w-full" disabled={busy || !chosen}>
            {busy ? "Procesando…" : "🍗 Reservar mesa"}
          </button>
        </form>

        <section className="mt-12">
          <h2 className="text-2xl font-semibold">🗓️ Mis reservas</h2>
          {mine.length === 0 && <p className="mt-3 text-[#756d62]">Aún no tienes reservas.</p>}
          {mine.map((r) => {
            const canCancel =
              (r.status === "pendiente" || r.status === "confirmada") &&
              new Date(r.starts_at) > new Date();
            return (
              <article
                key={r.id}
                className="mt-4 rounded-2xl border border-[#ded8ce] bg-white p-6"
              >
                <p className="font-semibold">
                  {dateTime(r.starts_at)} · {r.people} {r.people === 1 ? "persona" : "personas"}
                </p>
                <p className="mt-1 text-sm text-[#756d62]">
                  Estado: {r.status}
                  {r.comment && ` · ${r.comment}`}
                </p>
                {canCancel && (
                  <button
                    type="button"
                    className="text-link mt-3"
                    disabled={busy}
                    onClick={() => cancel(r.id)}
                  >
                    Cancelar reserva
                  </button>
                )}
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}
