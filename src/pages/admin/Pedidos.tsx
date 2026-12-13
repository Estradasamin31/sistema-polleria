import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { Loading, Notices, cardCls, limaDateTime, money, orderStatusClass, selectCls, useLive, useNotice } from "../staff/common";

type Item = { product_name: string; quantity: number; unit_price: number; note: string };
type Order = {
  id: string;
  customer_name: string;
  phone: string;
  address: string;
  reference: string;
  payment_method: string;
  payment_verified: boolean;
  status: string;
  subtotal: number;
  delivery_fee: number;
  total: number;
  courier_id: string | null;
  created_at: string;
  order_items: Item[];
};
type Courier = { id: string; display_name: string; email: string };
type Receipt = { order_id: string; object_path: string };

const ACTIVE = ["pendiente", "confirmado", "en preparación", "en camino"];
const FILTERS: { id: string; label: string }[] = [
  { id: "activos", label: "Activos" },
  { id: "entregado", label: "Entregados" },
  { id: "cancelado", label: "Cancelados" },
  { id: "todos", label: "Todos" },
];

export default function Pedidos() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [filter, setFilter] = useState("activos");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const notice = useNotice();

  const load = useCallback(async () => {
    try {
      const [o, r, u] = await Promise.all([
        supabase
          .from("orders")
          .select(
            "id, customer_name, phone, address, reference, payment_method, payment_verified, status, subtotal, delivery_fee, total, courier_id, created_at, order_items(product_name, quantity, unit_price, note)",
          )
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("payment_receipts").select("order_id, object_path"),
        supabase.rpc("admin_list_users"),
      ]);
      if (o.error || r.error || u.error) notice.fail("No pudimos cargar los pedidos. Reintenta en unos segundos.");
      else {
        setOrders(o.data as unknown as Order[]);
        setReceipts(r.data as Receipt[]);
        setCouriers((u.data as (Courier & { role: string })[]).filter((x) => x.role === "repartidor"));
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
  useLive(["orders"], load);

  async function manage(id: string, status: string, opts: { courier?: string; verify?: boolean } = {}, done = "Pedido actualizado.") {
    setBusy(true);
    try {
      const { error } = await supabase.rpc("manage_order", {
        p_id: id,
        p_status: status,
        p_courier: opts.courier ?? null,
        p_verify_payment: opts.verify ?? false,
      });
      if (error) notice.fail(error.message);
      else notice.ok(done);
      await load();
    } catch {
      notice.fail("Sin conexión. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  }

  async function showReceipt(path: string) {
    const { data, error } = await supabase.storage.from("payment-receipts").createSignedUrl(path, 60);
    if (error || !data) notice.fail("No se pudo abrir el comprobante.");
    else window.open(data.signedUrl, "_blank", "noopener");
  }

  const visible = orders.filter((o) =>
    filter === "todos" ? true : filter === "activos" ? ACTIVE.includes(o.status) : o.status === filter,
  );

  return (
    <div className="mt-6">
      <nav className="flex flex-wrap gap-2" aria-label="Filtro de pedidos">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`rounded-full border px-4 py-2 text-sm ${
              filter === f.id ? "border-[#b73b28] bg-[#b73b28] text-white" : "border-[#ded8ce] bg-white"
            }`}
          >
            {f.label}
          </button>
        ))}
      </nav>
      <Notices error={notice.error} message={notice.message} />
      {loading ? (
        <Loading text="Cargando pedidos…" />
      ) : visible.length === 0 ? (
        <p className="mt-6 text-[#756d62]">No hay pedidos en esta vista.</p>
      ) : (
        <div className="mt-6 space-y-4">
          {visible.map((o) => {
            const receipt = receipts.find((r) => r.order_id === o.id);
            const needsPayment = o.payment_method !== "contraentrega";
            const terminal = o.status === "entregado" || o.status === "cancelado";
            return (
              <article key={o.id} className={cardCls}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold">
                      {o.customer_name} · {money.format(Number(o.total))}
                    </p>
                    <p className="text-sm text-[#756d62]">
                      Pedido {o.id.slice(0, 6).toUpperCase()} · {limaDateTime(o.created_at)}
                    </p>
                  </div>
                  <span className={`status-badge ${orderStatusClass(o.status)}`}>{o.status}</span>
                </div>
                <p className="mt-3 text-sm">
                  📍 {o.address}
                  {o.reference && ` (${o.reference})`} · 📞 {o.phone}
                </p>
                <ul className="mt-3 space-y-1 text-sm">
                  {o.order_items.map((item, i) => (
                    <li key={i}>
                      {item.quantity}× {item.product_name} — {money.format(Number(item.unit_price) * item.quantity)}
                      {item.note && <span className="text-[#b73b28]"> · 📝 {item.note}</span>}
                    </li>
                  ))}
                  <li className="text-[#756d62]">Envío: {money.format(Number(o.delivery_fee))}</li>
                </ul>

                <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                  <span className="rounded-full bg-[#ece5d8] px-3 py-1">
                    {o.payment_method === "contraentrega" ? "💵 Contraentrega" : `📱 ${o.payment_method}`}
                  </span>
                  {needsPayment &&
                    (o.payment_verified ? (
                      <span className="status-badge good">Pago validado</span>
                    ) : receipt ? (
                      <>
                        <button type="button" className="text-link" onClick={() => showReceipt(receipt.object_path)}>
                          Ver comprobante
                        </button>
                        {!terminal && (
                          <button
                            type="button"
                            className="primary-button px-4 py-2 text-sm"
                            disabled={busy}
                            onClick={() => {
                              if (window.confirm("¿El monto del comprobante coincide con el pedido?"))
                                manage(o.id, o.status, { verify: true }, "Pago validado.");
                            }}
                          >
                            ✅ Validar pago
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="status-badge bad">Sin comprobante</span>
                    ))}
                </div>

                {!terminal && (
                  <div className="mt-4 flex flex-wrap items-end gap-3">
                    <label className="text-sm">
                      Repartidor
                      <select
                        className={`${selectCls} !mt-1 !w-auto !p-2`}
                        value={o.courier_id ?? ""}
                        disabled={busy}
                        onChange={(e) => e.target.value && manage(o.id, o.status, { courier: e.target.value }, "Repartidor asignado.")}
                      >
                        <option value="">{couriers.length ? "Sin asignar" : "No hay repartidores"}</option>
                        {couriers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.display_name || c.email}
                          </option>
                        ))}
                      </select>
                    </label>
                    {o.status === "pendiente" && (
                      <button
                        type="button"
                        className="primary-button px-4 py-2 text-sm"
                        disabled={busy || (needsPayment && !o.payment_verified)}
                        title={needsPayment && !o.payment_verified ? "Valida el pago primero" : undefined}
                        onClick={() => manage(o.id, "confirmado", {}, "Pedido confirmado: ya aparece en cocina.")}
                      >
                        ✔ Confirmar
                      </button>
                    )}
                    {o.status === "en preparación" && (
                      <button
                        type="button"
                        className="primary-button px-4 py-2 text-sm"
                        disabled={busy || !o.courier_id}
                        title={!o.courier_id ? "Asigna un repartidor" : undefined}
                        onClick={() => manage(o.id, "en camino", {}, "Pedido en camino.")}
                      >
                        🛵 Salió a reparto
                      </button>
                    )}
                    {o.status === "en camino" && (
                      <button type="button" className="primary-button px-4 py-2 text-sm" disabled={busy} onClick={() => manage(o.id, "entregado", {}, "Pedido entregado.")}>
                        ✅ Entregado
                      </button>
                    )}
                    <button
                      type="button"
                      className="text-link"
                      disabled={busy}
                      onClick={() => window.confirm("¿Cancelar este pedido?") && manage(o.id, "cancelado", {}, "Pedido cancelado.")}
                    >
                      Cancelar pedido
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
