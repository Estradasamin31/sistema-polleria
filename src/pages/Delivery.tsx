import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { supabase } from "../lib/supabase";
import { Mascot, ProductArt } from "../components/Art";

type Product = { id: string; name: string; price: number; available: boolean };
type Zone = { id: string; name: string; fee: number };
type Order = {
  id: string;
  status: string;
  total: number;
  payment_method: string;
  payment_verified: boolean;
  created_at: string;
};

const money = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });

function readCart(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem("brasa-cart") || "{}") || {};
  } catch {
    return {};
  }
}

export default function Delivery() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [cart, setCart] = useState(readCart);
  const [products, setProducts] = useState<Product[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [receipts, setReceipts] = useState<string[]>([]);
  const [zoneId, setZoneId] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    setLoadError("");
    Promise.all([
      supabase.from("products").select("id, name, price, available"),
      supabase.from("delivery_zones").select("id, name, fee").eq("active", true).order("fee"),
      supabase
        .from("orders")
        .select("id, status, total, payment_method, payment_verified, created_at")
        .eq("customer_id", userId)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase.from("payment_receipts").select("order_id"),
    ])
      .then(([p, z, o, r]) => {
        if (!active) return;
        if (p.error || z.error || o.error || r.error) {
          setLoadError("No pudimos cargar tus datos. Inténtalo otra vez.");
        } else {
          setProducts(p.data as Product[]);
          setZones(z.data as Zone[]);
          setOrders(o.data as Order[]);
          setReceipts(r.data.map((row) => row.order_id as string));
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadError("No pudimos conectar. Revisa tu conexión.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId, attempt]);

  // Seguimiento en tiempo real: cuando cocina o reparto cambian el estado, se recarga la lista.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`pedidos-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders", filter: `customer_id=eq.${userId}` },
        () => setAttempt((n) => n + 1),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  async function cancelOrder(orderId: string) {
    if (!window.confirm("¿Cancelar este pedido?")) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error: err } = await supabase.rpc("cancel_my_order", { p_id: orderId });
      if (err) setError(`No se pudo cancelar: ${err.message}`);
      else setMessage("Pedido cancelado.");
      setAttempt((n) => n + 1);
    } catch {
      setError("No pudimos conectar. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  }

  const lines = products.filter((p) => p.available && cart[p.id] > 0);
  const subtotal = lines.reduce((sum, p) => sum + Number(p.price) * cart[p.id], 0);
  const fee = Number(zones.find((z) => z.id === zoneId)?.fee ?? 0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const values = new FormData(event.currentTarget);
    const payment = String(values.get("payment"));
    try {
      // Solo se envían productos y cantidades: los precios los calcula la base de datos.
      const { error } = await supabase.rpc("create_order", {
        p_name: String(values.get("name")).trim(),
        p_phone: String(values.get("phone")).trim(),
        p_address: String(values.get("address")).trim(),
        p_reference: String(values.get("reference") || "").trim(),
        p_zone: zoneId,
        p_payment: payment,
        p_items: lines.map((p) => ({ product_id: p.id, quantity: cart[p.id], note: "" })),
      });
      if (error) {
        setError(`No se pudo crear el pedido: ${error.message}`);
        return;
      }
      try {
        localStorage.removeItem("brasa-cart");
      } catch {
        // El pedido ya se creó; no importa si el navegador bloquea el almacenamiento.
      }
      setCart({});
      setMessage(
        payment === "contraentrega"
          ? "¡Pedido enviado! Pagarás al recibirlo."
          : "¡Pedido enviado! 📸 Sube la captura de tu pago en Mis pedidos.",
      );
      setAttempt((n) => n + 1);
    } catch {
      setError("No pudimos conectar. Revisa Mis pedidos antes de volver a enviar.");
      setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  async function upload(orderId: string, file: File) {
    setError("");
    setMessage("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5242880) {
      setError("Usa una imagen JPG, PNG o WebP de máximo 5 MB.");
      return;
    }
    setBusy(true);
    try {
      const path = `${userId}/${orderId}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
      const stored = await supabase.storage
        .from("payment-receipts")
        .upload(path, file, { upsert: false });
      if (stored.error) {
        setError("No se pudo subir la imagen.");
        return;
      }
      const saved = await supabase
        .from("payment_receipts")
        .insert({ order_id: orderId, object_path: path });
      if (saved.error) {
        setError("No se pudo registrar el comprobante.");
        return;
      }
      setMessage("Comprobante enviado. Falta que administración lo valide.");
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
        Cargando…
      </div>
    );
  if (loadError)
    return (
      <div className="state-screen">
        <p role="alert">{loadError}</p>
        <button className="primary-button" onClick={() => setAttempt((n) => n + 1)}>
          Reintentar
        </button>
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
            ← Volver a la carta
          </Link>
        </header>

        <h1 className="mt-10 text-4xl font-semibold tracking-tight">🛵 Tu delivery.</h1>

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

        {lines.length === 0 ? (
          <p className="mt-6 text-[#756d62]">
            Tu carrito está vacío.{" "}
            <Link to="/carta" className="text-link">
              Elige tus productos
            </Link>
          </p>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-5">
            <ul className="space-y-2 rounded-2xl border border-[#ded8ce] bg-white p-6">
              {lines.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-3">
                    <span className="art-tile !mb-0 !h-12 !w-16 flex-none !rounded-lg">
                      <ProductArt name={p.name} />
                    </span>
                    {cart[p.id]} × {p.name}
                  </span>
                  <span>{money.format(Number(p.price) * cart[p.id])}</span>
                </li>
              ))}
            </ul>
            <label className="field">
              Nombre
              <input name="name" required minLength={2} maxLength={120} autoComplete="name" />
            </label>
            <label className="field">
              Celular (9 dígitos, empieza con 9)
              <input
                name="phone"
                type="tel"
                required
                pattern="9[0-9]{8}"
                maxLength={9}
                autoComplete="tel-national"
              />
            </label>
            <label className="field">
              Dirección
              <input
                name="address"
                required
                minLength={5}
                maxLength={300}
                autoComplete="street-address"
              />
            </label>
            <label className="field">
              Referencia (opcional)
              <input name="reference" maxLength={500} />
            </label>
            <label className="field">
              Zona de entrega
              <select
                required
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value)}
                className="mt-2 block w-full rounded-lg border border-[#ded8ce] bg-white p-3"
              >
                <option value="">Elige tu zona</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} — {money.format(Number(z.fee))}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Forma de pago
              <select
                name="payment"
                className="mt-2 block w-full rounded-lg border border-[#ded8ce] bg-white p-3"
              >
                <option value="contraentrega">Contraentrega</option>
                <option value="yape">Yape</option>
                <option value="plin">Plin</option>
              </select>
            </label>
            <p className="text-lg font-semibold">
              Total: {money.format(subtotal + fee)}
              {!zoneId && " + envío"}
            </p>
            <button type="submit" className="primary-button w-full" disabled={busy}>
              {busy ? "Procesando…" : "🛵 Enviar pedido"}
            </button>
          </form>
        )}

        <section className="mt-12">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold">📦 Mis pedidos</h2>
            <button type="button" className="text-link" onClick={() => setAttempt((n) => n + 1)}>
              Actualizar
            </button>
          </div>
          {orders.length === 0 && <p className="mt-3 text-[#756d62]">Aún no tienes pedidos.</p>}
          {orders.map((o) => (
            <article key={o.id} className="mt-4 rounded-2xl border border-[#ded8ce] bg-white p-6">
              <p className="font-semibold">
                Pedido {o.id.slice(0, 8)} · {money.format(Number(o.total))}
              </p>
              <p className="mt-1 text-sm text-[#756d62]">
                {new Date(o.created_at).toLocaleString("es-PE", { timeZone: "America/Lima" })} ·{" "}
                <span
                  className={`status-badge ${o.status === "cancelado" ? "bad" : o.status === "entregado" ? "good" : ""}`}
                >
                  {o.status}
                </span>{" "}
                · {o.payment_method}
              </p>
              {o.payment_method !== "contraentrega" &&
                (o.payment_verified ? (
                  <p className="mt-2 text-sm">✅ Pago validado.</p>
                ) : receipts.includes(o.id) ? (
                  <p className="mt-2 text-sm">⏳ Comprobante en revisión.</p>
                ) : o.status === "pendiente" ? (
                  <label className="mt-3 block text-sm">
                    Sube la captura de tu pago
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={busy}
                      className="mt-2 block w-full"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) upload(o.id, file);
                      }}
                    />
                  </label>
                ) : null)}
              {o.status === "pendiente" && !o.payment_verified && (
                <button
                  type="button"
                  className="text-link mt-3 block"
                  disabled={busy}
                  onClick={() => cancelOrder(o.id)}
                >
                  Cancelar pedido
                </button>
              )}
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
