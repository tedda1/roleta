/**
 * Gesto da roleta (2D e 3D): agarrar e lançar com o dedo.
 * O gesto define só FORÇA e DURAÇÃO do giro (sempre no sentido horário: arrastar para trás não
 * move a roleta); o resultado já é sorteado no commit.
 * Abaixo do limiar de velocidade (ou pointercancel), nada é registrado.
 */
import { anguloAtual } from "@/core/geometria";
import type { TotemStore } from "@/core/totem";

export interface CentroRoleta {
  x: number;
  y: number;
  raio: number;
}

const LIMIAR_LANCE = 2.5; // rad/s
const ARRASTO_MINIMO = 0.6; // rad (~1/10 de volta) arrastados contam como giro ao soltar
const JANELA_MS = 110;
/** Perto do centro o ângulo do dedo muda aos saltos: ali o movimento não conta. */
const ZONA_CENTRO = 0.22;
/** Variação de ângulo maior que isto entre dois eventos é salto (dedo cruzando o centro), não giro. */
const SALTO_MAX = 0.9;

export function ligarGesto(el: HTMLElement, store: TotemStore, obterCentro: () => CentroRoleta | null): () => void {
  let ponteiro: number | null = null;
  let thetaInicio = 0;
  let angAnterior = 0;
  let acumulado = 0;
  /** movimento real do dedo (com sinal): para trás desconta; só gira se for horário de verdade */
  let liquido = 0;
  let amostras: { t: number; theta: number; liquido: number }[] = [];

  const angulo = (e: PointerEvent, c: CentroRoleta) => Math.atan2(e.clientY - c.y, e.clientX - c.x);

  const baixo = (e: PointerEvent) => {
    if (ponteiro !== null) return;
    const c = obterCentro();
    if (!c) return;
    const d = Math.hypot(e.clientX - c.x, e.clientY - c.y);
    if (d > c.raio * 1.08) return;
    const fase = store.getEstado().fase;
    if (fase === "atracao") {
      store.comecar();
      return;
    }
    if (fase !== "pronto" || d < c.raio * 0.1) return;
    ponteiro = e.pointerId;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* ignora */
    }
    thetaInicio = anguloAtual(store.rotacao, performance.now());
    angAnterior = angulo(e, c);
    acumulado = 0;
    liquido = 0;
    amostras = [{ t: e.timeStamp, theta: thetaInicio, liquido: 0 }];
    store.arrastar(thetaInicio);
  };

  const mover = (e: PointerEvent) => {
    if (e.pointerId !== ponteiro) return;
    const c = obterCentro();
    if (!c) return;
    const a = angulo(e, c);
    let d = a - angAnterior;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    angAnterior = a;
    // perto do centro, ou num salto brusco, o ângulo não é confiável: não conta
    const dist = Math.hypot(e.clientX - c.x, e.clientY - c.y);
    if (dist < c.raio * ZONA_CENTRO || Math.abs(d) > SALTO_MAX) d = 0;
    liquido += d;
    // catraca: a roleta só anda no sentido horário; arrastar para trás não a move
    if (d > 0) acumulado += d;
    const theta = thetaInicio + acumulado;
    store.arrastar(theta);
    amostras.push({ t: e.timeStamp, theta, liquido });
    while (amostras.length > 2 && e.timeStamp - amostras[0].t > JANELA_MS) amostras.shift();
  };

  const encerrar = (e: PointerEvent, lancar: boolean) => {
    if (e.pointerId !== ponteiro) return;
    ponteiro = null;
    const ultimo = amostras[amostras.length - 1];
    const primeiro = amostras[0];
    const dt = (ultimo.t - primeiro.t) / 1000;
    const recente = e.timeStamp - ultimo.t < 80;
    // velocidade pelo movimento REAL do dedo (com sinal): um lance para trás dá w negativo
    const w = dt > 0.01 && recente ? (ultimo.liquido - primeiro.liquido) / dt : 0;
    // só sentido horário: o dedo precisa ter andado para a frente no total E no fim do gesto
    if (lancar && liquido >= ARRASTO_MINIMO && w >= 0 && w < LIMIAR_LANCE) {
      // sem botão "Girar": arrastar um bom pedaço e soltar devagar também gira
      void store.girar(7, 1);
    } else if (lancar && w >= LIMIAR_LANCE && liquido > 0) {
      void store.girar(Math.min(16, Math.max(5, w)), 1);
    } else {
      store.soltarSemGiro();
    }
  };

  const cima = (e: PointerEvent) => encerrar(e, true);
  const cancelar = (e: PointerEvent) => encerrar(e, false);

  el.addEventListener("pointerdown", baixo);
  el.addEventListener("pointermove", mover);
  el.addEventListener("pointerup", cima);
  el.addEventListener("pointercancel", cancelar);
  el.addEventListener("lostpointercapture", cancelar);
  return () => {
    el.removeEventListener("pointerdown", baixo);
    el.removeEventListener("pointermove", mover);
    el.removeEventListener("pointerup", cima);
    el.removeEventListener("pointercancel", cancelar);
    el.removeEventListener("lostpointercapture", cancelar);
  };
}
