/**
 * Som sintetizado com WebAudio (sem arquivos). Falhas de áudio nunca bloqueiam o fluxo.
 *
 * Os sons de formação da roleta (escolhidos no administrador / tela de teste) passam por uma
 * reverberação gerada uma vez (resposta ao impulso de ruído decaindo), que dá "espaço" sem
 * arquivos de áudio.
 */
import type { SomFormacao } from "@/ui/preferencias";

class Som {
  private ctx: AudioContext | null = null;
  private ultimoTique = 0;
  /** entrada do barramento com reverberação (seco + molhado) */
  private salao: GainNode | null = null;
  private grupoViagem: GainNode | null = null;
  ativo = true;

  /** Precisa ser chamado dentro de um gesto do usuário (primeiro toque). */
  desbloquear(): void {
    try {
      if (!this.ctx) {
        const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!C) return;
        this.ctx = new C();
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  private pronto(): AudioContext | null {
    const ctx = this.ctx;
    return this.ativo && ctx && ctx.state === "running" ? ctx : null;
  }

  /** Barramento com reverb (criado na primeira vez): seco 1, molhado ~0,35. */
  private barramento(ctx: AudioContext): AudioNode {
    if (this.salao) return this.salao;
    const entrada = ctx.createGain();
    const mestre = ctx.createGain();
    mestre.gain.value = 0.9;
    // limitador suave: vários sons somados nunca estouram
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.25;
    entrada.connect(mestre);
    try {
      const dur = 2.4;
      const n = Math.floor(ctx.sampleRate * dur);
      const ir = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
      }
      const conv = ctx.createConvolver();
      conv.buffer = ir;
      const molhado = ctx.createGain();
      molhado.gain.value = 0.35;
      entrada.connect(conv).connect(molhado).connect(mestre);
    } catch {
      /* sem reverb */
    }
    mestre.connect(comp).connect(ctx.destination);
    this.salao = entrada;
    return entrada;
  }

  private nota(freq: number, inicio: number, dur: number, volume: number, tipo: OscillatorType = "sine", destino?: AudioNode) {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(freq, inicio);
    g.gain.setValueAtTime(0.0001, inicio);
    g.gain.exponentialRampToValueAtTime(volume, inicio + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
    o.connect(g).connect(destino ?? ctx.destination);
    o.start(inicio);
    o.stop(inicio + dur + 0.02);
  }

  /** Ruído branco filtrado com envelope (whoosh, estrondo, cintilar). */
  private ruido(ctx: AudioContext, t: number, dur: number, tipo: BiquadFilterType, f0: number, f1: number, vol: number, ataque: number, destino: AudioNode, q = 1) {
    const buf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = tipo;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(destino);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** Sino: parciais inarmônicas (como um sino de metal) com decaimentos diferentes. */
  private sino(freq: number, t: number, vol: number, destino: AudioNode) {
    const parciais: [number, number, number][] = [
      [0.5, 0.35, 2.6], // zumbido grave
      [1, 1, 2.2], // fundamental
      [1.19, 0.45, 1.6], // terça menor (o "tom de sino")
      [1.5, 0.35, 1.3],
      [2, 0.5, 1.1],
      [2.74, 0.28, 0.7],
      [3.76, 0.18, 0.45],
    ];
    for (const [r, a, dur] of parciais) this.nota(freq * r, t, dur, vol * a, "sine", destino);
  }

  /** Nota "de metal" (fanfarra): dente de serra com filtro que abre no ataque e fecha. */
  private metal(freq: number, t: number, dur: number, vol: number, destino: AudioNode) {
    const ctx = this.ctx;
    if (!ctx) return;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 2;
    f.frequency.setValueAtTime(freq * 1.5, t);
    f.frequency.exponentialRampToValueAtTime(freq * 7, t + 0.06);
    f.frequency.exponentialRampToValueAtTime(freq * 3, t + Math.min(dur, 0.5));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.04);
    g.gain.setValueAtTime(vol * 0.8, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g).connect(destino);
    for (const det of [-6, 5]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(freq, t);
      o.detune.value = det;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  /** Tique do ponteiro passando por um pino (limitado a ~25 por segundo). */
  tique(): void {
    if (!this.ativo || !this.ctx || this.ctx.state !== "running") return;
    const agora = this.ctx.currentTime;
    if (agora - this.ultimoTique < 0.04) return;
    this.ultimoTique = agora;
    try {
      this.nota(1800, agora, 0.035, 0.12, "triangle");
      this.nota(900, agora, 0.05, 0.06, "sine");
    } catch {
      /* ignora */
    }
  }

  /**
   * A roleta se formou. `variante` escolhe o efeito (todos ~1,5–2,5 s, volume moderado):
   * - acorde: whoosh subindo + acorde brilhante (Ré maior com 9ª) + cintilar descendo
   * - sinos: três sinos em arpejo (Ré, Lá, Ré) com brilho agudo
   * - cristal: glissando mágico subindo, ecos e cintilações aleatórias
   * - cosmico: estrondo grave que cai + "swell" de sintetizador abrindo
   * - fanfarra: chamada curta de metais (Sol-Dó-Mi-Sol) e acorde final
   * `forcar` toca mesmo com o som do evento desligado (botão de teste).
   */
  formacao(variante: SomFormacao = "acorde", forcar = false): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running" || (!this.ativo && !forcar)) return;
    try {
      const destino = this.barramento(ctx);
      const t = ctx.currentTime + 0.02;
      if (variante === "sinos") this.somSinos(ctx, t, destino);
      else if (variante === "cristal") this.somCristal(ctx, t, destino);
      else if (variante === "cosmico") this.somCosmico(ctx, t, destino);
      else if (variante === "fanfarra") this.somFanfarra(ctx, t, destino);
      else this.somAcorde(ctx, t, destino);
    } catch {
      /* ignora */
    }
  }

  private somAcorde(ctx: AudioContext, t: number, d: AudioNode) {
    const dur = 0.7;
    this.ruido(ctx, t, dur + 0.15, "bandpass", 300, 5000, 0.16, dur * 0.8, d, 1.2);
    const impacto = t + dur * 0.85;
    for (const f of [293.66, 369.99, 440, 587.33, 659.25]) {
      this.nota(f, impacto, 1.8, 0.045, "sine", d);
      this.nota(f * 1.004, impacto, 1.6, 0.028, "triangle", d);
    }
    [2349.3, 1975.5, 1760, 1480, 1318.5, 1174.7].forEach((f, i) => this.nota(f, impacto + 0.05 + i * 0.06, 0.5, 0.03, "sine", d));
  }

  private somSinos(ctx: AudioContext, t: number, d: AudioNode) {
    this.ruido(ctx, t, 0.35, "highpass", 3000, 9000, 0.05, 0.25, d);
    [587.33, 880, 1174.7].forEach((f, i) => this.sino(f, t + 0.3 + i * 0.16, 0.05, d));
    // brilho agudo final
    [2349.3, 2793.8, 3520].forEach((f, i) => this.nota(f, t + 0.85 + i * 0.05, 0.9, 0.014, "sine", d));
  }

  private somCristal(ctx: AudioContext, t: number, d: AudioNode) {
    // glissando: pentatônica de Lá subindo rápido, duas oitavas
    const escala = [880, 987.77, 1108.7, 1318.5, 1480, 1760, 1975.5, 2217.5, 2637, 2960];
    escala.forEach((f, i) => {
      this.nota(f, t + i * 0.045, 0.7, 0.03, "sine", d);
      this.nota(f * 2, t + i * 0.045, 0.25, 0.008, "triangle", d);
    });
    const topo = t + escala.length * 0.045;
    // acorde "de vidro" que fica soando
    for (const f of [1760, 2217.5, 2637, 3520]) this.nota(f, topo, 1.6, 0.018, "sine", d);
    // cintilações aleatórias depois
    for (let i = 0; i < 9; i++) this.nota(3000 + Math.random() * 3500, topo + 0.08 + Math.random() * 0.9, 0.18, 0.012, "sine", d);
  }

  private somCosmico(ctx: AudioContext, t: number, d: AudioNode) {
    // estrondo: seno grave caindo + ruído grave
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.9);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    o.connect(g).connect(d);
    o.start(t);
    o.stop(t + 1.25);
    this.ruido(ctx, t, 0.9, "lowpass", 1800, 120, 0.25, 0.01, d);
    // "swell": dente de serra desafinado com filtro abrindo (Ré menor → Ré maior, de leve)
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 4;
    f.frequency.setValueAtTime(200, t + 0.1);
    f.frequency.exponentialRampToValueAtTime(3200, t + 1.1);
    f.frequency.exponentialRampToValueAtTime(900, t + 2.4);
    const gp = ctx.createGain();
    gp.gain.setValueAtTime(0.0001, t + 0.1);
    gp.gain.exponentialRampToValueAtTime(0.05, t + 0.9);
    gp.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
    f.connect(gp).connect(d);
    for (const fr of [146.83, 220, 293.66, 369.99]) {
      for (const det of [-9, 8]) {
        const s = ctx.createOscillator();
        s.type = "sawtooth";
        s.frequency.value = fr;
        s.detune.value = det;
        s.connect(f);
        s.start(t + 0.1);
        s.stop(t + 2.55);
      }
    }
    this.nota(1174.7, t + 0.9, 1.3, 0.02, "sine", d);
    this.nota(1760, t + 1.0, 1.1, 0.014, "sine", d);
  }

  private somFanfarra(ctx: AudioContext, t: number, d: AudioNode) {
    // Sol3 · Dó4 · Mi4 · Sol4 (curtas) e acorde de Dó maior segurado
    const chamada: [number, number, number][] = [
      [392, 0, 0.14],
      [523.25, 0.15, 0.14],
      [659.25, 0.3, 0.14],
      [783.99, 0.45, 0.32],
    ];
    for (const [f, dt, dur] of chamada) this.metal(f, t + dt, dur, 0.06, d);
    const fim = t + 0.8;
    for (const f of [261.63, 392, 523.25, 659.25, 783.99]) this.metal(f, fim, 1.3, 0.035, d);
    this.ruido(ctx, fim, 0.5, "highpass", 5000, 9000, 0.035, 0.01, d); // prato
    [2093, 2637, 3136].forEach((f, i) => this.nota(f, fim + 0.1 + i * 0.07, 0.6, 0.012, "sine", d));
  }

  /** Brilho da revelação: arpejo ascendente. */
  brilho(): void {
    const ctx = this.pronto();
    if (!ctx) return;
    const t = ctx.currentTime;
    try {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.nota(f, t + i * 0.09, 0.9, 0.09));
      this.nota(2093, t + 0.45, 1.4, 0.04);
    } catch {
      /* ignora */
    }
  }

  /** Tecla do teclado na tela: "gota de vidro" curta numa nota da pentatônica (varia a cada toque). */
  toque(): void {
    const ctx = this.pronto();
    if (!ctx) return;
    try {
      const notas = [1174.7, 1318.5, 1480, 1760, 1975.5];
      const f = notas[Math.floor(Math.random() * notas.length)];
      const t = ctx.currentTime;
      this.nota(f, t, 0.12, 0.045, "sine");
      this.nota(f * 2, t, 0.05, 0.012, "triangle");
    } catch {
      /* ignora */
    }
  }

  /** Contexto de áudio (para a música de fundo usar o mesmo). */
  contexto(): AudioContext | null {
    return this.ctx;
  }

  /**
   * Viagem das cadentes (entrada 3D), `dur` s até a roleta se formar: ar subindo (ruído com filtro
   * abrindo), um tom que sobe devagar e cintilações cada vez mais frequentes. Acaba no instante da
   * formação, onde entra o som da formação.
   */
  viagem(dur: number): void {
    const ctx = this.pronto();
    if (!ctx) return;
    try {
      this.pararViagem();
      // grupo próprio: se a roleta se formar antes (toque para pular), o som da viagem corta
      const d = ctx.createGain();
      d.connect(this.barramento(ctx));
      this.grupoViagem = d;
      const t = ctx.currentTime + 0.02;
      const fim = Math.max(1, dur);
      this.ruido(ctx, t, fim, "bandpass", 350, 4200, 0.09, fim * 0.85, d, 1.4);
      // tom subindo (quinta de Ré), suave
      for (const [f0, f1, v] of [
        [146.83, 587.33, 0.03],
        [220, 880, 0.018],
      ] as const) {
        const o = ctx.createOscillator();
        o.type = "triangle";
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f1, t + fim);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(v, t + fim * 0.7);
        g.gain.exponentialRampToValueAtTime(0.0001, t + fim + 0.1);
        o.connect(g).connect(d);
        o.start(t);
        o.stop(t + fim + 0.15);
      }
      // cintilações: mais densas perto do fim
      const notas = [1760, 1975.5, 2217.5, 2637, 2960, 3520];
      for (let i = 0; i < 16; i++) {
        const u = Math.sqrt((i + Math.random()) / 16);
        this.nota(notas[Math.floor(Math.random() * notas.length)], t + u * fim * 0.95, 0.35, 0.012 + 0.012 * u, "sine", d);
      }
    } catch {
      /* ignora */
    }
  }

