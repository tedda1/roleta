/**
 * Constelação: cada brinde é uma estrela de uma constelação em volta da logo. Uma cadente nas
 * cores da logo percorre o caminho da constelação (na ordem das fatias), acendendo as estrelas
 * e as ligações por onde passa, desacelera e assenta na estrela do brinde, que vira supernova.
 */
import { TAU } from "@/core/geometria";
import { type Palco, type Quadro, Particulas, brilho, cor, estrela, medalhao, posicaoAssentada, rgba, semente, suave, texto } from "./base";

interface Ponto {
  x: number;
  y: number;
  /** direção para fora (rótulo) */
  ux: number;
  uy: number;
}

export function criarConstelacao(): Palco {
  let chave = "";
  let pontos: Ponto[] = [];
  let aceso: number[] = [];
  let ultimoIndice = -1;
  const rastro: { x: number; y: number }[] = [];
  const particulas = new Particulas();
  let explodiu = false;

  const montar = (q: Quadro) => {
    const k = `${q.n}|${Math.round(q.w)}|${Math.round(q.h)}`;
    if (k === chave) return;
    chave = k;
    const rnd = semente(7 + q.n * 13);
    const cx = q.w / 2;
    const cy = q.h / 2;
    const R = q.lado * 0.36;
    pontos = [];
    for (let i = 0; i < q.n; i++) {
      // no sentido horário a partir das 12h, como as fatias; raio ondulado = desenho orgânico
      const a = -Math.PI / 2 + ((i + 0.5) / q.n) * TAU;
      const r = q.n <= 3 ? 0.72 : 0.66 + 0.2 * Math.sin(3 * a + 0.7) + (rnd() - 0.5) * 0.1;
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      pontos.push({ x: cx + ux * R * r, y: cy + uy * R * r, ux, uy });
    }
    aceso = new Array(q.n).fill(0);
    rastro.length = 0;
  };

  /** Ponto do caminho fechado para a posição contínua p (estrela i em p = i + 0,5). */
  const noCaminho = (p: number): { x: number; y: number } => {
    const n = pontos.length;
    const s = p - 0.5;
    const i0 = ((Math.floor(s) % n) + n) % n;
    const i1 = (i0 + 1) % n;
    const f = s - Math.floor(s);
    // curva suave (Catmull-Rom) entre i0 e i1
    const a = pontos[(i0 - 1 + n) % n];
    const b = pontos[i0];
    const c = pontos[i1];
    const d = pontos[(i1 + 1) % n];
    const cr = (p0: number, p1: number, p2: number, p3: number) =>
      0.5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
    return { x: cr(a.x, b.x, c.x, d.x), y: cr(a.y, b.y, c.y, d.y) };
  };

  return {
    desenhar(ctx, q) {
      if (!q.n) return;
      montar(q);
      const n = q.n;
      const cx = q.w / 2;
      const cy = q.h / 2;
      const L = q.lado;
      const ch = q.chegada;

      // estrelas acendem quando a cadente passa e apagam devagar
      if (q.indice !== ultimoIndice && q.indice >= 0) {
        if (q.fase === "girando" || q.giro >= 0) aceso[q.indice] = 1;
        ultimoIndice = q.indice;
      }
      for (let i = 0; i < n; i++) aceso[i] = Math.max(0, aceso[i] - q.dt * 1.1);

      const venc = q.resultado >= 0 ? q.vencedor : -1;
      if (venc < 0) explodiu = false;

      // ---- ligações (constelação) ----
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 0; i < n; i++) {
        const a = pontos[i];
        const b = pontos[(i + 1) % n];
        const apareca = suave(ch, (i / n) * 0.6, (i / n) * 0.6 + 0.35);
        if (apareca <= 0) continue;
        const luz = Math.max(aceso[i], aceso[(i + 1) % n]) * 0.8;
        ctx.strokeStyle = rgba("#a9bbea", (0.22 + 0.5 * luz) * apareca);
        ctx.lineWidth = L * (0.0025 + 0.003 * luz);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x + (b.x - a.x) * apareca, a.y + (b.y - a.y) * apareca);
        ctx.stroke();
      }
      // ligações internas finas (dão estrutura de mapa celeste)
      ctx.strokeStyle = rgba("#a9bbea", 0.08 * ch);
      ctx.lineWidth = L * 0.0018;
      for (let i = 0; i < n; i += 3) {
        const a = pontos[i];
        const b = pontos[(i + Math.floor(n / 2)) % n];
        if (n < 6) break;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();

      // ---- logo no centro ----
      const pulsoVenc = venc >= 0 ? 0.5 + 0.5 * Math.sin(q.t * 6) : 0;
      medalhao(ctx, cx, cy, L * 0.09 * (0.6 + 0.4 * suave(ch, 0, 0.6)), q.logo, pulsoVenc);

      // ---- estrelas ----
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < n; i++) {
        const p = pontos[i];
        const apareca = suave(ch, (i / n) * 0.6, (i / n) * 0.6 + 0.3);
        const tw = 0.85 + 0.15 * Math.sin(q.t * 2.3 + i * 1.7);
        let r = L * 0.011 * (1 + aceso[i] * 0.8);
        let intens = (0.55 + 0.6 * aceso[i]) * tw * apareca;
        if (i === venc) {
          const k = Math.min(1, q.resultado / 0.6);
          r = L * (0.011 + 0.02 * k) * (1 + 0.15 * Math.sin(q.t * 7));
          intens = 1.6;
          // anéis da supernova
          for (let anel = 0; anel < 3; anel++) {
            const u = ((q.resultado * 0.8 + anel / 3) % 1);
            ctx.strokeStyle = rgba(cor(i), (1 - u) * 0.7);
            ctx.lineWidth = L * 0.004 * (1 - u);
            ctx.beginPath();
            ctx.arc(p.x, p.y, L * 0.02 + u * L * 0.14, 0, TAU);
            ctx.stroke();
          }
        }
        estrela(ctx, p.x, p.y, r, cor(i), intens, q.t * 0.4 + i);
      }
      ctx.restore();

      // ---- rótulos ----
      const tam = L * (n > 14 ? 0.024 : n > 9 ? 0.028 : 0.033);
      for (let i = 0; i < n; i++) {
        const p = pontos[i];
        const apareca = suave(ch, (i / n) * 0.6 + 0.15, (i / n) * 0.6 + 0.45);
        const destaque = i === venc ? 1 : aceso[i];
        const dist = L * 0.055;
        const alinhar: CanvasTextAlign = Math.abs(p.ux) < 0.3 ? "center" : p.ux > 0 ? "left" : "right";
        texto(
          ctx,
          q.fatias[i]?.rotulo ?? "",
          p.x + p.ux * dist * (Math.abs(p.ux) < 0.3 ? 0 : 0.7),
          p.y + p.uy * dist,
          tam * (1 + 0.35 * destaque),
          q.fonte,
          i === venc ? "#fff3c4" : "#e8eeff",
          (0.7 + 0.3 * destaque) * apareca,
          alinhar,
          L * 0.3,
        );
      }

      // ---- cadente ----
      const pos = posicaoAssentada(q);
      const cabeca = noCaminho(pos);
      rastro.unshift(cabeca);
      if (rastro.length > 26) rastro.length = 26;
      const visivel = suave(ch, 0.55, 0.9) * (q.resultado >= 0 ? 1 - suave(q.resultado, 0.2, 0.8) : 1);
      if (visivel > 0.01 && q.indice >= 0) {
        const c = cor(q.indice);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.lineCap = "round";
        for (let j = rastro.length - 1; j > 0; j--) {
          const a = rastro[j];
          const b = rastro[j - 1];
          const k = 1 - j / rastro.length;
          ctx.strokeStyle = rgba(j < 4 ? "#ffffff" : c, k * 0.8 * visivel);
          ctx.lineWidth = L * 0.012 * k + 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        estrela(ctx, cabeca.x, cabeca.y, L * 0.012, c, 1.3 * visivel, q.t * 3);
        brilho(ctx, cabeca.x, cabeca.y, L * 0.08, c, 0.35 * visivel);
        ctx.restore();
      }

      // ---- comemoração ----
      if (venc >= 0 && !explodiu && q.resultado > 0.05) {
        explodiu = true;
        const p = pontos[venc];
        particulas.explodir(p.x, p.y, q.leve ? 50 : 110, L * 0.5);
      }
      particulas.desenhar(ctx, q.dt, L * 0.25);
    },
  };
}
