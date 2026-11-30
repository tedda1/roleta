"use client";
/**
 * Comemoração do resultado, em tela cheia: chuva de confetes nas cores da logo (com dois
 * "canhões" de confete nos cantos), a foto do brinde grande com raios de luz girando atrás,
 * o nome do brinde e o código de retirada. Substitui o painel lateral no resultado.
 * Confetes em canvas 2D (leve: menos peças); respeita "reduzir movimento".
 */
import { useEffect, useRef } from "react";
import { codigoRetirada } from "@/core/regras";
import type { EstadoTotem, TotemStore } from "@/core/totem";
import s from "./Celebracao.module.css";

const CORES = ["#18a4f0", "#f29a1f", "#c48ad0", "#14b8a8", "#5fd0d2", "#8fd13a", "#5b8cff", "#f6dc3a", "#f0505a", "#ffffff", "#ffd23f"];

interface Peca {
  x: number;
  y: number;
  vx: number;
  vy: number;
  giro: number;
  vGiro: number;
  vira: number;
  vVira: number;
  balanco: number;
  fase: number;
  w: number;
  h: number;
  cor: string;
  forma: 0 | 1 | 2; // retângulo, círculo, estrela
}

function estrela5(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function Confetes({ leve }: { leve: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const dpr = Math.min(window.devicePixelRatio || 1, leve ? 1 : 1.5);
    let w = 0;
    let h = 0;
    const medir = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    medir();
    window.addEventListener("resize", medir);

    const pecas: Peca[] = [];
    const escala = Math.max(0.7, Math.min(1.6, Math.min(w, h) / 800));
    const nova = (x: number, y: number, vx: number, vy: number): Peca => {
      const forma = (Math.random() < 0.7 ? 0 : Math.random() < 0.5 ? 1 : 2) as 0 | 1 | 2;
      const t = (8 + Math.random() * 8) * escala;
      return {
        x,
        y,
        vx,
        vy,
        giro: Math.random() * Math.PI * 2,
        vGiro: (Math.random() - 0.5) * 8,
        vira: Math.random() * Math.PI * 2,
        vVira: 4 + Math.random() * 8,
        balanco: 20 + Math.random() * 40,
        fase: Math.random() * Math.PI * 2,
        w: t,
        h: forma === 0 ? t * (0.4 + Math.random() * 0.3) : t,
        cor: CORES[Math.floor(Math.random() * CORES.length)],
        forma,
      };
    };
    // canhões nos dois cantos de baixo
    const canhao = (n: number) => {
      for (const lado of [0, 1]) {
        for (let i = 0; i < n; i++) {
          const ang = (lado === 0 ? -1 : -1) * (Math.PI / 2) + (lado === 0 ? 0.45 : -0.45) + (Math.random() - 0.5) * 0.6;
          const v = (900 + Math.random() * 700) * escala;
          pecas.push(nova(lado === 0 ? w * 0.04 : w * 0.96, h + 10, Math.cos(ang) * v, Math.sin(ang) * v));
        }
      }
    };
    const maxPecas = leve ? 160 : 380;
    let chuva = 0;
    let ultimo = performance.now();
    // começa junto com a entrada da camada (0,9 s depois do resultado)
    const inicio = ultimo + 900;
    let quadro = 0;

    const passo = () => {
      const agora = performance.now();
      const dt = Math.min(0.05, (agora - ultimo) / 1000);
      ultimo = agora;
      const tempo = (agora - inicio) / 1000;
      if (tempo < 0) {
        quadro = requestAnimationFrame(passo);
        return;
      }
      if (tempo - dt <= 0) canhao(leve ? 30 : 70);
      // chuva de cima nos primeiros 5 s; segunda rajada dos canhões em 1,2 s
      if (tempo < 5) {
        chuva += dt * (leve ? 40 : 90);
        while (chuva >= 1 && pecas.length < maxPecas) {
          chuva -= 1;
          pecas.push(nova(Math.random() * w, -20, (Math.random() - 0.5) * 60, 80 + Math.random() * 120));
        }
      }
      if (tempo > 1.2 && tempo - dt <= 1.2) canhao(leve ? 15 : 40);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (let i = pecas.length - 1; i >= 0; i--) {
        const p = pecas[i];
        // ar: freia e deixa cair devagar, balançando
        p.vx *= 1 - dt * 1.6;
        p.vy = p.vy * (1 - dt * 1.6) + 520 * dt * 0.55;
        if (p.vy > 170 * escala) p.vy += (170 * escala - p.vy) * dt * 4;
        p.x += (p.vx + Math.sin(tempo * 3 + p.fase) * p.balanco) * dt;
        p.y += p.vy * dt;
        p.giro += p.vGiro * dt;
        p.vira += p.vVira * dt;
        if (p.y > h + 40) {
          pecas.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.giro);
        ctx.scale(1, Math.cos(p.vira)); // gira no próprio eixo (vira de lado)
        ctx.fillStyle = p.cor;
        if (p.forma === 0) ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        else if (p.forma === 1) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else estrela5(ctx, p.w * 0.55);
        // reflexo: um lado mais claro quando a peça vira
        if (Math.cos(p.vira) > 0.6) {
          ctx.fillStyle = "rgba(255,255,255,0.35)";
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * 0.35);
        }
        ctx.restore();
      }
      if (pecas.length || tempo < 5) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => {
      cancelAnimationFrame(quadro);
      window.removeEventListener("resize", medir);
    };
  }, [leve]);
  return <canvas ref={ref} className={s.confetes} aria-hidden />;
}

export function Celebracao({ store, estado, leve }: { store: TotemStore; estado: EstadoTotem; leve: boolean }) {
  const j = estado.jogadaAtual;
  if (!j) return null;
  const foto = estado.evento?.brindes.find((b) => b.id === j.brindeId)?.foto;
  return (
    <div className={s.camada} role="dialog" aria-label={`Você ganhou ${j.brindeNome}`}>
      <div className={s.fundo} />
      <Confetes leve={leve} />
      <div className={s.conteudo}>
        <p className={s.chamada}>Parabéns!</p>
        <div className={s.palco}>
          <div className={s.raios} aria-hidden />
          <div className={s.halo} aria-hidden />
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element -- foto local (data URL)
            <img className={s.foto} src={foto} alt={j.brindeNome} />
          ) : (
            <div className={s.semFoto} aria-hidden>
              {/* eslint-disable-next-line @next/next/no-img-element -- logo local */}
              <img src="/marca/logo-oncologygroup.webp" alt="" />
            </div>
          )}
          <span className={`${s.brilho} ${s.b1}`} aria-hidden />
          <span className={`${s.brilho} ${s.b2}`} aria-hidden />
          <span className={`${s.brilho} ${s.b3}`} aria-hidden />
        </div>
        <p className={s.kicker}>Você ganhou</p>
        <h2 className={s.premio}>{j.brindeNome}</h2>
        <p className={s.codigo}>
          Código de retirada <strong>{codigoRetirada(j.seq)}</strong> · retire com a equipe
        </p>
        {estado.retomada && <p className={s.aviso}>Resultado recuperado após reinício. Mostre à equipe.</p>}
        <button className={s.botao} onClick={() => store.fecharResultado()}>
          Concluir
        </button>
      </div>
    </div>
  );
}
