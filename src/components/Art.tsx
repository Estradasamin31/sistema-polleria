// Ilustraciones propias (SVG) de la pollería: mascota y un dibujo por plato.
// No dependen de fotos subidas; si un producto tiene photo_url, la carta usa la foto.
import type { ReactNode } from "react";

const INK = "#3a2a1a";
const stroke = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Pollito caricatura de costado, con un plato de pollo a la brasa. Diseño propio. */
export function Mascot({ className = "", plate = true }: { className?: string; plate?: boolean }) {
  return (
    <svg viewBox="0 0 250 220" className={className} role="img" aria-label="Pollito mascota con un plato de pollo a la brasa">
      {/* cola */}
      <path d="M44 112 Q16 104 10 78 Q36 78 52 98Z" fill="#f0b020" {...stroke} />
      <path d="M48 128 Q14 130 4 106 Q34 102 54 116Z" fill="#f7c53a" {...stroke} />
      {/* patas */}
      <path d="M92 172 L92 196 M84 198 L100 198 M118 172 L118 196 M110 198 L126 198" fill="none" stroke="#e8761e" strokeWidth={5} strokeLinecap="round" />
      {/* cuerpo y cabeza */}
      <ellipse cx="98" cy="120" rx="62" ry="56" fill="#f7c53a" {...stroke} />
      <circle cx="148" cy="76" r="40" fill="#f7c53a" {...stroke} />
      <ellipse cx="98" cy="120" rx="59" ry="53" fill="#f7c53a" />
      <circle cx="148" cy="76" r="37" fill="#f7c53a" />
      {/* cresta */}
      <circle cx="136" cy="38" r="9" fill="#d9482f" {...stroke} />
      <circle cx="152" cy="33" r="10" fill="#d9482f" {...stroke} />
      <circle cx="167" cy="40" r="8" fill="#d9482f" {...stroke} />
      {/* pico, ojo, mejilla */}
      <path d="M184 68 L216 78 L184 90Z" fill="#f08a24" {...stroke} />
      <circle cx="165" cy="68" r="6" fill={INK} />
      <circle cx="167" cy="66" r="2" fill="#fff" />
      <circle cx="168" cy="88" r="8" fill="#f28b6a" opacity=".65" />
      {/* ala */}
      <path d="M62 110 Q86 96 112 116 Q96 146 66 138 Q54 126 62 110Z" fill="#f0b020" {...stroke} />
      {plate && (
        <g>
          {/* brazo */}
          <path d="M126 132 Q150 142 162 150" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
          <path d="M126 132 Q150 142 162 150" fill="none" stroke="#f0b020" strokeWidth={4} strokeLinecap="round" />
          {/* plato */}
          <ellipse cx="196" cy="160" rx="46" ry="11" fill="#fff" {...stroke} />
          <ellipse cx="196" cy="158" rx="32" ry="6" fill="#efe7d8" />
          {/* pollo */}
          <ellipse cx="190" cy="140" rx="24" ry="17" fill="#b8641f" {...stroke} />
          <path d="M176 134 Q190 126 204 134" fill="none" stroke="#e0903a" strokeWidth={3} strokeLinecap="round" />
          <path d="M210 134 L226 122" fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" />
          <path d="M210 134 L226 122" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
          <circle cx="229" cy="119" r="5" fill="#fff" {...stroke} />
          {/* papas */}
          <rect x="164" y="146" width="5" height="16" rx="2" fill="#f7c53a" transform="rotate(-18 166 154)" />
          <rect x="172" y="148" width="5" height="16" rx="2" fill="#f7c53a" transform="rotate(8 174 156)" />
        </g>
      )}
    </svg>
  );
}

