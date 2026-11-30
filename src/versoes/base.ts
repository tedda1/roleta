/**
 * Base das versões alternativas da roleta (Constelação, Órbitas, Chuva de estrelas e
 * Caça-níqueis cósmico). Todas são só PALCOS: leem o mesmo ângulo (theta) que a roleta usa,
 * decidido pela máquina de estados. Como o "item sob o ponteiro" é calculado do theta com a
 * mesma função da roleta (fatiaSobPonteiro), cada versão para EXATAMENTE no brinde já
 * sorteado e gravado — nenhuma delas decide nada.
 *
 * Desenho em canvas 2D com brilho aditivo ("lighter"): leve para qualquer PC.
 */
import { TAU, type Fatia, modPositivo } from "@/core/geometria";
import type { Fase } from "@/core/totem";

export const VERSOES = ["roleta", "constelacao", "orbitas", "chuva", "slots"] as const;
export type Versao = (typeof VERSOES)[number];
export const NOMES_VERSAO: Record<Versao, string> = {
  roleta: "Roleta",
  constelacao: "Constelação",
  orbitas: "Órbitas",
  chuva: "Chuva de estrelas",
  slots: "Caça-níqueis cósmico",
};
/** Chamada do painel "pronto" (o gesto é o mesmo: arrastar e soltar). */
export const CHAMADAS: Record<Versao, string> = {
  roleta: "Arraste a roleta no sentido horário ↻",
  constelacao: "Arraste o céu para lançar a cadente!",
  orbitas: "Arraste para girar os planetas!",
  chuva: "Arraste para fazer chover estrelas!",
  slots: "Arraste para girar os rolos!",
};
export const lerVersao = (v: unknown): Versao | null => (VERSOES.includes(v as Versao) ? (v as Versao) : null);

/** Cores da logo, clareadas onde preciso para brilhar sobre o azul profundo. */
export const CORES = ["#18a4f0", "#f29a1f", "#c48ad0", "#14b8a8", "#5fd0d2", "#8fd13a", "#5b8cff", "#f6dc3a", "#f0505a"] as const;
export const cor = (i: number) => CORES[((i % CORES.length) + CORES.length) % CORES.length];

