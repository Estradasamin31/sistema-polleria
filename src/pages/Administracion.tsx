import { useState, type ReactNode } from "react";
import CartaAdmin from "./admin/CartaAdmin";
import Local from "./admin/Local";
import Pedidos from "./admin/Pedidos";
import Reservas from "./admin/Reservas";
import Resumen from "./admin/Resumen";
import Usuarios from "./admin/Usuarios";
import { StaffShell } from "./staff/common";

const TABS: { id: string; label: string; view: () => ReactNode }[] = [
  { id: "resumen", label: "📊 Resumen", view: () => <Resumen /> },
  { id: "pedidos", label: "🧾 Pedidos", view: () => <Pedidos /> },
  { id: "reservas", label: "📅 Reservas", view: () => <Reservas /> },
  { id: "carta", label: "🍗 Carta", view: () => <CartaAdmin /> },
  { id: "local", label: "⚙️ Local", view: () => <Local /> },
  { id: "usuarios", label: "👥 Usuarios", view: () => <Usuarios /> },
];

export default function Administracion() {
  const [tab, setTab] = useState(() => {
    try {
      return sessionStorage.getItem("brasa-admin-tab") || "resumen";
    } catch {
      return "resumen";
    }
  });
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];
  function select(id: string) {
    setTab(id);
    try {
      sessionStorage.setItem("brasa-admin-tab", id);
    } catch {
      // Sin almacenamiento: la pestaña simplemente no se recuerda.
    }
  }
  return (
    <StaffShell title="Administración" wide>
      <nav className="mt-6 flex flex-wrap gap-2" aria-label="Secciones">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={current.id === t.id}
            onClick={() => select(t.id)}
            className={`rounded-full border px-4 py-2 text-sm font-medium ${
              current.id === t.id ? "border-[#3a2a1a] bg-[#3a2a1a] text-white" : "border-[#ded8ce] bg-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>
      {current.view()}
    </StaffShell>
  );
}
