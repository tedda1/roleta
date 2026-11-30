/**
 * Faces dos designs alternativos da roleta (o original "constelação" fica em face.ts).
 * Mesma convenção: fatia começa às 12h e cresce no sentido horário; ctx já está transladado
 * para o centro; R é o raio útil.
 */
import type { Fatia } from "@/core/geometria";
import { CORES_LOGO_FATIA, type TemaRoleta } from "./temas";

const MEIO_PI = Math.PI / 2;
const TAU = Math.PI * 2;

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
}

/** Clareia (t > 0, rumo ao branco) ou escurece (t < 0, rumo ao preto) uma cor hex. */
function tom(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(t >= 0 ? c + (255 - c) * t : c * (1 + t));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function setor(ctx: CanvasRenderingContext2D, a0: number, a1: number, rIn: number, rOut: number) {
  ctx.beginPath();
  ctx.arc(0, 0, rOut, a0, a1);
  if (rIn > 0) ctx.arc(0, 0, rIn, a1, a0, true);
  else ctx.lineTo(0, 0);
  ctx.closePath();
}

function corDaFatia(i: number, n: number): string {
  let c = i % CORES_LOGO_FATIA.length;
  if (n > 1 && i === n - 1 && c === 0) c = 4; // vizinhas na emenda nunca iguais
  return CORES_LOGO_FATIA[c];
}

function ajustar(ctx: CanvasRenderingContext2D, texto: string, larguraMax: number, tamanho: number, minimo: number, fonte: (t: number) => string) {
  let t = tamanho;
  ctx.font = fonte(t);
  while (ctx.measureText(texto).width > larguraMax && t > minimo) {
    t -= 1;
    ctx.font = fonte(t);
  }
  let s = texto;
  if (ctx.measureText(s).width > larguraMax) {
    while (s.length > 1 && ctx.measureText(s + "…").width > larguraMax) s = s.slice(0, -1);
    s = s.trimEnd() + "…";
  }
  return { texto: s, tamanho: t };
}

interface EstiloRotulo {
  cor: (i: number) => string;
  sombra?: (i: number) => string;
  brilho?: number; // shadowBlur relativo ao tamanho
  contorno?: string; // cor do contorno (strokeText)
  peso?: number;
}

function rotulos(ctx: CanvasRenderingContext2D, fatias: readonly Fatia[], R: number, familia: string, e: EstiloRotulo, rIn = 0.24, rOut = 0.84) {
  const n = fatias.length;
  const peso = e.peso ?? 700;
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  fatias.forEach((f, i) => {
    const meio = f.inicio + f.largura / 2 - MEIO_PI;
    const corda = n > 1 ? 2 * (R * 0.55) * Math.sin(Math.min(f.largura, Math.PI) / 2) : R;
    const tamanho = Math.max(10, Math.min(R * 0.085, corda * 0.55));
    const fonte = (t: number) => `${peso} ${t}px ${familia}`;
    const aj = ajustar(ctx, f.rotulo, R * (rOut - rIn), tamanho, Math.max(9, R * 0.032), fonte);
    ctx.save();
    ctx.rotate(meio);
    ctx.font = fonte(aj.tamanho);
    if (e.contorno) {
      ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(2, aj.tamanho * 0.16);
      ctx.strokeStyle = e.contorno;
      ctx.strokeText(aj.texto, R * rOut, 0);
    }
    ctx.shadowColor = e.sombra ? e.sombra(i) : "rgba(0,0,0,0.6)";
    ctx.shadowBlur = aj.tamanho * (e.brilho ?? 0.25);
    ctx.fillStyle = e.cor(i);
    ctx.fillText(aj.texto, R * rOut, 0);
    ctx.restore();
  });
}

function divisorias(ctx: CanvasRenderingContext2D, fatias: readonly Fatia[], R: number, cor: string, largura: number, rIn: number, rOut: number, brilho?: string) {
  if (fatias.length < 2) return;
  ctx.save();
  ctx.strokeStyle = cor;
  ctx.lineWidth = largura;
  ctx.lineCap = "round";
  if (brilho) {
    ctx.shadowColor = brilho;
    ctx.shadowBlur = largura * 3;
  }
  for (const f of fatias) {
    const a = f.inicio - MEIO_PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * R * rIn, Math.sin(a) * R * rIn);
    ctx.lineTo(Math.cos(a) * R * rOut, Math.sin(a) * R * rOut);
    ctx.stroke();
  }
  ctx.restore();
}