function Tile({ bg, children }: { bg: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 200 150" className="h-full w-full" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="200" height="150" fill={bg} />
      <circle cx="30" cy="26" r="14" fill="#fff" opacity=".35" />
      <circle cx="176" cy="118" r="20" fill="#fff" opacity=".3" />
      <path d="M170 24 q8 -10 18 -6 q-6 10 -18 6Z" fill="#fff" opacity=".45" />
      {children}
    </svg>
  );
}
const Plate = () => (
  <>
    <ellipse cx="100" cy="116" rx="66" ry="14" fill="#fff" {...stroke} />
    <ellipse cx="100" cy="114" rx="48" ry="8" fill="#efe7d8" />
  </>
);
const Fries = ({ x = 0, y = 0 }: { x?: number; y?: number }) => (
  <g transform={`translate(${x} ${y})`}>
    {[0, 1, 2, 3, 4].map((i) => (
      <rect key={i} x={i * 6} y={-i * 1.5} width="5" height="22" rx="2" fill="#f7c53a" stroke={INK} strokeWidth={1.5} transform={`rotate(${(i - 2) * 9} ${i * 6 + 2} 10)`} />
    ))}
  </g>
);

function Cuarto() {
  return (
    <Tile bg="#fde3b4">
      <Plate />
      <ellipse cx="96" cy="88" rx="34" ry="22" fill="#b8641f" {...stroke} />
      <path d="M72 82 Q96 66 120 82" fill="none" stroke="#e0903a" strokeWidth={4} strokeLinecap="round" />
      <path d="M124 92 L146 106" fill="none" stroke={INK} strokeWidth={11} strokeLinecap="round" />
      <path d="M124 92 L146 106" fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" />
      <circle cx="150" cy="109" r="6" fill="#fff" {...stroke} />
      <Fries x={52} y={96} />
      <path d="M130 70 q10 -14 22 -4 q-6 14 -22 4Z" fill="#6fb04a" {...stroke} />
    </Tile>
  );
}
function Entero() {
  return (
    <Tile bg="#fcd9c2">
      <Plate />
      <ellipse cx="100" cy="82" rx="46" ry="30" fill="#b8641f" {...stroke} />
      <path d="M68 70 Q100 48 132 70" fill="none" stroke="#e0903a" strokeWidth={5} strokeLinecap="round" />
      <path d="M72 96 Q100 106 128 96" fill="none" stroke="#8a4812" strokeWidth={3} strokeLinecap="round" />
      <path d="M62 100 L48 112 M138 100 L152 112" stroke={INK} strokeWidth={11} strokeLinecap="round" />
      <path d="M62 100 L48 112 M138 100 L152 112" stroke="#fff" strokeWidth={5} strokeLinecap="round" />
      <path d="M86 50 q10 -16 24 -6 q-6 14 -24 6Z" fill="#6fb04a" {...stroke} />
    </Tile>
  );
}
function Combo() {
  return (
    <Tile bg="#fbd0c4">
      <ellipse cx="80" cy="120" rx="50" ry="11" fill="#fff" {...stroke} />
      <ellipse cx="78" cy="96" rx="32" ry="22" fill="#b8641f" {...stroke} />
      <path d="M56 90 Q78 74 100 90" fill="none" stroke="#e0903a" strokeWidth={4} strokeLinecap="round" />
      <path d="M52 108 L42 116 M104 108 L114 116" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      <path d="M52 108 L42 116 M104 108 L114 116" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
      <path d="M124 70 L168 70 L162 122 L130 122Z" fill="#d9482f" {...stroke} />
      <Fries x={132} y={56} />
      <rect x="170" y="52" width="14" height="14" rx="3" fill="#2d2a26" {...stroke} />
      <path d="M168 66 L186 66 L190 122 L164 122Z" fill="#7a2a1a" {...stroke} />
      <rect x="170" y="86" width="16" height="16" fill="#fff" opacity=".7" />
    </Tile>
  );
}
function Anticuchos() {
  return (
    <Tile bg="#fde6c8">
      <Plate />
      <path d="M44 80 L158 56 M42 96 L160 76" stroke="#a87a4a" strokeWidth={4} strokeLinecap="round" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={58 + i * 24} y={66 - i * 5} width="22" height="22" rx="6" fill="#8a3418" {...stroke} transform={`rotate(-12 ${69 + i * 24} ${77 - i * 5})`} />
      ))}
      <ellipse cx="148" cy="104" rx="20" ry="11" fill="#f2c36b" {...stroke} />
      <rect x="40" y="96" width="34" height="18" rx="9" fill="#f7c53a" {...stroke} />
      <path d="M46 105 H68 M52 99 V111 M60 99 V111" stroke="#c28a10" strokeWidth={2} />
    </Tile>
  );
}
function Papas() {
  return (
    <Tile bg="#fff0b8">
      <g transform="translate(0 -8)">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <rect key={i} x={64 + i * 9} y={40 + (i % 2) * 6} width="7" height="40" rx="3" fill="#f7c53a" stroke={INK} strokeWidth={2} transform={`rotate(${(i - 3) * 6} ${67 + i * 9} 70)`} />
        ))}
      </g>
      <path d="M58 78 L142 78 L132 134 L68 134Z" fill="#d9482f" {...stroke} />
      <path d="M72 96 H128 M74 110 H126" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity=".7" />
    </Tile>
  );
}
function Chicha() {
  return (
    <Tile bg="#e6d4f2">
      <path d="M62 52 L138 52 L128 130 L72 130Z" fill="#6b2a6e" {...stroke} />
      <path d="M66 74 L134 74 L130 112 L70 112Z" fill="#8a3d8f" />
      <path d="M96 48 L122 14" stroke="#d9482f" strokeWidth={6} strokeLinecap="round" />
      <circle cx="140" cy="48" r="16" fill="#f7c53a" {...stroke} />
      <circle cx="140" cy="48" r="7" fill="#fff3c4" />
      <path d="M76 62 q6 -6 12 0" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity=".7" />
    </Tile>
  );
}
function Postre() {
  return (
    <Tile bg="#fde0e6">
      <path d="M66 70 L134 70 L124 128 L76 128Z" fill="#fff" fillOpacity=".7" {...stroke} />
      <path d="M72 92 L128 92 L122 124 L78 124Z" fill="#c98a3a" />
      <path d="M76 70 Q100 62 124 70 Q122 54 100 52 Q78 54 76 70Z" fill="#fff" {...stroke} />
      <path d="M86 56 Q100 26 114 56Z" fill="#fff" {...stroke} />
      <circle cx="100" cy="24" r="5" fill="#d9482f" {...stroke} />
      <ellipse cx="100" cy="134" rx="44" ry="7" fill="#fff" {...stroke} />
    </Tile>
  );
}
function Generico() {
  return (
    <Tile bg="#fde3b4">
      <Mini />
    </Tile>
  );
}
function Mini() {
  return (
    <g transform="translate(30 12) scale(.56)">
      <Mascot plate />
    </g>
  );
}

