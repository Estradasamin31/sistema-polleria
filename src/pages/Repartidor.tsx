import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { supabase } from "../lib/supabase";
import { Loading, Notices, StaffShell, cardCls, limaDateTime, money, useLive, useNotice } from "./staff/common";

type Item = { product_name: string; quantity: number; note: string };
type Order = {
  id: string;
  customer_name: string;
  phone: string;
  address: string;
  reference: string;
  payment_method: string;
  payment_verified: boolean;
  status: string;
  total: number;
  created_at: string;
  order_items: Item[];
};

export default function Repartidor() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const notice = useNotice();

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const { data, error } = await supabase
        .from("orders")
        .select(
          "id, customer_name, phone, address, reference, payment_method, payment_verified, status, total, created_at, order_items(product_name, quantity, note)",
        )
        .eq("courier_id", userId)
        .in("status", ["en preparación", "en camino"])
        .order("created_at");
      if (error) notice.fail("No pudimos cargar tus entregas. Reintenta en unos segundos.");
      else setOrders(data as unknown as Order[]);
    } catch {
      notice.fail("Sin conexión. Reintentando cuando vuelva internet.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);
  useLive(["orders"], load);

  async function move(id: string, status: "en camino" | "entregado") {
    if (status === "entregado" && !window.confirm("¿Confirmas que entregaste el pedido?")) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("manage_order", { p_id: id, p_status: status });
      if (error) notice.fail(error.message);
      else notice.ok(status === "entregado" ? "¡Entrega registrada!" : "Pedido en camino.");
      await load();
    } catch {
      notice.fail("Sin conexión. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <StaffShell title="🛵 Mis entregas">
      <p className="mt-2 text-[#756d62]">Solo ves los pedidos que administración te asignó.</p>
      <Notices error={notice.error} message={notice.message} />
      {loading ? (
        <Loading text="Cargando entregas…" />
      ) : orders.length === 0 ? (
        <p className="mt-8 text-[#756d62]">No tienes entregas asignadas. ¡Buen momento para un descanso! ☕</p>
      ) : (
        <div className="mt-8 space-y-4">
          {orders.map((o) => (
            <article key={o.id} className={cardCls}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">
                    {o.customer_name} · Pedido {o.id.slice(0, 6).toUpperCase()}
                  </p>
                  <p className="text-sm text-[#756d62]">{limaDateTime(o.created_at)}</p>
                </div>
                <span className="status-badge">{o.status}</span>
              </div>
              <p className="mt-3">📍 {o.address}</p>
              {o.reference && <p className="text-sm text-[#756d62]">Referencia: {o.reference}</p>}
              <div className="mt-3 flex flex-wrap gap-4 text-sm">
                <a className="text-link" href={`tel:${o.phone}`}>
                  📞 Llamar {o.phone}
                </a>
                <a
                  className="text-link"
                  target="_blank"
                  rel="noreferrer"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address)}`}
                >
                  🗺️ Abrir en el mapa
                </a>
              </div>
              <ul className="mt-4 space-y-1 text-sm">
                {o.order_items.map((item, i) => (
                  <li key={i}>
                    {item.quantity}× {item.product_name}
                    {item.note && <span className="text-[#b73b28]"> · 📝 {item.note}</span>}
                  </li>
                ))}
              </ul>
              <p className="mt-4 rounded-lg bg-[#fbf3e2] p-3 font-semibold">
                {o.payment_method === "contraentrega"
                  ? `💵 Cobrar ${money.format(Number(o.total))} al entregar`
                  : o.payment_verified
                    ? `✅ Pagado por ${o.payment_method} (${money.format(Number(o.total))})`
                    : `⏳ Pago por ${o.payment_method} sin validar: consulta con administración`}
              </p>
              {o.status === "en preparación" && (
                <button type="button" className="primary-button mt-4 w-full" disabled={busy} onClick={() => move(o.id, "en camino")}>
                  🛵 Salí a entregar
                </button>
              )}
              {o.status === "en camino" && (
                <button type="button" className="primary-button mt-4 w-full" disabled={busy} onClick={() => move(o.id, "entregado")}>
                  ✅ Marcar como entregado
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </StaffShell>
  );
}
