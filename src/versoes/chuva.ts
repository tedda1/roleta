/**
 * Chuva de estrelas: os brindes caem como estrelas cadentes, em fila, em colunas alternadas. No
 * meio da tela há uma "rede de luz": a estrela que passa por ela é a da vez. O giro faz a chuva
 * acelerar (rastros longos) e frear até a estrela do brinde parar presa na rede.
 */
import { type Palco, type Quadro, Particulas, brilho, cor, estrela, posicaoAssentada, rgba, semente, suave, texto } from "./base";

export function criarChuva(): Palco {
  const particulas = new Particulas();
  let explodiu = false;
  // gotas de fundo (chuva fina de estrelinhas)
  let gotas: { x: number; y: number; v: number; c: number }[] = [];
  let chave = "";
  /** sentido em que a fila anda (fica o último, para não "espelhar" quando para) */
  let cair = 1;

  const montarGotas = (q: Quadro) => {
    const k = `${Math.round(q.w)}|${Math.round(q.h)}`;
    if (k === chave) return;
    chave = k;
    const rnd = semente(99);
    gotas = Array.from({ length: q.leve ? 24 : 60 }, () => ({ x: rnd() * q.w, y: rnd() * q.h, v: 0.25 + rnd() * 0.5, c: Math.floor(rnd() * 9) }));
  };

  return {
    desenhar(ctx, q) {
      if (!q.n) return;
      montarGotas(q);
      const n = q.n;
      const L = q.lado;
      const cx = q.w / 2;
      const cy = q.h / 2;
      const ch = q.chegada;
      const venc = q.resultado >= 0 ? q.vencedor : -1;
      if (venc < 0) explodiu = false;
      const esp = L * 0.2; // distância vertical entre estrelas
      const vel = Math.abs(q.velocidade);
      // a chuva sempre CAI na tela: o sentido em que a posição anda decide a conta
      if (Math.abs(q.velocidade) > 0.05) cair = q.velocidade < 0 ? 1 : -1;

      // ---- chuva fina de fundo ----
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (const g of gotas) {
        g.y += (g.v * L * (0.25 + Math.min(4, vel) * 0.35)) * q.dt;
        if (g.y > q.h + 20) {
          g.y = -20;
          g.x = Math.random() * q.w;
        }
        const comp = L * (0.02 + Math.min(4, vel) * 0.02) * g.v;
        ctx.strokeStyle = rgba(cor(g.c), 0.35 * ch);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y - comp);
        ctx.lineTo(g.x, g.y);
        ctx.stroke();
      }
      ctx.restore();

      // ---- rede de luz ----
      const pulso = 0.6 + 0.4 * Math.sin(q.t * 3);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createLinearGradient(cx - L * 0.48, 0, cx + L * 0.48, 0);
      g.addColorStop(0, rgba("#38c6ff", 0));
      g.addColorStop(0.5, rgba("#ffffff", (0.5 + 0.3 * pulso) * ch));
      g.addColorStop(1, rgba("#38c6ff", 0));
      ctx.fillStyle = g;
      ctx.fillRect(cx - L * 0.48, cy - L * 0.003, L * 0.96, L * 0.006);
      for (let k = -3; k <= 3; k++) {
        const x = cx + k * L * 0.13;
        brilho(ctx, x, cy, L * 0.03, cor(k + 4), 0.5 * ch * (0.6 + 0.4 * Math.sin(q.t * 4 + k)));
      }
      brilho(ctx, cx, cy, L * 0.25, "#38c6ff", 0.15 * ch);
      ctx.restore();

      // ---- estrelas-brinde em fila ----
      const pos = posicaoAssentada(q);
      // quantas vagas cabem na tela (repete os brindes se forem poucos)
      const meio = Math.ceil(q.h / esp / 2) + 1;
      const base = Math.floor(pos);
      const frac = pos - base;
      for (let j = -meio; j <= meio; j++) {
        const slot = base + j;
        const i = ((slot % n) + n) % n;
        const y = cy + cair * (j + 0.5 - frac) * esp;
        if (y < -esp || y > q.h + esp) continue;
        const coluna = ((slot % 2) + 2) % 2 === 0 ? -1 : 1;
        const x = cx + coluna * L * 0.14 + Math.sin(slot * 1.7) * L * 0.04;
        const naRede = 1 - Math.min(1, Math.abs(y - cy) / (esp * 0.5));
        const ehVenc = i === venc && j === 0;
        const c = cor(i);
        const surge = suave(ch, 0.1 + ((j + meio) / (2 * meio)) * 0.5, 0.4 + ((j + meio) / (2 * meio)) * 0.5);
        // rastro para cima (proporcional à velocidade)
        const compRastro = L * (0.04 + Math.min(5, vel) * 0.08);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const gr = ctx.createLinearGradient(x, y, x, y - compRastro);
        gr.addColorStop(0, rgba("#ffffff", 0.75 * surge));
        gr.addColorStop(0.2, rgba(c, 0.6 * surge));
        gr.addColorStop(1, rgba(c, 0));
        ctx.strokeStyle = gr;
        ctx.lineCap = "round";
        ctx.lineWidth = L * 0.012;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - compRastro);
        ctx.stroke();
        let r = L * (0.016 + 0.012 * naRede);
        if (ehVenc) r *= 1.5 + 0.15 * Math.sin(q.t * 7);
        estrela(ctx, x, y, r, c, (0.8 + 0.7 * naRede + (ehVenc ? 0.6 : 0)) * surge, q.t + slot);
        if (ehVenc) {
          for (let anel = 0; anel < 3; anel++) {
            const u = (q.resultado * 0.7 + anel / 3) % 1;
            ctx.strokeStyle = rgba(c, (1 - u) * 0.75);
            ctx.lineWidth = L * 0.004 * (1 - u);
            ctx.beginPath();
            ctx.arc(x, y, r * 1.5 + u * L * 0.15, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
        const tam = L * 0.034 * (1 + 0.45 * naRede) * (ehVenc ? 1.2 : 1);
        texto(ctx, q.fatias[i]?.rotulo ?? "", x + coluna * -1 * L * 0.06, y, tam, q.fonte, ehVenc ? "#fff3c4" : "#e8eeff", (0.45 + 0.55 * naRede) * surge, coluna > 0 ? "right" : "left", L * 0.32);
      }

      // ---- comemoração ----
      if (venc >= 0 && !explodiu && q.resultado > 0.05) {
        explodiu = true;
        particulas.explodir(cx, cy, q.leve ? 50 : 120, L * 0.55);
      }
      particulas.desenhar(ctx, q.dt, L * 0.3);
    },
  };
}
