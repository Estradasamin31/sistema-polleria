import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ProductArt } from "../../components/Art";
import { supabase } from "../../lib/supabase";
import { Loading, Notices, cardCls, inputCls, money, selectCls, useNotice } from "../staff/common";

type Category = { id: string; name: string; position: number };
type Product = {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  photo_url: string | null;
  available: boolean;
};

const friendly = (message: string, code?: string) =>
  code === "23503"
    ? "No se puede borrar porque tiene pedidos o productos asociados. Mejor desactívalo."
    : code === "23505"
      ? "Ya existe un registro con ese nombre."
      : message;

export default function CartaAdmin() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const notice = useNotice();

  const load = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([
        supabase.from("categories").select("id, name, position").order("position"),
        supabase.from("products").select("id, category_id, name, description, price, photo_url, available").order("name"),
      ]);
      if (c.error || p.error) notice.fail("No pudimos cargar la carta.");
      else {
        setCategories(c.data as Category[]);
        setProducts(p.data as Product[]);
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
      if (error) notice.fail(friendly(error.message, error.code));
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

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const v = new FormData(form);
    const price = Number(v.get("price"));
    if (!(price > 0)) return notice.fail("El precio debe ser mayor que cero.");
    const payload: Record<string, unknown> = {
      category_id: String(v.get("category")),
      name: String(v.get("name")).trim(),
      description: String(v.get("description") || "").trim(),
      price,
      available: v.get("available") === "on",
    };
    const file = v.get("photo");
    if (file instanceof File && file.size > 0) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5242880)
        return notice.fail("La foto debe ser JPG, PNG o WebP de máximo 5 MB.");
      setBusy(true);
      const path = `${crypto.randomUUID()}.${file.type.split("/")[1]}`;
      const up = await supabase.storage.from("fotos").upload(path, file, { upsert: false });
      setBusy(false);
      if (up.error) return notice.fail("No se pudo subir la foto. ¿Ejecutaste el SQL complementario?");
      payload.photo_url = supabase.storage.from("fotos").getPublicUrl(path).data.publicUrl;
    }
    const ok = await run(
      () => (editing === "new" ? supabase.from("products").insert(payload) : supabase.from("products").update(payload).eq("id", (editing as Product).id)),
      editing === "new" ? "Producto creado." : "Producto actualizado.",
    );
    if (ok) setEditing(null);
  }

  async function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get("name")).trim();
    if (!name) return;
    if (await run(() => supabase.from("categories").insert({ name, position: categories.length + 1 }), "Categoría creada.")) form.reset();
  }

  if (loading) return <Loading text="Cargando carta…" />;
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const current = editing && editing !== "new" ? editing : null;

  return (
    <div className="mt-6 space-y-10">
      <Notices error={notice.error} message={notice.message} />

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold">Productos</h2>
          <button type="button" className="primary-button px-5 py-2 text-sm" disabled={categories.length === 0} onClick={() => setEditing("new")}>
            ➕ Nuevo producto
          </button>
        </div>
        {categories.length === 0 && <p className="mt-3 text-sm text-[#756d62]">Crea primero una categoría.</p>}

        {editing && (
          <form key={current?.id ?? "new"} onSubmit={saveProduct} className={`${cardCls} mt-5 space-y-4`}>
            <h3 className="text-lg font-semibold">{current ? `Editar: ${current.name}` : "Nuevo producto"}</h3>
            <label className="field">
              Nombre
              <input name="name" required maxLength={120} defaultValue={current?.name} />
            </label>
            <label className="field">
              Descripción
              <input name="description" maxLength={300} defaultValue={current?.description} />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="field">
                Precio (S/)
                <input name="price" type="number" step="0.10" min="0.1" required defaultValue={current?.price} />
              </label>
              <label className="field">
                Categoría
                <select name="category" required defaultValue={current?.category_id ?? categories[0]?.id} className={selectCls}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field">
              Foto (opcional, reemplaza al dibujo)
              <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input name="available" type="checkbox" defaultChecked={current ? current.available : true} /> Disponible en la carta
            </label>
            <div className="flex gap-3">
              <button type="submit" className="primary-button px-6 py-2" disabled={busy}>
                {busy ? "Guardando…" : "Guardar"}
              </button>
              <button type="button" className="text-link" onClick={() => setEditing(null)}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 space-y-3">
          {products.map((p) => (
            <article key={p.id} className={`${cardCls} flex flex-wrap items-center gap-4 !p-4`}>
              <div className="art-tile !mb-0 !h-16 !w-24 flex-none !rounded-lg">
                {p.photo_url ? <img src={p.photo_url} alt="" className="h-full w-full object-cover" /> : <ProductArt name={p.name} category={catName[p.category_id]} />}
              </div>
              <div className="min-w-40 flex-1">
                <p className="font-semibold">{p.name}</p>
                <p className="text-sm text-[#756d62]">
                  {catName[p.category_id]} · {money.format(Number(p.price))}
                </p>
              </div>
              <span className={`status-badge ${p.available ? "good" : "bad"}`}>{p.available ? "Disponible" : "Oculto"}</span>
              <button type="button" className="text-link" disabled={busy} onClick={() => run(() => supabase.from("products").update({ available: !p.available }).eq("id", p.id), p.available ? "Producto oculto." : "Producto visible.")}>
                {p.available ? "Ocultar" : "Mostrar"}
              </button>
              <button type="button" className="text-link" onClick={() => setEditing(p)}>
                Editar
              </button>
              <button type="button" className="text-link" disabled={busy} onClick={() => window.confirm(`¿Borrar "${p.name}"?`) && run(() => supabase.from("products").delete().eq("id", p.id), "Producto borrado.")}>
                Borrar
              </button>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-semibold">Categorías</h2>
        <form onSubmit={addCategory} className="mt-4 flex flex-wrap gap-3">
          <input name="name" required maxLength={80} placeholder="Nueva categoría" aria-label="Nombre de la categoría" className={`${inputCls} flex-1`} />
          <button type="submit" className="primary-button px-5 py-2 text-sm" disabled={busy}>
            ➕ Agregar
          </button>
        </form>
        <div className="mt-4 space-y-3">
          {categories.map((c) => (
            <form
              key={`${c.id}-${c.name}-${c.position}`}
              className={`${cardCls} flex flex-wrap items-center gap-3 !p-4`}
              onSubmit={(e) => {
                e.preventDefault();
                const v = new FormData(e.currentTarget);
                run(() => supabase.from("categories").update({ name: String(v.get("name")).trim(), position: Number(v.get("position")) }).eq("id", c.id), "Categoría guardada.");
              }}
            >
              <input name="name" required maxLength={80} defaultValue={c.name} aria-label="Nombre" className={`${inputCls} flex-1`} />
              <label className="text-sm">
                Orden{" "}
                <input name="position" type="number" min={0} defaultValue={c.position} className={`${inputCls} w-20`} />
              </label>
              <button type="submit" className="text-link" disabled={busy}>
                Guardar
              </button>
              <button type="button" className="text-link" disabled={busy} onClick={() => window.confirm(`¿Borrar la categoría "${c.name}"?`) && run(() => supabase.from("categories").delete().eq("id", c.id), "Categoría borrada.")}>
                Borrar
              </button>
            </form>
          ))}
        </div>
      </section>
    </div>
  );
}
