import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { Loading, Notices, cardCls, money, useLive, useNotice } from "../staff/common";

type Summary = {
  sales_today: number;
  orders_today: number;
  active_orders: number;
  reservations_today: number;
  top_products: { name: string; units: number }[];
};

export default function Resumen() {
  const [data, setData] = useState<Summary | null>(null);
  const notice = useNotice();

  const load = useCallback(async () => {
    try {
      const { data: d, error } = await supabase.rpc("admin_summary");
      if (error) notice.fail(`No pudimos cargar el resumen: ${error.message}`);
      else setData(d as Summary);
    } catch {
      notice.fail("Sin conexión.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useLive(["orders", "reservations"], load);

  if (!data) return notice.error ? <Notices error={notice.error} message="" /> : <Loading />;
  const cards = [
    { icon: "💰", label: "Ventas de hoy", value: money.format(Number(data.sales_today)) },
    { icon: "🧾", label: "Pedidos de hoy", value: String(data.orders_today) },
    { icon: "🔥", label: "Pedidos activos", value: String(data.active_orders) },
    { icon: "📅", label: "Reservas de hoy", value: String(data.reservations_today) },
  ];
  return (
    <div className="mt-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className={cardCls}>
            <p className="text-3xl" aria-hidden="true">
              {c.icon}
            </p>
            <p className="mt-2 text-sm text-[#756d62]">{c.label}</p>
            <p className="text-3xl font-semibold">{c.value}</p>
          </div>
        ))}
      </div>
      <section className={`${cardCls} mt-6`}>
        <h2 className="text-xl font-semibold">🏆 Más vendidos (últimos 30 días)</h2>
        {data.top_products.length === 0 ? (
          <p className="mt-3 text-[#756d62]">Todavía no hay ventas registradas.</p>
        ) : (
          <ol className="mt-4 space-y-2">
            {data.top_products.map((p, i) => (
              <li key={p.name} className="flex justify-between gap-3">
                <span>
                  {i + 1}. {p.name}
                </span>
                <span className="font-semibold">{p.units} u.</span>
              </li>
            ))}
          </ol>
        )}
      </section>
      <p className="mt-4 text-xs text-[#756d62]">Las ventas excluyen pedidos cancelados. Horario de Lima.</p>
    </div>
  );
}
