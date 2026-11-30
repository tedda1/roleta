/**
 * Música de fundo "Constelação", sintetizada na hora com WebAudio (sem arquivos, sem direitos
 * autorais, funciona offline). Ré maior, 100 BPM, laço de 16 compassos:
 *   A (8): D · Bm · G · A  (duas vezes)      B (8): G · A · F#m · Bm · G · A · D · D
 * Camadas: pad quente (dentes de serra desafinados com filtro), arpejo cintilante com eco,
 * baixo macio, batida leve de festa (bumbo, chimbal, palma suave) e brilhos aleatórios agudos.
 * Começa só com pad e arpejo; a batida entra no 5º compasso; a cada 16 compassos há uma pausa
 * de 2 compassos sem bumbo.
 *
 * Agendamento com "lookahead": um timer a cada 50 ms marca as notas dos próximos 250 ms no
 * relógio do áudio (preciso mesmo se o JavaScript atrasar). Custo baixo: poucos nós por 1/16.
 */

const BPM = 100;
const SEMI = 60 / BPM / 4; // duração de uma semicolcheia (s)
const ANTECEDENCIA = 0.25;

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

/** Acordes: [baixo, ...notas do pad (médio), ...notas do arpejo] */
const ACORDES: Record<string, { baixo: number; pad: number[]; arpejo: number[] }> = {
  D: { baixo: 38, pad: [62, 66, 69, 76], arpejo: [74, 76, 78, 81, 86, 88] },
  Bm: { baixo: 35, pad: [59, 62, 66, 73], arpejo: [71, 74, 78, 81, 83, 85] },
  G: { baixo: 31, pad: [59, 62, 66, 67], arpejo: [71, 74, 78, 79, 83, 86] },
  A: { baixo: 33, pad: [61, 64, 69, 71], arpejo: [73, 76, 81, 83, 85, 88] },
  Fsm: { baixo: 30, pad: [61, 66, 69, 73], arpejo: [73, 78, 81, 85, 90, 93] },
};
const PROGRESSAO = ["D", "Bm", "G", "A", "D", "Bm", "G", "A", "G", "A", "Fsm", "Bm", "G", "A", "D", "D"];
/** índices no arpejo para as 16 semicolcheias do compasso (sobe e desce, com saltos) */
const PADRAO_ARPEJO = [
  [0, 2, 4, 2, 1, 3, 5, 3, 0, 2, 4, 2, 1, 3, 4, 5],
  [5, 4, 2, 3, 1, 2, 0, 2, 4, 5, 3, 4, 2, 3, 1, 0],
];
/** pentatônica de Ré bem aguda para os brilhos */
const BRILHOS = [86, 88, 90, 93, 95, 98, 100, 102];

export type VolumeMusica = "desligada" | "baixa" | "media" | "alta";
export const VOLUMES_MUSICA: readonly VolumeMusica[] = ["desligada", "baixa", "media", "alta"];
export const NOMES_VOLUME_MUSICA: Record<VolumeMusica, string> = {
  desligada: "Desligada",
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
};
const GANHO: Record<VolumeMusica, number> = { desligada: 0, baixa: 0.35, media: 0.6, alta: 0.9 };

export class Musica {
  private ctx: AudioContext | null = null;
  private mestre: GainNode | null = null;
  private clima: GainNode | null = null;
  private eco: GainNode | null = null;
  private ruido: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private passo = 0; // semicolcheia global desde o início
  private proxima = 0; // tempo (relógio do áudio) da próxima semicolcheia
  private volume: VolumeMusica = "media";
  private tocando = false;

  /** Liga a música no contexto de áudio dado (precisa estar "running"). Idempotente. */
  ligar(ctx: AudioContext, volume: VolumeMusica): void {
    this.volume = volume;
    if (volume === "desligada") {
      this.desligar();
      return;
    }
    if (this.ctx !== ctx) this.montar(ctx);
    const m = this.mestre;
    if (!m) return;
    const agora = ctx.currentTime;
    m.gain.cancelScheduledValues(agora);
    m.gain.setValueAtTime(m.gain.value, agora);
    m.gain.linearRampToValueAtTime(GANHO[volume], agora + 1.5);
    if (this.tocando) return;
    this.tocando = true;
    this.passo = 0;
    this.proxima = agora + 0.1;
    this.timer = setInterval(() => this.agendar(), 50);
  }