function poeira(ctx: CanvasRenderingContext2D, R: number, n: number, quantidade: number, alfaMax: number, seed: number) {
  let s = seed + n * 13;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < quantidade; k++) {
    const ang = rnd() * TAU;
    const rr = R * (0.2 + rnd() * 0.72);
    const r = R * (0.002 + rnd() * 0.005);
    ctx.fillStyle = `rgba(255,255,255,${0.12 + rnd() * alfaMax})`;
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * rr, Math.sin(ang) * rr, r, 0, TAU);
    ctx.fill();
    // algumas com brilho em cruz
    if (rnd() < 0.08) {
      const x = Math.cos(ang) * rr;
      const y = Math.sin(ang) * rr;
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = Math.max(1, R * 0.002);
      ctx.beginPath();
      ctx.moveTo(x - r * 4, y);
      ctx.lineTo(x + r * 4, y);
      ctx.moveTo(x, y - r * 4);
      ctx.lineTo(x, y + r * 4);
      ctx.stroke();
    }
  }
}

// ---------- Neon ----------
function neon(ctx: CanvasRenderingContext2D, fatias: readonly Fatia[], R: number, familia: string) {
  const n = fatias.length;
  ctx.fillStyle = "#03050d";
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fill();
  // grade fina de fundo (estilo "palco neon")
  ctx.strokeStyle = "rgba(90,140,255,0.08)";
  ctx.lineWidth = Math.max(1, R * 0.002);
  for (let r = 0.3; r < 1; r += 0.1) {
    ctx.beginPath();
    ctx.arc(0, 0, R * r, 0, TAU);
    ctx.stroke();
  }
  fatias.forEach((f, i) => {
    const cor = corDaFatia(i, n);
    const folga = n > 1 ? Math.min(0.045, f.largura * 0.1) : 0;
    const a0 = f.inicio - MEIO_PI + folga;
    const a1 = f.inicio + f.largura - MEIO_PI - folga;
    // fundo da fatia: escuro com a cor subindo para a borda
    const g = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R);
    g.addColorStop(0, "rgba(3,5,13,1)");
    g.addColorStop(1, rgba(cor, 0.22));
    ctx.fillStyle = g;
    setor(ctx, a0, a1, R * 0.21, R * 0.95);
    ctx.fill();
    // contorno neon (duas passadas: brilho largo + tubo fino)
    ctx.save();
    ctx.lineJoin = "round";
    ctx.shadowColor = cor;
    ctx.shadowBlur = R * 0.05;
    ctx.strokeStyle = rgba(cor, 0.9);
    ctx.lineWidth = R * 0.014;
    setor(ctx, a0, a1, R * 0.21, R * 0.95);
    ctx.stroke();
    ctx.shadowBlur = R * 0.015;
    ctx.strokeStyle = tom(cor, 0.65);
    ctx.lineWidth = R * 0.005;
    ctx.stroke();
    ctx.restore();
  });
  // anel neon interno
  ctx.save();
  ctx.shadowColor = "#ffffff";
  ctx.shadowBlur = R * 0.04;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = R * 0.008;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.19, 0, TAU);
  ctx.stroke();
  ctx.restore();
  rotulos(ctx, fatias, R, familia, {
    cor: (i) => tom(corDaFatia(i, n), 0.55),
    sombra: (i) => corDaFatia(i, n),
    brilho: 0.7,
  });
}