  /** Corta o som da viagem (a roleta se formou ou a chegada foi interrompida). */
  pararViagem(): void {
    const g = this.grupoViagem;
    const ctx = this.ctx;
    this.grupoViagem = null;
    if (!g || !ctx) return;
    const t = ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(0, t + 0.12);
    setTimeout(() => g.disconnect(), 400);
  }

  /** Constelação acendeu na viagem: sininho agudo e curto. */
  constelacao(): void {
    const ctx = this.pronto();
    if (!ctx) return;
    try {
      const notas = [1174.7, 1318.5, 1480, 1760];
      this.sino(notas[Math.floor(Math.random() * notas.length)], ctx.currentTime + 0.01, 0.022, this.barramento(ctx));
    } catch {
      /* ignora */
    }
  }

  /** Soltou a roleta: "whoosh" descendo + batida grave curta. */
  lancar(): void {
    const ctx = this.pronto();
    if (!ctx) return;
    try {
      const d = this.barramento(ctx);
      const t = ctx.currentTime + 0.01;
      this.ruido(ctx, t, 0.55, "bandpass", 2600, 380, 0.14, 0.04, d, 1.1);
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(110, t);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.2);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(g).connect(d);
      o.start(t);
      o.stop(t + 0.32);
    } catch {
      /* ignora */
    }
  }

  /**
   * A roleta parou no brinde: estrondo grave, arpejo subindo (Ré maior, duas oitavas), prato
   * abrindo e uma chuva de brilhos descendo. ~2,5 s.
   */
  vitoria(): void {
    const ctx = this.pronto();
    if (!ctx) return;
    try {
      const d = this.barramento(ctx);
      const t = ctx.currentTime + 0.02;
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(90, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.28, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g).connect(d);
      o.start(t);
      o.stop(t + 0.75);
      [587.33, 739.99, 880, 1174.7, 1480, 1760, 2349.3].forEach((f, i) => {
        this.nota(f, t + i * 0.065, 1.1, 0.05, "triangle", d);
        this.nota(f * 1.003, t + i * 0.065, 0.9, 0.02, "sine", d);
      });
      this.ruido(ctx, t + 0.1, 1.6, "highpass", 6000, 9000, 0.05, 0.5, d);
      for (let i = 0; i < 12; i++) {
        const f = [3520, 2960, 2637, 2349.3, 1975.5, 1760][Math.floor(Math.random() * 6)];
        this.nota(f, t + 0.5 + i * 0.1 + Math.random() * 0.05, 0.4, 0.014, "sine", d);
      }
    } catch {
      /* ignora */
    }
  }

  /**
   * Música da comemoração (~7 s): fanfarra alegre em Ré maior a 132 BPM — melodia de metais,
   * acordes, baixo, bumbo/palma/chimbal e brilhos de sino no fim. Toca por cima da música de
   * fundo (que abaixa enquanto isso).
   */
  festa(): void {
    const ctx = this.pronto();
    if (!ctx) return;
    try {
      const d = this.barramento(ctx);
      const t0 = ctx.currentTime + 0.05;
      const B = 60 / 132; // um tempo
      const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
      // melodia: [nota MIDI, início (tempos), duração (tempos)]
      const melodia: [number, number, number][] = [
        [74, 0, 0.5], [78, 0.5, 0.5], [81, 1, 0.5], [86, 1.5, 1.5],
        [85, 3, 0.5], [83, 3.5, 0.5], [81, 4, 1], [83, 5, 0.5], [85, 5.5, 0.5], [86, 6, 2],
        [88, 8, 0.5], [86, 8.5, 0.5], [85, 9, 0.5], [83, 9.5, 0.5], [81, 10, 1], [78, 11, 1],
        [81, 12, 0.5], [85, 12.5, 0.5], [86, 13, 3],
      ];
      for (const [m, ini, dur] of melodia) {
        this.metal(hz(m), t0 + ini * B, dur * B * 0.95, 0.05, d);
        this.nota(hz(m + 12), t0 + ini * B, Math.min(0.5, dur * B), 0.012, "triangle", d);
      }
      // acordes (a cada 2 tempos) e baixo (a cada tempo)
      const acordes: [number, number[]][] = [
        [0, [62, 66, 69]], [2, [62, 66, 69]], [4, [62, 67, 71]], [6, [61, 64, 69]],
        [8, [62, 66, 71]], [10, [62, 67, 71]], [12, [61, 64, 69]], [13, [62, 66, 69]], [14, [62, 66, 69]],
      ];
      const baixo = [50, 50, 50, 50, 43, 43, 45, 45, 47, 47, 43, 43, 45, 50, 50, 50];
      acordes.forEach(([ini, notas], k) => {
        const fim = k + 1 < acordes.length ? acordes[k + 1][0] : 16;
        for (const m of notas) this.nota(hz(m), t0 + ini * B, (fim - ini) * B, 0.022, "triangle", d);
      });
      baixo.forEach((m, k) => this.nota(hz(m - 12), t0 + k * B, B * 0.8, 0.09, "sine", d));
      // bateria
      for (let k = 0; k < 16; k++) {
        const t = t0 + k * B;
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.setValueAtTime(130, t);
        o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.22, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        o.connect(g).connect(d);
        o.start(t);
        o.stop(t + 0.3);
        if (k % 2 === 1) this.ruido(ctx, t, 0.16, "bandpass", 1700, 1500, 0.07, 0.003, d, 1.2);
        this.ruido(ctx, t + B / 2, 0.05, "highpass", 7500, 8000, 0.03, 0.002, d);
      }
      // prato no começo e chuva de sinos no fim
      this.ruido(ctx, t0, 1.4, "highpass", 5000, 8000, 0.06, 0.005, d);
      [98, 95, 93, 90, 88, 86].forEach((m, i) => this.sino(hz(m), t0 + 13 * B + i * 0.09, 0.012, d));
    } catch {
      /* ignora */
    }
  }

  /** Cadente de fundo cruzando o céu: assobio agudo descendo, bem baixinho. */
  meteoro(): void {
    const ctx = this.pronto();
    if (!ctx) return;
    try {
      const d = this.barramento(ctx);
      const t = ctx.currentTime + 0.01;
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(2600 + Math.random() * 600, t);
      o.frequency.exponentialRampToValueAtTime(1100, t + 0.9);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.008, t + 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
      o.connect(g).connect(d);
      o.start(t);
      o.stop(t + 1);
      this.ruido(ctx, t, 0.8, "highpass", 5000, 3000, 0.012, 0.15, d);
    } catch {
      /* ignora */
    }
  }
}

export const som = new Som();
