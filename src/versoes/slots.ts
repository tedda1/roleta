/**
 * Caça-níqueis cósmico: gabinete com três rolos. Cada rolo mostra os brindes (estrela colorida +
 * nome) e anda com o MESMO ângulo do sorteio, mas com o tempo do giro acelerado (1,5×, 1,25× e
 * 1×): o primeiro rolo para antes, depois o segundo e, por último, o terceiro — todos no brinde
 * sorteado, na linha do meio. Luzes do gabinete correm durante o giro e piscam no resultado.
 */
import { type Palco, Particulas, brilho, cor, estrela, rgba, suave, texto } from "./base";

const FATORES = [1.5, 1.25, 1];

function retArredondado(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function criarSlots(): Palco {
  const particulas = new Particulas();
  let explodiu = false;
  const sentido = [1, 1, 1];
  const parados = [true, true, true];

  return {
    desenhar(ctx, q) {
      if (!q.n) return;
      const n = q.n;
      const L = q.lado;
      const cx = q.w / 2;
      const cy = q.h / 2;
      const ch = q.chegada;
      const venc = q.resultado >= 0 ? q.vencedor : -1;
      if (venc < 0) explodiu = false;

      // gabinete
      const gw = L * 0.94;
      const gh = L * 0.7;
      const gx = cx - gw / 2;
      const gy = cy - gh / 2 + L * 0.04 + (1 - suave(ch, 0, 0.7)) * L * 0.25;
      ctx.save();
      ctx.globalAlpha = suave(ch, 0, 0.5);
      const metal = ctx.createLinearGradient(0, gy, 0, gy + gh);
      metal.addColorStop(0, "#c9d6ff");
      metal.addColorStop(0.08, "#6982b0");
      metal.addColorStop(0.5, "#374254");
      metal.addColorStop(0.92, "#6982b0");
      metal.addColorStop(1, "#1c2134");
      ctx.fillStyle = metal;
      retArredondado(ctx, gx, gy, gw, gh, L * 0.05);
      ctx.fill();
      ctx.fillStyle = "#081633";
      retArredondado(ctx, gx + L * 0.025, gy + L * 0.025, gw - L * 0.05, gh - L * 0.05, L * 0.035);
      ctx.fill();
      ctx.restore();

      // placa com a logo em cima
      const px = cx;
      const py = gy - L * 0.06;
      ctx.save();
      ctx.globalAlpha = suave(ch, 0.2, 0.7);
      const placa = ctx.createLinearGradient(0, py - L * 0.06, 0, py + L * 0.06);
      placa.addColorStop(0, "#ffffff");
      placa.addColorStop(1, "#c9d2e6");
      ctx.fillStyle = placa;
      retArredondado(ctx, px - L * 0.2, py - L * 0.06, L * 0.4, L * 0.12, L * 0.06);
      ctx.fill();
      ctx.strokeStyle = "#e9c46a";
      ctx.lineWidth = L * 0.006;
      ctx.stroke();
      if (q.logo && q.logo.complete && q.logo.naturalWidth) {
        const lh = L * 0.085;
        const lw = (lh * q.logo.naturalWidth) / q.logo.naturalHeight;
        ctx.drawImage(q.logo, px - lw / 2, py - lh / 2, lw, lh);
      }
      ctx.restore();

      // lâmpadas em volta do gabinete (correm no giro, piscam no resultado)
      const nl = 22;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let k = 0; k < nl; k++) {
        const u = k / nl;
        const per = 2 * (gw + gh);
        let d = u * per;
        let x: number;
        let y: number;
        if (d < gw) {
          x = gx + d;
          y = gy;
        } else if ((d -= gw) < gh) {
          x = gx + gw;
          y = gy + d;
        } else if ((d -= gh) < gw) {
          x = gx + gw - d;
          y = gy + gh;
        } else {
          d -= gw;
          x = gx;
          y = gy + gh - d;
        }
        let acesa = 0.35 + 0.25 * Math.sin(q.t * 2 + k);
        if (q.giro >= 0) acesa = (Math.floor(q.t * 14) + k) % 4 === 0 ? 1 : 0.25;
        if (venc >= 0) acesa = Math.floor(q.t * 6) % 2 === k % 2 ? 1 : 0.2;
        brilho(ctx, x, y, L * 0.03, cor(k), acesa * ch);
        brilho(ctx, x, y, L * 0.008, "#ffffff", acesa * ch);
      }
      ctx.restore();

      // rolos
      const margem = L * 0.05;
      const ix = gx + margem;
      const iy = gy + margem;
      const iw = gw - margem * 2;
      const ih = gh - margem * 2;
      const rw = iw / 3;
      const esp = ih / 3;
      for (let r = 0; r < 3; r++) {
        const rx = ix + r * rw;
        // fundo do rolo (cilindro: claro no meio, escuro nas bordas)
        ctx.save();
        const cil = ctx.createLinearGradient(0, iy, 0, iy + ih);
        cil.addColorStop(0, "#050b1d");
        cil.addColorStop(0.5, "#14284f");
        cil.addColorStop(1, "#050b1d");
        ctx.fillStyle = cil;
        ctx.fillRect(rx + L * 0.006, iy, rw - L * 0.012, ih);
        ctx.restore();

        // posição do rolo: tempo do giro acelerado; assenta no meio do item quando ele termina
        const posBruta = q.posicaoAcelerada(FATORES[r]);
        const giroR = q.giro >= 0 ? Math.min(1, q.giro * FATORES[r]) : -1;
        const parou = q.giro < 0 || giroR >= 1;
        if (parou && !parados[r] && q.giro >= 0) {
          // "clac" do rolo parando: pequeno brilho na linha
          particulas.explodir(rx + rw / 2, cy, q.leve ? 6 : 14, L * 0.25);
        }
        parados[r] = parou;
        const kk = Math.floor(posBruta);
        const frac = posBruta - kk;
        const assenta = giroR >= 0 ? suave(giroR, 0.8, 1) : q.fase === "resultado" ? 1 : 0;
        const pos = kk + 0.5 + (frac - 0.5) * (1 - assenta);
        const vel = q.giro >= 0 && !parou ? Math.abs(q.velocidade) * FATORES[r] : 0;
        if (Math.abs(q.velocidade) > 0.05) sentido[r] = q.velocidade < 0 ? 1 : -1;

        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, iy, rw, ih);
        ctx.clip();
        const base = Math.floor(pos);
        const fr = pos - base;
        for (let j = -3; j <= 3; j++) {
          const slot = base + j;
          const i = ((slot % n) + n) % n;
          const y = cy + sentido[r] * (j + 0.5 - fr) * esp;
          if (y < iy - esp || y > iy + ih + esp) continue;
          const dist = Math.abs(y - cy) / (ih / 2);
          const curva = Math.cos(Math.min(1, dist) * Math.PI * 0.45); // achata nas bordas do cilindro
          const ehVenc = venc === i && j === 0;
          const alfa = 0.35 + 0.65 * curva;
          ctx.save();
          ctx.translate(rx + rw / 2, y);
          ctx.scale(1, 0.6 + 0.4 * curva);
          // borrão de velocidade
          if (vel > 2) {
            ctx.globalCompositeOperation = "lighter";
            brilho(ctx, 0, 0, esp * 0.5, cor(i), 0.25);
            ctx.globalCompositeOperation = "source-over";
          }
          ctx.globalCompositeOperation = "lighter";
          estrela(ctx, 0, -esp * 0.15, L * 0.016 * (ehVenc ? 1.4 + 0.15 * Math.sin(q.t * 7) : 1), cor(i), (vel > 6 ? 0.5 : 1) * alfa * (ehVenc ? 1.6 : 1), q.t + slot);
          ctx.globalCompositeOperation = "source-over";
          texto(ctx, q.fatias[i]?.rotulo ?? "", 0, esp * 0.2, L * 0.028 * (ehVenc ? 1.15 : 1), q.fonte, ehVenc ? "#fff3c4" : "#e8eeff", alfa * (vel > 6 ? 0.4 : 1), "center", rw * 0.9);
          ctx.restore();
        }
        ctx.restore();
        // sombra das bordas do cilindro
        ctx.save();
        const sombra = ctx.createLinearGradient(0, iy, 0, iy + ih);
        sombra.addColorStop(0, "rgba(2,6,18,0.9)");
        sombra.addColorStop(0.28, "rgba(2,6,18,0)");
        sombra.addColorStop(0.72, "rgba(2,6,18,0)");
        sombra.addColorStop(1, "rgba(2,6,18,0.9)");
        ctx.fillStyle = sombra;
        ctx.fillRect(rx, iy, rw, ih);
        // divisória
        if (r > 0) {
          ctx.fillStyle = "rgba(169,187,234,0.35)";
          ctx.fillRect(rx - 1, iy, 2, ih);
        }
        ctx.restore();
      }

      // linha do prêmio
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const brilhoLinha = venc >= 0 ? 0.7 + 0.3 * Math.sin(q.t * 8) : 0.35;
      ctx.strokeStyle = rgba("#ffd23f", brilhoLinha * ch);
      ctx.lineWidth = L * 0.004;
      ctx.strokeRect(ix, cy - esp / 2, iw, esp);
      ctx.restore();
      // setas laterais
      ctx.save();
      ctx.fillStyle = rgba("#ffd23f", 0.9 * ch);
      for (const lado of [-1, 1]) {
        const x = lado < 0 ? ix - L * 0.004 : ix + iw + L * 0.004;
        ctx.beginPath();
        ctx.moveTo(x, cy);
        ctx.lineTo(x + lado * -1 * -L * 0.03, cy - L * 0.02);
        ctx.lineTo(x + lado * -1 * -L * 0.03, cy + L * 0.02);
        ctx.fill();
      }
      ctx.restore();

      // comemoração
      if (venc >= 0 && !explodiu && q.resultado > 0.05) {
        explodiu = true;
        for (let r = 0; r < 3; r++) particulas.explodir(ix + rw * (r + 0.5), cy, q.leve ? 20 : 45, L * 0.45);
      }
      particulas.desenhar(ctx, q.dt, L * 0.3);
    },
  };
}