// ---------- Gala dourada ----------
function ouro(ctx: CanvasRenderingContext2D, fatias: readonly Fatia[], R: number, familia: string) {
  const n = fatias.length;
  // alterna dourado e azul; com número ímpar de fatias a última é pérola (nenhuma vizinha igual)
  const perola = (i: number) => n > 1 && n % 2 === 1 && i === n - 1;
  const dourada = (i: number) => i % 2 === 0 && !perola(i);
  const clara = (i: number) => dourada(i) || perola(i);
  fatias.forEach((f, i) => {
    const a0 = f.inicio - MEIO_PI;
    const a1 = f.inicio + f.largura - MEIO_PI;
    const meio = (a0 + a1) / 2;
    if (perola(i)) {
      const g = ctx.createRadialGradient(0, 0, R * 0.15, 0, 0, R);
      g.addColorStop(0, "#c9d2e6");
      g.addColorStop(0.6, "#f4f6fb");
      g.addColorStop(1, "#ffffff");
      ctx.fillStyle = g;
    } else if (dourada(i)) {
      const gx = Math.cos(meio) * R;
      const gy = Math.sin(meio) * R;
      const g = ctx.createLinearGradient(-gy * 0.6, gx * 0.6, gy * 0.6, -gx * 0.6);
      g.addColorStop(0, "#8a6420");
      g.addColorStop(0.35, "#f3d27a");
      g.addColorStop(0.5, "#fff3c4");
      g.addColorStop(0.65, "#e9c46a");
      g.addColorStop(1, "#9a7024");
      ctx.fillStyle = g;
    } else {
      const g = ctx.createRadialGradient(0, 0, R * 0.15, 0, 0, R);
      g.addColorStop(0, "#050d24");
      g.addColorStop(0.6, "#0a2248");
      g.addColorStop(1, "#1b3a73");
      ctx.fillStyle = g;
    }
    setor(ctx, a0, a1, 0, R);
    ctx.fill();
    // arabesco discreto: arco interno fino
    ctx.strokeStyle = clara(i) ? "rgba(107,74,18,0.45)" : "rgba(233,196,106,0.55)";
    ctx.lineWidth = Math.max(1, R * 0.004);
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.88, a0 + 0.04, a1 - 0.04);
    ctx.stroke();
  });
  divisorias(ctx, fatias, R, "#f3d27a", Math.max(1.5, R * 0.012), 0.18, 0.99, "rgba(255,220,140,0.6)");
  // anéis dourados e ornamentos (losangos) no fim de cada divisória
  ctx.strokeStyle = "#e9c46a";
  ctx.lineWidth = Math.max(1.5, R * 0.01);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.985, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.2, 0, TAU);
  ctx.stroke();
  for (const f of fatias.length > 1 ? fatias : []) {
    const a = f.inicio - MEIO_PI;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(R * 0.94, 0);
    const d = R * 0.03;
    const g = ctx.createLinearGradient(-d, -d, d, d);
    g.addColorStop(0, "#fffbe8");
    g.addColorStop(1, "#b8862b");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-d, 0);
    ctx.lineTo(0, -d * 0.6);
    ctx.lineTo(d, 0);
    ctx.lineTo(0, d * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  rotulos(ctx, fatias, R, familia, {
    cor: (i) => (clara(i) ? "#1c2134" : "#f3d27a"),
    sombra: (i) => (clara(i) ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.7)"),
    brilho: 0.2,
  });
}

// ---------- Show de cores ----------
function show(ctx: CanvasRenderingContext2D, fatias: readonly Fatia[], R: number, familia: string) {
  const n = fatias.length;
  fatias.forEach((f, i) => {
    const cor = corDaFatia(i, n);
    const a0 = f.inicio - MEIO_PI;
    const a1 = f.inicio + f.largura - MEIO_PI;
    const g = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
    g.addColorStop(0, tom(cor, -0.35));
    g.addColorStop(0.6, cor);
    g.addColorStop(1, tom(cor, 0.15));
    ctx.fillStyle = g;
    setor(ctx, a0, a1, 0, R);
    ctx.fill();
  });
  // brilho de vidro na metade de cima
  const gl = ctx.createLinearGradient(0, -R, 0, R * 0.2);
  gl.addColorStop(0, "rgba(255,255,255,0.28)");
  gl.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gl;
  ctx.beginPath();
  ctx.ellipse(0, -R * 0.38, R * 0.86, R * 0.6, 0, 0, TAU);
  ctx.fill();
  divisorias(ctx, fatias, R, "#ffffff", Math.max(2, R * 0.014), 0.16, 0.985, "rgba(0,0,0,0.35)");
  // lâmpadas no aro (uma em cada divisória e uma no meio de cada fatia)
  const pontos: number[] = [];
  for (const f of fatias) pontos.push(f.inicio, f.inicio + f.largura / 2);
  if (fatias.length < 2) for (let k = 0; k < 16; k++) pontos.push((k / 16) * TAU);
  pontos.forEach((ang, k) => {
    const a = ang - MEIO_PI;
    const x = Math.cos(a) * R * 0.955;
    const y = Math.sin(a) * R * 0.955;
    const r = R * (k % 2 ? 0.016 : 0.022);
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r * 2.2);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.45, "rgba(255,240,200,0.95)");
    g.addColorStop(1, "rgba(255,220,150,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.2, 0, TAU);
    ctx.fill();
  });
  rotulos(ctx, fatias, R, familia, { cor: () => "#ffffff", contorno: "rgba(10,20,50,0.85)", brilho: 0.1, peso: 800 });
}