  /** Para com fade de ~1 s. */
  desligar(): void {
    if (!this.tocando) return;
    this.tocando = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const ctx = this.ctx;
    const m = this.mestre;
    if (ctx && m) {
      const agora = ctx.currentTime;
      m.gain.cancelScheduledValues(agora);
      m.gain.setValueAtTime(m.gain.value, agora);
      m.gain.linearRampToValueAtTime(0, agora + 1);
    }
  }

  /**
   * Mixagem pelo momento do totem: `nivel` 0..1 multiplica a música (ex.: 0,55 durante o giro,
   * para os tiques aparecerem). `abaixar` faz um "duck" rápido e volta sozinho (efeitos fortes).
   */
  definirClima(nivel: number): void {
    const ctx = this.ctx;
    const c = this.clima;
    if (!ctx || !c) return;
    const agora = ctx.currentTime;
    c.gain.cancelScheduledValues(agora);
    c.gain.setValueAtTime(c.gain.value, agora);
    c.gain.linearRampToValueAtTime(nivel, agora + 0.6);
  }

  abaixar(nivel = 0.35, segundos = 2): void {
    const ctx = this.ctx;
    const c = this.clima;
    if (!ctx || !c) return;
    const agora = ctx.currentTime;
    const atual = c.gain.value;
    c.gain.cancelScheduledValues(agora);
    c.gain.setValueAtTime(atual, agora);
    c.gain.linearRampToValueAtTime(atual * nivel, agora + 0.12);
    c.gain.setValueAtTime(atual * nivel, agora + segundos);
    c.gain.linearRampToValueAtTime(atual, agora + segundos + 1.2);
  }

  private montar(ctx: AudioContext) {
    this.ctx = ctx;
    const mestre = ctx.createGain();
    mestre.gain.value = 0;
    const clima = ctx.createGain();
    clima.gain.value = 1;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    // eco (colcheia pontuada) com filtro no retorno: o "espaço" do arpejo e dos brilhos
    const eco = ctx.createGain();
    const atraso = ctx.createDelay(2);
    atraso.delayTime.value = SEMI * 3;
    const retorno = ctx.createGain();
    retorno.gain.value = 0.38;
    const filtroEco = ctx.createBiquadFilter();
    filtroEco.type = "lowpass";
    filtroEco.frequency.value = 3200;
    eco.connect(atraso);
    atraso.connect(filtroEco).connect(retorno).connect(atraso);
    const molhado = ctx.createGain();
    molhado.gain.value = 0.5;
    filtroEco.connect(molhado).connect(mestre);
    mestre.connect(clima).connect(comp).connect(ctx.destination);
    this.mestre = mestre;
    this.clima = clima;
    this.eco = eco;
    const n = ctx.sampleRate;
    this.ruido = ctx.createBuffer(1, n, n);
    const d = this.ruido.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }

  private agendar() {
    const ctx = this.ctx;
    if (!ctx || !this.tocando) return;
    // aba em segundo plano atrasa o timer: não tenta "recuperar" notas perdidas
    if (this.proxima < ctx.currentTime) this.proxima = ctx.currentTime + 0.05;
    while (this.proxima < ctx.currentTime + ANTECEDENCIA) {
      this.tocarPasso(this.passo, this.proxima);
      this.passo++;
      this.proxima += SEMI;
    }
  }

  private tocarPasso(passo: number, t: number) {
    const semi = passo % 16;
    const compasso = Math.floor(passo / 16);
    const noLaco = compasso % 16;
    const acorde = ACORDES[PROGRESSAO[noLaco]];
    // pausa: compasso 15 inteiro e 3/4 do 16 (a batida volta no último tempo, com a virada)
    const pausa = noLaco === 14 || (noLaco === 15 && semi < 12);
    const comBatida = compasso >= 4 && !pausa;

    if (semi === 0) this.pad(acorde.pad, t, SEMI * 16);
    // arpejo: semicolcheias; nas pausas, só colcheias (respira)
    if (!pausa || semi % 2 === 0) {
      const padrao = PADRAO_ARPEJO[Math.floor(compasso / 2) % 2];
      const nota = acorde.arpejo[padrao[semi]];
      const acento = semi % 4 === 0 ? 1 : 0.7;
      this.pluck(midi(nota), t, 0.032 * acento);
    }
    // baixo: tempo 1, "e" do 2 e tempo 3 (levada leve)
    if (compasso >= 2 && (semi === 0 || semi === 6 || semi === 8 || (semi === 14 && compasso % 2 === 1))) {
      this.baixo(midi(acorde.baixo + (semi === 14 ? 12 : 0)), t, semi === 0 ? SEMI * 5 : SEMI * 2);
    }
    if (comBatida) {
      if (semi % 4 === 0) this.bumbo(t);
      if (semi % 4 === 2) this.chimbal(t, 0.045);
      if (semi % 2 === 1) this.chimbal(t, 0.014);
      if (semi === 4 || semi === 12) this.palma(t);
    }
    // brilhos aleatórios (estrelas)
    if (semi % 2 === 0 && Math.random() < 0.12) {
      this.sino(midi(BRILHOS[Math.floor(Math.random() * BRILHOS.length)]), t, 0.012);
    }
    // virada no fim do laço: um "whoosh" subindo
    if (noLaco === 15 && semi === 8) this.subida(t, SEMI * 8);
  }

