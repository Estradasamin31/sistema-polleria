import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import { Loading, Notices, cardCls, inputCls, money, useNotice } from "../staff/common";

type Zone = { id: string; name: string; fee: number; active: boolean };
type Settings = { opens_at: string; closes_at: string; capacity: number; slot_minutes: number };

export default function Local() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const notice = useNotice();

  const load = useCallback(async () => {
    try {
      const [z, s] = await Promise.all([
        supabase.from("delivery_zones").select("id, name, fee, active").order("fee"),
        supabase.from("business_settings").select("opens_at, closes_at, capacity, slot_minutes").single(),
      ]);
      if (z.error || s.error) notice.fail("No pudimos cargar la configuración.");
      else {
        setZones(z.data as Zone[]);
        setSettings(s.data as Settings);
      }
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

  async function run(action: () => PromiseLike<{ error: { message: string; code?: string } | null }>, done: string) {
    setBusy(true);
    try {
      const { error } = await action();
      if (error)
        notice.fail(
          error.code === "23503" ? "Esa zona ya tiene pedidos. Mejor desactívala." : error.code === "23505" ? "Ya existe una zona con ese nombre." : error.message,
        );
      else {
        notice.ok(done);
        await load();
        return true;
      }
    } catch {
      notice.fail("Sin conexión. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
    return false;
  }

  async function addZone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const v = new FormData(form);
    if (await run(() => supabase.from("delivery_zones").insert({ name: String(v.get("name")).trim(), fee: Number(v.get("fee")) }), "Zona creada.")) form.reset();
  }

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const v = new FormData(event.currentTarget);
    run(
      () =>
        supabase
          .from("business_settings")
          .update({
            opens_at: String(v.get("opens")),
            closes_at: String(v.get("closes")),
            capacity: Number(v.get("capacity")),
            slot_minutes: Number(v.get("slot")),
          })
          .eq("id", true),
      "Horario y aforo guardados.",
    );
  }

  if (loading) return <Loading text="Cargando…" />;
  const hhmm = (t: string) => t.slice(0, 5);

  return (
    <div className="mt-6 space-y-10">
      <Notices error={notice.error} message={notice.message} />
      <section>
        <h2 className="text-2xl font-semibold">🕒 Horario y aforo para reservas</h2>
        {settings && (
          <form key={JSON.stringify(settings)} onSubmit={saveSettings} className={`${cardCls} mt-4 grid gap-4 sm:grid-cols-2`}>
            <label className="field">
              Abre
              <input name="opens" type="time" required defaultValue={hhmm(settings.opens_at)} />
            </label>
            <label className="field">
              Cierra
              <input name="closes" type="time" required defaultValue={hhmm(settings.closes_at)} />
            </label>
            <label className="field">
              Aforo (personas)
              <input name="capacity" type="number" min={1} max={500} required defaultValue={settings.capacity} />
            </label>
            <label className="field">
              Duración de cada reserva (minutos)
              <input name="slot" type="number" min={15} max={240} step={15} required defaultValue={settings.slot_minutes} />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="primary-button px-6 py-2" disabled={busy}>
                Guardar horario
              </button>
            </div>
          </form>
        )}
      </section>

      <section>
        <h2 className="text-2xl font-semibold">🛵 Zonas de delivery</h2>
        <form onSubmit={addZone} className="mt-4 flex flex-wrap gap-3">
          <input name="name" required maxLength={80} placeholder="Nombre de la zona" aria-label="Nombre de la zona" className={`${inputCls} flex-1`} />
          <input name="fee" type="number" min={0} step="0.50" required placeholder="Envío S/" aria-label="Costo de envío" className={`${inputCls} w-32`} />
          <button type="submit" className="primary-button px-5 py-2 text-sm" disabled={busy}>
            ➕ Agregar
          </button>
        </form>
        <div className="mt-4 space-y-3">
          {zones.map((z) => (
            <form
              key={`${z.id}-${z.name}-${z.fee}-${z.active}`}
              className={`${cardCls} flex flex-wrap items-center gap-3 !p-4`}
              onSubmit={(e) => {
                e.preventDefault();
                const v = new FormData(e.currentTarget);
                run(() => supabase.from("delivery_zones").update({ name: String(v.get("name")).trim(), fee: Number(v.get("fee")), active: v.get("active") === "on" }).eq("id", z.id), "Zona guardada.");
              }}
            >
              <input name="name" required maxLength={80} defaultValue={z.name} aria-label="Nombre" className={`${inputCls} flex-1`} />
              <input name="fee" type="number" min={0} step="0.50" required defaultValue={z.fee} aria-label="Envío" className={`${inputCls} w-28`} />
              <label className="flex items-center gap-2 text-sm">
                <input name="active" type="checkbox" defaultChecked={z.active} /> Activa
              </label>
              <span className="text-sm text-[#756d62]">{money.format(Number(z.fee))}</span>
              <button type="submit" className="text-link" disabled={busy}>
                Guardar
              </button>
              <button type="button" className="text-link" disabled={busy} onClick={() => window.confirm(`¿Borrar la zona "${z.name}"?`) && run(() => supabase.from("delivery_zones").delete().eq("id", z.id), "Zona borrada.")}>
                Borrar
              </button>
            </form>
          ))}
        </div>
      </section>
    </div>
  );
}