// ---------- Galáxia ----------
const NEBULOSAS = ["#3b1a6e", "#0f4c6e", "#5a1e5c", "#103a7a", "#1a5a5a", "#4a1e7a"] as const;

function galaxia(ctx: CanvasRenderingContext2D, fatias: readonly Fatia[], R: number, familia: string) {
  const n = fatias.length;
  let s = 31 + n * 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  fatias.forEach((f, i) => {
    let c = i % NEBULOSAS.length;
    if (n > 1 && i === n - 1 && c === 0) c = 2;
    const base = NEBULOSAS[c];
    const a0 = f.inicio - MEIO_PI;
    const a1 = f.inicio + f.largura - MEIO_PI;
    const g = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
    g.addColorStop(0, "#05020f");
    g.addColorStop(0.55, base);
    g.addColorStop(1, tom(base, 0.25));
    ctx.fillStyle = g;
    setor(ctx, a0, a1, 0, R);
    ctx.fill();
    // nuvens de nebulosa recortadas na fatia
    ctx.save();
    setor(ctx, a0, a1, 0, R);
    ctx.clip();
    for (let k = 0; k < 4; k++) {
      const ang = a0 + (a1 - a0) * rnd();
      const rr = R * (0.35 + rnd() * 0.55);
      const x = Math.cos(ang) * rr;
      const y = Math.sin(ang) * rr;
      const raio = R * (0.15 + rnd() * 0.25);
      const cor = ["#c48ad0", "#14b8a8", "#5b8cff", "#f29a1f"][Math.floor(rnd() * 4)];
      const gn = ctx.createRadialGradient(x, y, 0, x, y, raio);
      gn.addColorStop(0, rgba(cor, 0.32));
      gn.addColorStop(1, rgba(cor, 0));
      ctx.fillStyle = gn;
      ctx.beginPath();
      ctx.arc(x, y, raio, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  });
  poeira(ctx, R, n, 220, 0.6, 3);
  divisorias(ctx, fatias, R, "rgba(214,201,255,0.55)", Math.max(1, R * 0.005), 0.18, 0.97, "rgba(150,110,255,0.8)");
  ctx.save();
  ctx.shadowColor = "#9a7dff";
  ctx.shadowBlur = R * 0.03;
  ctx.strokeStyle = "rgba(214,201,255,0.8)";
  ctx.lineWidth = Math.max(1, R * 0.006);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.975, 0, TAU);
  ctx.stroke();
  ctx.restore();
  rotulos(ctx, fatias, R, familia, { cor: () => "#ffffff", sombra: () => "#b9a2ff", brilho: 0.55 });
}

/** Desenha a face de um tema alternativo (ctx no centro). */
export function desenharFaceTema(ctx: CanvasRenderingContext2D, tema: Exclude<TemaRoleta, "constelacao">, fatias: readonly Fatia[], R: number, familia: string) {
  ctx.fillStyle = "#050a1a";
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fill();
  if (!fatias.length) return;
  if (tema === "neon") neon(ctx, fatias, R, familia);
  else if (tema === "ouro") ouro(ctx, fatias, R, familia);
  else if (tema === "show") show(ctx, fatias, R, familia);
  else galaxia(ctx, fatias, R, familia);
}