/** Elige el dibujo por nombre del plato y, si no coincide, por categoría. */
export function ProductArt({ name, category = "" }: { name: string; category?: string }) {
  const n = `${name} ${category}`.toLowerCase();
  if (/1\/4|cuarto/.test(n)) return <Cuarto />;
  if (/entero/.test(n)) return <Entero />;
  if (/combo/.test(n)) return <Combo />;
  if (/anticucho|parrilla|brocheta|chorizo/.test(n)) return <Anticuchos />;
  if (/papa|guarnici|ensalada|arroz/.test(n)) return <Papas />;
  if (/chicha|gaseosa|limonada|jugo|bebida|refresco/.test(n)) return <Chicha />;
  if (/suspiro|postre|flan|helado|torta/.test(n)) return <Postre />;
  if (/pollo/.test(n)) return <Cuarto />;
  return <Generico />;
}

/** Emoji decorativo por categoría para los botones de filtro. */
export function categoryIcon(name: string): string {
  const n = name.toLowerCase();
  if (/combo/.test(n)) return "🍱";
  if (/parrilla/.test(n)) return "🔥";
  if (/guarnici/.test(n)) return "🍟";
  if (/bebida/.test(n)) return "🥤";
  if (/postre/.test(n)) return "🍮";
  if (/pollo/.test(n)) return "🍗";
  return "🍽️";
}
