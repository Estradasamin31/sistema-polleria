import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { Loading, Notices, StaffShell, cardCls, limaDateTime, useLive, useMinutesSince, useNotice } from "./staff/common";

type Item = { product_name: string; quantity: number; note: string };
type Order = {
  id: string;
  customer_name: string;
  status: string;
  created_at: string;
  order_items: Item[];
};

function Ticket({ order, onStart, busy }: { order: Order; onStart?: () => void; busy: boolean }) {
  const minutes = useMinutesSince(order.created_at);
  return (
    <article className={cardCls}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold">Pedido {order.id.slice(0, 6).toUpperCase()}</p>
          <p className="text-sm text-[#756d62]">
            {order.customer_name} · {limaDateTime(order.created_at)}
          </p>
        </div>
        <span className={`status-badge ${minutes > 25 ? "bad" : ""}`}>⏱ {minutes} min</span>
      </div>
      <ul className="mt-4 space-y-2">
        {order.order_items.map((item, i) => (
          <li key={i} className="text-base">
            <span className="mr-2 inline-block min-w-8 rounded-md bg-[#efb745] px-2 py-0.5 text-center font-bold">
              {item.quantity}×
            </span>
            {item.product_name}
            {item.note && <span className="block pl-12 text-sm text-[#b73b28]">📝 {item.note}</span>}
          </li>
        ))}
      </ul>
      {onStart && (
        <button type="button" className="primary-button mt-5 w-full" disabled={busy} onClick={onStart}>
          🔥 Empezar a preparar
        </button>
      )}
    </article>
  );
}

export default function Cocina() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const notice = useNotice();

  const load = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("orders")
        .select("id, customer_name, status, created_at, order_items(product_name, quantity, note)")
        .in("status", ["confirmado", "en preparación"])
        .order("created_at");
      if (error) notice.fail("No pudimos cargar los pedidos. Reintenta en unos segundos.");
      else setOrders(data as unknown as Order[]);
    } catch {
      notice.fail("Sin conexión. Reintentando cuando vuelva internet.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useLive(["orders"], load);

  async function start(id: string) {
    setBusy(true);
    try {
      const { error } = await supabase.rpc("manage_order", { p_id: id, p_status: "en preparación" });
      if (error) notice.fail(error.message);
      else notice.ok("Pedido en preparación.");
      await load();
    } catch {
      notice.fail("Sin conexión. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  }

  const todo = orders.filter((o) => o.status === "confirmado");
  const cooking = orders.filter((o) => o.status === "en preparación");

  return (
    <StaffShell title="🔥 Cocina" wide>
      <p className="mt-2 text-[#756d62]">Los pedidos nuevos aparecen solos. No hace falta recargar.</p>
      <Notices error={notice.error} message={notice.message} />
      {loading ? (
        <Loading text="Cargando pedidos…" />
      ) : (
        <div className="mt-8 grid gap-8 md:grid-cols-2">
          <section aria-labelledby="por-preparar">
            <h2 id="por-preparar" className="text-xl font-semibold">
              Por preparar ({todo.length})
            </h2>
            <div className="mt-4 space-y-4">
              {todo.length === 0 && <p className="text-[#756d62]">No hay pedidos esperando. 🎉</p>}
              {todo.map((o) => (
                <Ticket key={o.id} order={o} busy={busy} onStart={() => start(o.id)} />
              ))}
            </div>
          </section>
          <section aria-labelledby="en-prep">
            <h2 id="en-prep" className="text-xl font-semibold">
              En preparación ({cooking.length})
            </h2>
            <div className="mt-4 space-y-4">
              {cooking.length === 0 && <p className="text-[#756d62]">Nada en el fuego por ahora.</p>}
              {cooking.map((o) => (
                <Ticket key={o.id} order={o} busy={busy} />
              ))}
            </div>
          </section>
        </div>
      )}
    </StaffShell>
  );
}