export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export const suave = (x: number, a: number, b: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Tudo o que um palco precisa para desenhar um quadro. */
export interface Quadro {
  /** tamanho em pixels CSS do canvas e lado do quadrado útil */
  w: number;
  h: number;
  lado: number;
  t: number;
  dt: number;
  fatias: readonly Fatia[];
  n: number;
  /** item sob o "ponteiro" (o mesmo índice da roleta) e posição contínua (índice + fração 0..1) */
  indice: number;
  posicao: number;
  /** velocidade do cursor (itens por segundo, com sinal) */
  velocidade: number;
  fase: Fase;
  /** progresso do giro 0..1 (-1 fora do giro) */
  giro: number;
  /** s desde que entrou em "resultado" depois de um giro (-1 fora) */
  resultado: number;
  /** índice vencedor (durante giro/resultado), senão -1 */
  vencedor: number;
  /** chegada depois do CPF: 0..1 (1 = parado) */
  chegada: number;
  /** posição contínua com o tempo do giro acelerado por `fator` (caça-níqueis: rolos param antes) */
  posicaoAcelerada: (fator: number) => number;
  /** θ com o ponteiro "assentado" no meio do item perto do fim (versões que giram, ex.: Órbitas) */
  thetaVisual: number;
  logo: HTMLImageElement | null;
  fonte: string;
  leve: boolean;
}

export interface Palco {
  desenhar(ctx: CanvasRenderingContext2D, q: Quadro): void;
}

/** Posição contínua (índice + fração) sob o ponteiro para a rotação theta. */
export function posicaoNoTheta(fatias: readonly Fatia[], theta: number): number {
  if (!fatias.length) return 0;
  const phi = modPositivo(-theta, TAU);
  for (const f of fatias) {
    if (phi >= f.inicio && phi < f.inicio + f.largura) return f.indice + (phi - f.inicio) / f.largura;
  }
  const u = fatias[fatias.length - 1];
  return u.indice + 0.999;
}

/**
 * Posição usada para DESENHAR: perto do fim do giro (e no resultado) a fração vai para o meio
 * do item (0,5), sem mudar o item — o cursor "assenta" no brinde em vez de parar na borda.
 */
export function posicaoAssentada(q: Pick<Quadro, "posicao" | "giro" | "resultado" | "fase">, posicao = q.posicao): number {
  const k = Math.floor(posicao);
  const frac = posicao - k;
  let assenta = 0;
  if (q.giro >= 0) assenta = suave(q.giro, 0.8, 1);
  else if (q.fase === "resultado") assenta = 1;
  return k + 0.5 + (frac - 0.5) * (1 - assenta);
}

// ---------- desenho ----------
/** Brilho redondo (gradiente radial), já em modo aditivo. */
export function brilho(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, hex: string, a: number) {
  if (r <= 0 || a <= 0.003) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(hex, a));
  g.addColorStop(0.35, rgba(hex, a * 0.35));
  g.addColorStop(1, rgba(hex, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Estrela: núcleo branco, halo colorido e raios em cruz (rotacionáveis). Modo aditivo. */
export function estrela(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, hex: string, intensidade: number, giro = 0) {
  if (intensidade <= 0.003) return;
  brilho(ctx, x, y, r * 3.2, hex, 0.55 * intensidade);
  brilho(ctx, x, y, r * 1.1, "#ffffff", 0.95 * Math.min(1, intensidade));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(giro);
  for (let k = 0; k < 4; k++) {
    const comp = r * (k % 2 ? 3.2 : 4.6) * (0.6 + 0.4 * intensidade);
    const g = ctx.createLinearGradient(0, 0, comp, 0);
    g.addColorStop(0, rgba("#ffffff", 0.9 * Math.min(1, intensidade)));
    g.addColorStop(0.3, rgba(hex, 0.5 * intensidade));
    g.addColorStop(1, rgba(hex, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.18);
    ctx.lineTo(comp, 0);
    ctx.lineTo(0, r * 0.18);
    ctx.fill();
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();
}

/** Texto com sombra suave (fora do modo aditivo). */
export function texto(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  tamanho: number,
  fonte: string,
  corTexto: string,
  alfa: number,
  alinhar: CanvasTextAlign = "center",
  largMax?: number,
) {
  if (alfa <= 0.01 || !s) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alfa);
  ctx.font = `700 ${Math.round(tamanho)}px ${fonte}`;
  ctx.textAlign = alinhar;
  ctx.textBaseline = "middle";
  let t = tamanho;
  if (largMax) {
    while (t > 9 && ctx.measureText(s).width > largMax) {
      t -= 1;
      ctx.font = `700 ${Math.round(t)}px ${fonte}`;
    }
  }
  ctx.shadowColor = "rgba(0, 6, 24, 0.9)";
  ctx.shadowBlur = tamanho * 0.5;
  ctx.fillStyle = corTexto;
  ctx.fillText(s, x, y);
  ctx.restore();
}

/** Medalhão com a logo (disco perolado + aro dourado), como no centro da roleta. */
export function medalhao(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, logo: HTMLImageElement | null, pulso = 0) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  brilho(ctx, x, y, r * 2.2, "#ffd77a", 0.28 + 0.25 * pulso);
  ctx.restore();
  ctx.save();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.55, "#f1f4fa");
  g.addColorStop(1, "#c9d2e6");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.07);
  ctx.strokeStyle = "#e9c46a";
  ctx.stroke();
  if (logo && logo.complete && logo.naturalWidth) {
    const lw = r * 1.6;
    const lh = (lw * logo.naturalHeight) / logo.naturalWidth;
    ctx.drawImage(logo, x - lw / 2, y - lh / 2, lw, lh);
  }
  ctx.restore();
}

// ---------- partículas (explosões de comemoração e faíscas) ----------
interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vida: number;
  total: number;
  r: number;
  cor: string;
}

export class Particulas {
  private lista: Particula[] = [];

  explodir(x: number, y: number, quantidade: number, escala: number, cores: readonly string[] = CORES) {
    for (let i = 0; i < quantidade; i++) {
      const a = Math.random() * TAU;
      const v = escala * (0.4 + Math.random() * 1.6);
      const total = 0.8 + Math.random() * 1.2;
      this.lista.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - escala * 0.3,
        vida: total,
        total,
        r: escala * (0.012 + Math.random() * 0.02),
        cor: cores[i % cores.length],
      });
    }
    if (this.lista.length > 600) this.lista.splice(0, this.lista.length - 600);
  }

  desenhar(ctx: CanvasRenderingContext2D, dt: number, gravidade: number) {
    if (!this.lista.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.lista) {
      p.vida -= dt;
      p.vx *= 1 - dt * 1.4;
      p.vy = p.vy * (1 - dt * 1.4) + gravidade * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const a = Math.max(0, p.vida / p.total);
      brilho(ctx, p.x, p.y, p.r * 4, p.cor, a * 0.8);
      brilho(ctx, p.x, p.y, p.r * 1.2, "#ffffff", a);
    }
    ctx.restore();
    this.lista = this.lista.filter((p) => p.vida > 0);
  }
}

/** Gerador pseudoaleatório com semente (layouts estáveis entre quadros). */
export function semente(s: number) {
  let a = s >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
