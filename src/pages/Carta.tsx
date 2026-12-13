import { useEffect, useState } from "react";
import { Link } from "react-router";
import { supabase } from "../lib/supabase";
import { Mascot, ProductArt, categoryIcon } from "../components/Art";

type Category = { id: string; name: string };
type Product = {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  photo_url: string | null;
  available: boolean;
};

const money = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });

export default function Carta() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState("todas");
  const [cart, setCart] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem("brasa-cart") || "{}") || {};
    } catch {
      return {};
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      supabase.from("categories").select("id, name").order("position"),
      supabase
        .from("products")
        .select("id, category_id, name, description, price, photo_url, available")
        .order("name"),
    ])
      .then(([cats, prods]) => {
        if (!active) return;
        if (cats.error || prods.error) {
          setError("No pudimos cargar la carta. Inténtalo de nuevo en unos minutos.");
        } else {
          setCategories(cats.data as Category[]);
          setProducts(prods.data as Product[]);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("No pudimos conectar. Revisa tu conexión.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  useEffect(() => {
    try {
      localStorage.setItem("brasa-cart", JSON.stringify(cart));
    } catch {
      // Sin almacenamiento, el carrito no pasa a la pantalla de delivery tras recargar.
    }
  }, [cart]);

  // Cantidad entre 0 y 50, el mismo límite que usa create_order.
  function change(id: string, delta: number) {
    setCart((current) => {
      const quantity = Math.min(50, Math.max(0, (current[id] ?? 0) + delta));
      const next = { ...current, [id]: quantity };
      if (quantity === 0) delete next[id];
      return next;
    });
  }

  if (loading)
    return (
      <div className="state-screen" role="status">
        Cargando la carta…
      </div>
    );
  if (error)
    return (
      <div className="state-screen">
        <p role="alert">{error}</p>
        <button className="primary-button" onClick={() => setAttempt((n) => n + 1)}>
          Reintentar
        </button>
      </div>
    );

  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const visible = products.filter((p) => selected === "todas" || p.category_id === selected);
  const lines = products.filter((p) => p.available && cart[p.id]);
  // Total referencial: el precio real lo calcula la base de datos.
  const total = lines.reduce((sum, p) => sum + Number(p.price) * cart[p.id], 0);

  return (
    <main className="pollitos-bg min-h-screen px-5 py-8 text-[#26231f] sm:px-12">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between border-b border-[#ded8ce] pb-6">
          <Link to="/carta" className="brand flex items-center gap-2 text-[#26231f]">
            <Mascot plate={false} className="h-10 w-10" />
            <span className="text-[#26231f]">
              BRASA<span>.</span>
            </span>
          </Link>
          <nav className="flex gap-5" aria-label="Principal">
            <Link to="/reservas" className="text-link">
              📅 Reservas
            </Link>
            <Link to="/delivery" className="text-link">
              🛵 Delivery
            </Link>
            <Link to="/cuenta" className="text-link">
              Mi cuenta
            </Link>
          </nav>
        </header>

        <section className="hero-card mt-8">
          <div className="relative z-10">
            <p className="text-sm font-semibold tracking-widest text-[#ffe2a0]">POLLERÍA PERUANA</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-6xl">Nuestra carta.</h1>
            <p className="mt-3 max-w-sm text-white/85">
              Pollo a la brasa dorado, anticuchos y mucho sabor. ¡Pide en delivery o reserva tu mesa!
            </p>
          </div>
          <Mascot className="mascot" />
        </section>

        <nav className="mt-8 flex flex-wrap gap-2" aria-label="Categorías">
          {[{ id: "todas", name: "Todas" }, ...categories].map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={selected === c.id}
              onClick={() => setSelected(c.id)}
              className={`cursor-pointer rounded-full border px-4 py-2 text-sm ${
                selected === c.id
                  ? "border-[#b73b28] bg-[#b73b28] text-white"
                  : "border-[#ded8ce] bg-white"
              }`}
            >
              {c.id === "todas" ? "🍽️" : categoryIcon(c.name)} {c.name}
            </button>
          ))}
        </nav>

        {visible.length === 0 && (
          <p className="mt-10 text-[#756d62]">Todavía no hay productos en esta categoría.</p>
        )}

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((p) => (
            <article
              key={p.id}
              className="flex flex-col rounded-2xl border border-[#ded8ce] bg-white p-6"
            >
              <div className="art-tile">
                {p.photo_url ? (
                  <img src={p.photo_url} alt={p.name} className="h-full w-full object-cover" />
                ) : (
                  <ProductArt name={p.name} category={catName[p.category_id]} />
                )}
              </div>
              <h2 className="text-lg font-semibold">{p.name}</h2>
              <p className="mt-2 flex-1 text-sm leading-6 text-[#756d62]">{p.description}</p>
              <p className="mt-4 text-xl font-semibold">{money.format(Number(p.price))}</p>
              <button
                type="button"
                className="primary-button mt-4"
                disabled={!p.available || cart[p.id] === 50}
                onClick={() => change(p.id, 1)}
              >
                {p.available ? "🛒 Agregar" : "No disponible"}
              </button>
            </article>
          ))}
        </div>

        <section className="mt-12 rounded-2xl border border-[#ded8ce] bg-white p-6">
          <h2 className="text-xl font-semibold">🛒 Tu carrito</h2>
          {lines.length === 0 ? (
            <p className="mt-3 text-sm text-[#756d62]">Aún no agregaste productos.</p>
          ) : (
            <>
              <ul className="mt-4 space-y-3">
                {lines.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-3">
                    <span>{p.name}</span>
                    <span className="flex items-center gap-3">
                      <button
                        type="button"
                        aria-label={`Quitar uno de ${p.name}`}
                        onClick={() => change(p.id, -1)}
                        className="h-8 w-8 cursor-pointer rounded-full border border-[#ded8ce]"
                      >
                        −
                      </button>
                      {cart[p.id]}
                      <button
                        type="button"
                        aria-label={`Agregar uno de ${p.name}`}
                        onClick={() => change(p.id, 1)}
                        className="h-8 w-8 cursor-pointer rounded-full border border-[#ded8ce]"
                      >
                        +
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 border-t border-[#ded8ce] pt-4 text-lg font-semibold">
                Subtotal: {money.format(total)}
              </p>
              <Link to="/delivery" className="primary-button mt-5 inline-flex">
                🛵 Continuar con el pedido
              </Link>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