  // ---------- instrumentos ----------
  private saida(): AudioNode | null {
    return this.mestre;
  }

  private pad(notas: number[], t: number, dur: number) {
    const ctx = this.ctx;
    const destino = this.saida();
    if (!ctx || !destino) return;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(500, t);
    f.frequency.linearRampToValueAtTime(1500, t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(700, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(1, t + 0.7);
    g.gain.setValueAtTime(1, t + dur - 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.9);
    f.connect(g).connect(destino);
    for (const n of notas) {
      for (const det of [-8, 7]) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = midi(n);
        o.detune.value = det;
        const v = ctx.createGain();
        v.gain.value = 0.012;
        o.connect(v).connect(f);
        o.start(t);
        o.stop(t + dur + 1);
      }
    }
  }

  private pluck(freq: number, t: number, vol: number) {
    const ctx = this.ctx;
    const destino = this.saida();
    if (!ctx || !destino) return;
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = "sine";
    o2.frequency.value = freq * 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(destino);
    if (this.eco) g.connect(this.eco);
    o.start(t);
    o2.start(t);
    o.stop(t + 0.45);
    o2.stop(t + 0.45);
  }

  private baixo(freq: number, t: number, dur: number) {
    const ctx = this.ctx;
    const destino = this.saida();
    if (!ctx || !destino) return;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = "triangle";
    o2.frequency.value = freq;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.06, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f);
    o2.connect(f);
    f.connect(g).connect(destino);
    o.start(t);
    o2.start(t);
    o.stop(t + dur + 0.05);
    o2.stop(t + dur + 0.05);
  }

  private bumbo(t: number) {
    const ctx = this.ctx;
    const destino = this.saida();
    if (!ctx || !destino) return;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g).connect(destino);
    o.start(t);
    o.stop(t + 0.35);
  }

  private ruidoCurto(t: number, dur: number, tipo: BiquadFilterType, freq: number, vol: number, q = 0.8) {
    const ctx = this.ctx;
    const destino = this.saida();
    if (!ctx || !destino || !this.ruido) return;
    const src = ctx.createBufferSource();
    src.buffer = this.ruido;
    const f = ctx.createBiquadFilter();
    f.type = tipo;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(destino);
    src.start(t, Math.random() * 0.8);
    src.stop(t + dur + 0.02);
  }

  private chimbal(t: number, vol: number) {
    this.ruidoCurto(t, 0.05, "highpass", 7500, vol);
  }

  private palma(t: number) {
    this.ruidoCurto(t, 0.16, "bandpass", 1600, 0.06, 1.2);
    this.ruidoCurto(t + 0.012, 0.12, "bandpass", 1600, 0.04, 1.2);
  }

  private sino(freq: number, t: number, vol: number) {
    const ctx = this.ctx;
    if (!ctx || !this.eco || !this.mestre) return;
    for (const [r, a, d] of [
      [1, 1, 1.4],
      [2.76, 0.3, 0.6],
      [5.4, 0.12, 0.3],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = freq * r;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * a, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(this.mestre);
      g.connect(this.eco);
      o.start(t);
      o.stop(t + d + 0.02);
    }
  }

  private subida(t: number, dur: number) {
    const ctx = this.ctx;
    const destino = this.saida();
    if (!ctx || !destino || !this.ruido) return;
    const src = ctx.createBufferSource();
    src.buffer = this.ruido;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 2;
    f.frequency.setValueAtTime(400, t);
    f.frequency.exponentialRampToValueAtTime(6000, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + dur * 0.95);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    src.connect(f).connect(g).connect(destino);
    src.start(t);
    src.stop(t + dur + 0.1);
  }
}

export const musica = new Musica();
