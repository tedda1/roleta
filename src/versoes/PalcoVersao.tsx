"use client";
/**
 * Palco das versões alternativas (canvas 2D). Lê o mesmo ângulo da roleta a cada quadro e
 * entrega ao desenho da versão o item sob o "ponteiro", o progresso do giro e do resultado e a
 * chegada depois do CPF. Emite os tiques (som) quando o item da vez muda, como a roleta.
 */
import { useEffect, useRef } from "react";
import { familiaCanvasTitulo } from "@/arte/paleta";
import { TAU, anguloAtual, fatiaSobPonteiro, type Fatia } from "@/core/geometria";
import type { Fase, TotemStore } from "@/core/totem";
import { type Palco, type Quadro, type Versao, posicaoAssentada, posicaoNoTheta } from "./base";
import { criarChuva } from "./chuva";
import { criarConstelacao } from "./constelacao";
import { criarOrbitas } from "./orbitas";
import { criarSlots } from "./slots";

interface Props {
  store: TotemStore;
  fatias: Fatia[];
  fase: Fase;
  versao: Exclude<Versao, "roleta">;
  leve: boolean;
}

const FABRICAS: Record<Exclude<Versao, "roleta">, () => Palco> = {
  constelacao: criarConstelacao,
  orbitas: criarOrbitas,
  chuva: criarChuva,
  slots: criarSlots,
};

const DUR_CHEGADA = 1.6; // s

export default function PalcoVersao({ store, fatias, fase, versao, leve }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fatiasRef = useRef(fatias);
  const faseRef = useRef(fase);
  const chegadaRef = useRef<number | null>(null); // instante (s) em que a chegada começou
  const resultadoRef = useRef<number | null>(null);

  useEffect(() => {
    fatiasRef.current = fatias;
  }, [fatias]);

  // chegada só na transição real CPF -> pronto; resultado só depois de um giro
  useEffect(() => {
    const antes = faseRef.current;
    faseRef.current = fase;
    const agora = performance.now() / 1000;
    const semPalco = (f: Fase) => f !== "pronto" && f !== "girando" && f !== "resultado";
    if (fase === "pronto" && antes !== "carregando" && semPalco(antes)) chegadaRef.current = agora;
    if (fase === "resultado" && antes === "girando") resultadoRef.current = agora;
    if (fase !== "resultado") resultadoRef.current = null;
  }, [fase]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const palco = FABRICAS[versao]();
    const logo = new Image();
    logo.src = "/marca/logo-oncologygroup.webp";
    let fonte = familiaCanvasTitulo();
    document.fonts?.ready.then(() => (fonte = familiaCanvasTitulo()));

    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, leve ? 1 : 2);
    const medir = () => {
      const r = canvas.getBoundingClientRect();
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(canvas);

    const t0 = performance.now();
    let ultimo = t0;
    let indiceAnterior = -2;
    let fatiasVistas = fatiasRef.current;
    let posAnterior = 0;
    let velocidade = 0;
    let quadro = 0;

    const passo = () => {
      const agora = performance.now();
      const dt = Math.min(0.1, (agora - ultimo) / 1000);
      ultimo = agora;
      const fs = fatiasRef.current;
      const rot = store.rotacao;
      const theta = anguloAtual(rot, agora);
      const indice = fatiaSobPonteiro(fs, theta);
      if (fatiasVistas !== fs) {
        fatiasVistas = fs;
        indiceAnterior = -2;
      }
      if (indice !== indiceAnterior) {
        if (indiceAnterior !== -2 && rot.tipo !== "ocioso") store.emitirTique();
        indiceAnterior = indice;
      }
      const posicao = posicaoNoTheta(fs, theta);
      // velocidade em itens/s (desembrulhando a volta)
      let dp = posicao - posAnterior;
      const n = fs.length;
      if (n) {
        if (dp > n / 2) dp -= n;
        if (dp < -n / 2) dp += n;
      }
      posAnterior = posicao;
      velocidade += ((dt > 0 ? dp / dt : 0) - velocidade) * Math.min(1, dt * 10);

      const giro = rot.tipo === "giro" ? Math.min(1, (agora - rot.t0) / 1000 / rot.plano.T) : -1;
      const tS = agora / 1000;
      const chegada = chegadaRef.current === null ? 1 : Math.min(1, (tS - chegadaRef.current) / DUR_CHEGADA);
      if (chegada >= 1) chegadaRef.current = null;
      const fase = faseRef.current;
      const estado = store.getEstado();
      const vencedor = (fase === "girando" || fase === "resultado") && estado.jogadaAtual ? estado.jogadaAtual.indice : -1;
      const resultado = resultadoRef.current === null ? -1 : tS - resultadoRef.current;

      const posicaoAcelerada = (fator: number) => {
        if (rot.tipo !== "giro") return posicao;
        const tGiro = Math.min(rot.plano.T * 1000, (agora - rot.t0) * fator);
        return posicaoNoTheta(fs, anguloAtual(rot, rot.t0 + tGiro));
      };

      const base = { posicao, giro, resultado, fase };
      const assentada = posicaoAssentada(base);
      // θ "assentado": o mesmo item, com o ponteiro no meio dele perto do fim
      let thetaVisual = theta;
      const k = Math.floor(assentada);
      const f = fs[((k % n) + n) % n];
      if (f) {
        const phi = f.inicio + f.largura * (assentada - k);
        const alvo = -phi;
        thetaVisual = alvo + TAU * Math.round((theta - alvo) / TAU);
      }

      const q: Quadro = {
        w,
        h,
        lado: Math.min(w, h),
        t: (agora - t0) / 1000,
        dt,
        fatias: fs,
        n,
        indice,
        posicao,
        velocidade,
        fase,
        giro,
        resultado,
        vencedor,
        chegada,
        posicaoAcelerada,
        thetaVisual,
        logo,
        fonte,
        leve,
      };
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // fora das fases com brinde na tela, o palco fica vazio (o CPF ocupa a tela)
      if (fase === "pronto" || fase === "girando" || fase === "resultado") palco.desenhar(ctx, q);
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => {
      cancelAnimationFrame(quadro);
      ro.disconnect();
    };
  }, [store, versao, leve]);

  return <canvas ref={canvasRef} style={{ position: "absolute", inset: "-6%", width: "112%", height: "112%", display: "block" }} aria-hidden />;
}
