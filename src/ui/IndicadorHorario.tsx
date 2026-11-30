/**
 * Indica, de forma sutil, que a roleta gira só no sentido horário: um traço fino de luz por fora
 * do aro (lado direito), que some nas pontas, com três setinhas (›) deslizando por ele no sentido
 * horário, e uma legenda discreta embaixo. Só aparece quando é a vez de girar e não captura toques.
 */
import s from "./IndicadorHorario.module.css";

// arco por fora do aro (a roleta ocupa o raio 50 do viewBox), do lado direito, longe do ponteiro
const R = 55.5;
const A0 = (35 * Math.PI) / 180;
const A1 = (145 * Math.PI) / 180;
const ponto = (a: number) => [50 + Math.sin(a) * R, 50 - Math.cos(a) * R] as const;
const [x0, y0] = ponto(A0);
const [x1, y1] = ponto(A1);
const ARCO = `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${R} ${R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
const DUR = 2.4; // s para uma setinha percorrer o arco

export function IndicadorHorario({ visivel }: { visivel: boolean }) {
  return (
    <div className={`${s.raiz} ${visivel ? s.visivel : ""}`} aria-hidden>
      <svg viewBox="-12 -12 124 124" className={s.svg}>
        <defs>
          {/* o traço aparece no meio e some nas pontas */}
          <linearGradient id="horarioTraco" gradientUnits="userSpaceOnUse" x1={x0} y1={y0} x2={x1} y2={y1}>
            <stop offset="0" stopColor="#fff3c4" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff3c4" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={ARCO} className={s.traco} stroke="url(#horarioTraco)" />
        {[0, 1, 2].map((k) => (
          <g key={k} className={s.seta}>
            <path d="M -1.1 -1.5 L 0.7 0 L -1.1 1.5" />
            <animateMotion dur={`${DUR}s`} begin={`${(-k * DUR) / 3}s`} repeatCount="indefinite" path={ARCO} rotate="auto" />
            <animate attributeName="opacity" dur={`${DUR}s`} begin={`${(-k * DUR) / 3}s`} repeatCount="indefinite" values="0;0.9;0.9;0" keyTimes="0;0.25;0.75;1" />
          </g>
        ))}
      </svg>
      <span className={s.legenda}>gire no sentido horário ↻</span>
    </div>
  );
}
