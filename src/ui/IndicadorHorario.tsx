/**
 * Indica que a roleta gira só no sentido horário: uma seta curva por fora do aro (lado direito, descendo),
 * com um brilho correndo por ela no sentido horário, e a legenda "Gire no sentido horário".
 * Só aparece quando é a vez de girar. Não captura toques (o gesto continua na roleta).
 */
import s from "./IndicadorHorario.module.css";

// arco por fora do aro (a roleta ocupa o raio 50 do viewBox), do lado direito: de 28° a 150°
// a partir das 12h (longe do ponteiro, que fica no alto)
const R = 56;
const A0 = (28 * Math.PI) / 180;
const A1 = (150 * Math.PI) / 180;
const ponto = (a: number, r = R) => [50 + Math.sin(a) * r, 50 - Math.cos(a) * r] as const;
const [x0, y0] = ponto(A0);
const [x1, y1] = ponto(A1);
const ARCO = `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${R} ${R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
// ponta da seta no fim do arco, apontando na tangente (sentido horário)
const [pa, pb] = [ponto(A1 + 0.09), ponto(A1 - 0.03, R - 4.2)];
const pc = ponto(A1 - 0.03, R + 4.2);
const PONTA = `M ${pa[0].toFixed(2)} ${pa[1].toFixed(2)} L ${pb[0].toFixed(2)} ${pb[1].toFixed(2)} L ${pc[0].toFixed(2)} ${pc[1].toFixed(2)} Z`;

export function IndicadorHorario({ visivel }: { visivel: boolean }) {
  return (
    <div className={`${s.raiz} ${visivel ? s.visivel : ""}`} aria-hidden>
      <svg viewBox="-12 -12 124 124" className={s.svg}>
        <defs>
          <linearGradient id="gradHorario" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffd23f" stopOpacity="0.15" />
            <stop offset="1" stopColor="#ffd23f" stopOpacity="1" />
          </linearGradient>
        </defs>
        <path d={ARCO} className={s.trilho} />
        <path d={ARCO} className={s.arco} stroke="url(#gradHorario)" />
        <path d={PONTA} className={s.ponta} />
        <circle r="2.2" className={s.brilho}>
          <animateMotion dur="1.6s" repeatCount="indefinite" path={ARCO} keyPoints="0;1" keyTimes="0;1" calcMode="linear" />
        </circle>
      </svg>
      <span className={s.legenda}>↻ Gire no sentido horário</span>
    </div>
  );
}
