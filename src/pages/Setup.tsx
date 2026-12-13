import { useRef, useState } from "react";
import sql from "../../supabase/migrations/202607190001_polleria.sql?raw";
import sqlUrl from "../../supabase/migrations/202607190001_polleria.sql?url";
import sql2Url from "../../supabase/migrations/202607190002_polleria_complemento.sql?url";

export default function App() {
  const [message, setMessage] = useState("");
  const [showSql, setShowSql] = useState(false);
  const sqlField = useRef<HTMLTextAreaElement>(null);

  async function copySql() {
    try {
      await navigator.clipboard.writeText(sql);
      setMessage("SQL copiado. Ya puedes pegarlo en el SQL Editor de Supabase.");
    } catch {
      setShowSql(true);
      setMessage(
        "El navegador bloqueó la copia automática. Descarga el archivo o usa el campo de abajo: selecciona el texto y pulsa Ctrl + C.",
      );
    }
  }

  return (
    <main className="min-h-screen bg-[#f6f3ed] px-5 py-8 font-sans text-[#26231f] sm:px-10 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <header className="flex items-center justify-between gap-4 border-b border-[#ded8ce] pb-6">
          <div>
            <p className="text-xl font-black tracking-[-0.06em] sm:text-2xl">
              BRASA<span className="text-[#b73b28]">.</span>
            </p>
            <p className="mt-1 text-[10px] font-semibold tracking-[0.2em] text-[#756d62]">
              POLLERÍA PERUANA
            </p>
          </div>
          <span className="rounded-full border border-[#ded8ce] px-3 py-1.5 text-xs text-[#756d62]">
            Configuración inicial
          </span>
        </header>

        <section className="py-12 sm:py-20" aria-labelledby="setup-title">
          <p className="mb-5 text-xs font-bold tracking-[0.18em] text-[#b73b28]">
            FASE 01 / BASE DE DATOS
          </p>
          <h1
            id="setup-title"
            className="max-w-xl text-4xl leading-[1.08] font-semibold tracking-[-0.05em] sm:text-6xl"
          >
            El primer paso,
            <br />
            sin complicaciones.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-[#756d62]">
            Descarga el SQL completo de tu pollería o cópialo directamente desde aquí. No necesitas
            seleccionarlo en el editor de archivos.
          </p>

          <div className="mt-9 rounded-2xl border border-[#e1dbd1] bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Base de datos de la pollería</h2>
                <p className="mt-1 text-sm leading-6 text-[#756d62]">
                  Tablas, seguridad, funciones y datos de ejemplo.
                </p>
              </div>
              <span className="rounded-md bg-[#f6f3ed] px-3 py-1.5 font-mono text-xs text-[#756d62]">
                .sql
              </span>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a
                href={sqlUrl}
                download="polleria_fase_1.sql"
                className="rounded-lg bg-[#b73b28] px-6 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-[#942c1d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b73b28]"
              >
                Descargar archivo SQL
              </a>
              <a
                href={sql2Url}
                download="polleria_fase_5_complemento.sql"
                className="rounded-lg border border-[#ded8ce] px-6 py-3 text-center text-sm font-semibold transition-colors hover:bg-[#f6f3ed] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b73b28]"
              >
                Descargar SQL complementario
              </a>
              <button
                type="button"
                onClick={copySql}
                className="cursor-pointer rounded-lg border border-[#ded8ce] px-6 py-3 text-sm font-semibold transition-colors hover:bg-[#f6f3ed] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b73b28]"
              >
                Copiar SQL completo
              </button>
            </div>
            <p role="status" aria-live="polite" className="mt-3 text-sm leading-6 text-[#756d62]">
              {message}
            </p>
            <button
              type="button"
              aria-expanded={showSql}
              aria-controls="sql-source"
              onClick={() => setShowSql(!showSql)}
              className="mt-2 cursor-pointer text-xs font-medium text-[#756d62] underline underline-offset-4 hover:text-[#26231f]"
            >
              {showSql ? "Ocultar contenido SQL" : "Ver el SQL para copiarlo manualmente"}
            </button>
            {showSql && (
              <div id="sql-source" className="mt-4">
                <label htmlFor="sql-content" className="mb-2 block text-sm font-medium">
                  SQL completo · haz clic y pulsa Ctrl + A, después Ctrl + C
                </label>
                <textarea
                  ref={sqlField}
                  id="sql-content"
                  readOnly
                  spellCheck={false}
                  value={sql}
                  onFocus={() => sqlField.current?.select()}
                  className="h-72 w-full rounded-lg border border-[#ded8ce] bg-[#faf8f5] p-4 font-mono text-xs leading-5 focus:outline-2 focus:outline-[#b73b28]"
                />
              </div>
            )}
          </div>

          <ol className="mt-9 grid gap-7 text-sm sm:grid-cols-3">
            {[
              [
                "Descarga el archivo",
                "Ábrelo con el Bloc de notas. Pulsa Ctrl + A y luego Ctrl + C.",
              ],
              [
                "Abre Supabase",
                "En tu proyecto, entra a SQL Editor y crea una consulta con New query.",
              ],
              [
                "Pega y ejecuta",
                "Pega todo el contenido y pulsa Run. Ejecútalo una sola vez en un proyecto nuevo.",
              ],
            ].map(([title, description], index) => (
              <li key={title}>
                <span className="text-xs font-bold text-[#b73b28]">0{index + 1}</span>
                <h3 className="mt-2 font-semibold">{title}</h3>
                <p className="mt-2 leading-6 text-[#756d62]">{description}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 border-t border-[#ded8ce] pt-5 text-xs leading-6 text-[#756d62]">
            Descargar o copiar este archivo no modifica Supabase. Antes de ejecutarlo, comprueba que
            estás en un proyecto de pruebas sin tablas del mismo nombre. La carta y los demás
            módulos se implementarán en las siguientes fases.
          </p>
        </section>
      </div>
    </main>
  );
}
