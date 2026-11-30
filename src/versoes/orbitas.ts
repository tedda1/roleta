/**
 * Órbitas: a logo é o sol no centro e cada brinde é um planeta numa órbita inclinada (uma ou
 * duas faixas, alternadas). Todos giram juntos com o mesmo ângulo da roleta; o planeta que
 * para na frente, na mira do cometa (embaixo), é o brinde. Profundidade simples: planetas atrás
 * do sol são menores e mais escuros e passam por trás dele.
 */
import { TAU } from "@/core/geometria";
import { type Palco, Particulas, brilho, cor, estrela, medalhao, rgba, suave, texto } from "./base";

export function criarOrbitas(): Palco {
  const particulas = new Particulas();
  let explodiu = false;

  return {
    desenhar(ctx, q) {
      if (!q.n) return;
      const n = q.n;
      const L = q.lado;
      const cx = q.w / 2;
      const cy = q.h / 2 - L * 0.02;
      const ch = q.chegada;
      const inclina = 0.42;
      const duas = n > 8;
      const raios = duas ? [L * 0.3, L * 0.44] : [L * 0.4];
      const venc = q.resultado >= 0 ? q.vencedor : -1;
      if (venc < 0) explodiu = false;
      // a mesma conta da roleta: θ gira tudo; +π leva o "ponteiro" para a frente (embaixo)
      const theta = q.thetaVisual;
      // chegada: as órbitas abrem do centro
      const abre = 0.35 + 0.65 * suave(ch, 0, 0.8);

      // ---- órbitas ----
      ctx.save();
      for (const R of raios) {
        ctx.strokeStyle = rgba("#a9bbea", 0.22 * ch);
        ctx.lineWidth = Math.max(1, L * 0.002);
        ctx.setLineDash([L * 0.006, L * 0.012]);
        ctx.beginPath();
        ctx.ellipse(cx, cy, R * abre, R * inclina * abre, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();

      interface Planeta {
        i: number;
        x: number;
        y: number;
        z: number;
        r: number;
      }
      const planetas: Planeta[] = [];
      for (let i = 0; i < n; i++) {
        const f = q.fatias[i];
        const centro = f.inicio + f.largura / 2;
        const a = centro + theta + Math.PI;
        const R = raios[duas ? i % 2 : 0] * abre;
        const x = cx + Math.sin(a) * R;
        const y = cy - Math.cos(a) * R * inclina;
        const z = -Math.cos(a); // 1 = frente
        const tam = L * (n > 14 ? 0.03 : n > 8 ? 0.036 : 0.046) * (0.72 + 0.34 * (z + 1) / 2) * (i === venc ? 1.35 : 1);
        planetas.push({ i, x, y, z, r: tam * suave(ch, 0.1 + (i / n) * 0.4, 0.4 + (i / n) * 0.4) });
      }
      planetas.sort((a, b) => a.z - b.z);

      const desenharPlaneta = (p: Planeta) => {
        if (p.r <= 0.5) return;
        const c = cor(p.i);
        const luz = 0.55 + 0.45 * (p.z + 1) / 2;
        const destaque = p.i === venc ? 1 : p.i === q.indice && q.giro >= 0 ? 0.6 : 0;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        brilho(ctx, p.x, p.y, p.r * (2.4 + destaque * 1.6), c, (0.25 + 0.45 * destaque) * luz);
        ctx.restore();
        // anel (alguns planetas)
        const temAnel = p.i % 3 === 0;
        if (temAnel) {
          ctx.save();
          ctx.strokeStyle = rgba("#ffe9b0", 0.55 * luz);
          ctx.lineWidth = p.r * 0.16;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.r * 1.75, p.r * 0.45, -0.35, Math.PI, TAU);
          ctx.stroke();
          ctx.restore();
        }
        const g = ctx.createRadialGradient(p.x - p.r * 0.4, p.y - p.r * 0.45, p.r * 0.1, p.x, p.y, p.r);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.25, c);
        g.addColorStop(1, rgba("#050d24", 0.95));
        ctx.save();
        ctx.globalAlpha = luz;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.fill();
        // faixas de atmosfera
        ctx.globalAlpha = 0.18 * luz;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = p.r * 0.12;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + p.r * 0.2, p.r * 0.85, p.r * 0.18, 0, 0, Math.PI);
        ctx.stroke();
        ctx.restore();
        if (temAnel) {
          ctx.save();
          ctx.strokeStyle = rgba("#ffe9b0", 0.7 * luz);
          ctx.lineWidth = p.r * 0.16;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.r * 1.75, p.r * 0.45, -0.35, 0, Math.PI);
          ctx.stroke();
          ctx.restore();
        }
        if (p.i === venc) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          for (let anel = 0; anel < 3; anel++) {
            const u = (q.resultado * 0.7 + anel / 3) % 1;
            ctx.strokeStyle = rgba(cor(p.i), (1 - u) * 0.75);
            ctx.lineWidth = L * 0.004 * (1 - u);
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * (1.2 + u * 3), 0, TAU);
            ctx.stroke();
          }
          ctx.restore();
        }
        // rótulo
        const tam = L * (n > 14 ? 0.022 : n > 8 ? 0.026 : 0.032) * (0.8 + 0.3 * (p.z + 1) / 2) * (1 + 0.3 * destaque);
        texto(ctx, q.fatias[p.i]?.rotulo ?? "", p.x, p.y + p.r + tam * 0.95, tam, q.fonte, p.i === venc ? "#fff3c4" : "#e8eeff", (0.45 + 0.55 * (p.z + 1) / 2) * suave(ch, 0.4, 0.9), "center", L * 0.26);
      };

      // atrás do sol, sol, na frente
      for (const p of planetas) if (p.z < 0) desenharPlaneta(p);
      // ---- sol (logo) com coroa girando ----
      const rs = L * 0.1 * (0.5 + 0.5 * suave(ch, 0, 0.5));
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      brilho(ctx, cx, cy, rs * 3.2, "#ffb347", 0.35);
      ctx.translate(cx, cy);
      ctx.rotate(q.t * 0.15);
      for (let k = 0; k < 12; k++) {
        const comp = rs * (1.7 + 0.35 * Math.sin(q.t * 2 + k * 1.3));
        const g = ctx.createLinearGradient(0, 0, comp, 0);
        g.addColorStop(0, rgba("#ffd77a", 0.5));
        g.addColorStop(1, rgba("#ff8a2a", 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(rs * 0.8, -rs * 0.12);
        ctx.lineTo(comp, 0);
        ctx.lineTo(rs * 0.8, rs * 0.12);
        ctx.fill();
        ctx.rotate(TAU / 12);
      }
      ctx.restore();
      medalhao(ctx, cx, cy, rs, q.logo, venc >= 0 ? 0.5 + 0.5 * Math.sin(q.t * 6) : 0);
      for (const p of planetas) if (p.z >= 0) desenharPlaneta(p);

      // ---- mira do cometa na frente (embaixo) ----
      const mx = cx;
      const my = cy + raios[raios.length - 1] * inclina * abre + L * 0.1;
      const pulso = 0.6 + 0.4 * Math.sin(q.t * 4);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // cometa com cauda para baixo, apontando para a órbita
      const cauda = ctx.createLinearGradient(mx, my, mx, my + L * 0.1);
      cauda.addColorStop(0, rgba("#ffffff", 0.8 * ch));
      cauda.addColorStop(1, rgba("#38c6ff", 0));
      ctx.fillStyle = cauda;
      ctx.beginPath();
      ctx.moveTo(mx - L * 0.012, my);
      ctx.lineTo(mx, my + L * 0.1);
      ctx.lineTo(mx + L * 0.012, my);
      ctx.fill();
      estrela(ctx, mx, my, L * 0.012, "#38c6ff", (1 + 0.3 * pulso) * ch, q.t);
      ctx.restore();
      // seta para cima
      ctx.save();
      ctx.fillStyle = rgba("#fff3c4", 0.85 * ch);
      ctx.beginPath();
      ctx.moveTo(mx, my - L * 0.035);
      ctx.lineTo(mx - L * 0.014, my - L * 0.014);
      ctx.lineTo(mx + L * 0.014, my - L * 0.014);
      ctx.fill();
      ctx.restore();

      // ---- comemoração ----
      if (venc >= 0 && !explodiu && q.resultado > 0.05) {
        explodiu = true;
        const p = planetas.find((x) => x.i === venc);
        if (p) particulas.explodir(p.x, p.y, q.leve ? 50 : 110, L * 0.5);
      }
      particulas.desenhar(ctx, q.dt, L * 0.25);
    },
  };
}
