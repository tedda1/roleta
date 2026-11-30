"use client";
import dynamic from "next/dynamic";
import { Component, ReactNode, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { som } from "@/audio/som";
import { VOLUMES_MUSICA, musica } from "@/audio/musica";
import { CONFIG_DEMO, OPCOES_DEMO } from "@/core/demo";
import { TotemStore } from "@/core/totem";
import Palco2D from "@/palco2d/Palco2D";
import PalcoVersao from "@/versoes/PalcoVersao";
import { Admin } from "./Admin";
import { CeuFundo } from "./CeuFundo";
import { ligarGesto } from "./gesto";
import { useKiosk } from "./kiosk";
import { CpfSaindo, Painel } from "./Painel";
import { PainelTeste } from "./PainelTeste";
import { Celebracao } from "./Celebracao";
import { IndicadorHorario } from "./IndicadorHorario";
import { TEMAS, lerTema, type TemaRoleta } from "@/arte/temas";
import { CHAMADAS, VERSOES, lerVersao, type Versao } from "@/versoes/base";
import { ouvirSom } from "./ouvirSom";
import { ENTRADAS, Entrada, ModoPalco, Preferencias, SONS_FORMACAO, SomFormacao, lerEntrada, lerMusica, lerPreferencias, lerSom, proximo, salvarPreferencias } from "./preferencias";
import type { VolumeMusica } from "@/audio/musica";
import { Qualidade, proximaQualidade } from "@/palco3d/qualidade";

const QUALIDADES_URL: Qualidade[] = ["auto", "leve", "normal", "alta"];
import s from "./Totem.module.css";

// O 3D (three.js) só é baixado quando a versão 3D é escolhida.
const Palco3D = dynamic(() => import("@/palco3d/Palco3D"), { ssr: false, loading: () => null });

/** Se o 3D quebrar, cai para o 2D sem perder o estado (que vive no TotemStore). */
class GuardaPalco extends Component<{ aoFalhar: (m: string) => void; children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false };
  static getDerivedStateFromError() {
    return { falhou: true };
  }
  componentDidCatch(e: unknown) {
    this.props.aoFalhar(e instanceof Error ? e.message : "erro no 3D");
  }
  render() {
    return this.state.falhou ? null : this.props.children;
  }
}

interface PropsTotem {
  modoInicial?: ModoPalco;
  /** Tela de teste: banco separado, dados de exemplo e barra de controles. */
  demo?: boolean;
}

export default function Totem({ modoInicial, demo = false }: PropsTotem) {
  const [store] = useState(() => new TotemStore(undefined, demo ? OPCOES_DEMO : {}));
  const estado = useSyncExternalStore(store.assinar, store.getEstado, store.getEstado);
  const [prefs, setPrefs] = useState<Preferencias>({ modo: modoInicial ?? "2d", qualidade: "auto", entrada: "cadentes", som: "acorde", musica: "media", versao: "roleta", tema: "constelacao" });
  const leve = prefs.qualidade === "leve";
  // nível efetivo da cena 3D (o avaliador de desempenho pode rebaixar durante o uso)
  const [nivelAtivo, setNivelAtivo] = useState<string | null>(null);
  useEffect(() => {
    const aoNivel = (e: Event) => setNivelAtivo(String((e as CustomEvent).detail));
    window.addEventListener("roleta:nivel", aoNivel);
    return () => window.removeEventListener("roleta:nivel", aoNivel);
  }, []);
  const [motivo3d, setMotivo3d] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const celulaRef = useRef<HTMLDivElement>(null);
  const toquesCanto = useRef<number[]>([]);

  useKiosk();

  useEffect(() => {
    // A tela de teste não lê nem grava as preferências do totem real.
    const p = demo
      ? { modo: modoInicial ?? "3d", qualidade: "auto" as Qualidade, entrada: "cadentes" as Entrada, som: "acorde" as SomFormacao, musica: "media" as VolumeMusica, versao: "roleta" as Versao, tema: "constelacao" as TemaRoleta, salvo: false }
      : lerPreferencias();
    const q = new URLSearchParams(location.search);
    const modoUrl = q.get("modo");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preferências só existem no navegador
    setPrefs({
      // prioridade: ?modo= na URL > escolha salva no administrador > rota (/3d/) > 2D
      modo: modoUrl === "2d" || modoUrl === "3d" ? modoUrl : p.salvo ? p.modo : (modoInicial ?? p.modo),
      entrada: lerEntrada(q.get("entrada")) ?? p.entrada,
      som: lerSom(q.get("som")) ?? p.som,
      musica: lerMusica(q.get("musica")) ?? p.musica,
      versao: lerVersao(q.get("versao")) ?? p.versao,
      tema: lerTema(q.get("tema")) ?? p.tema,
      qualidade: q.get("leve") === "1" ? "leve" : QUALIDADES_URL.includes(q.get("qualidade") as Qualidade) ? (q.get("qualidade") as Qualidade) : p.qualidade,
    });
    void store.iniciar().then(async () => {
      // Demonstração: abre o evento de exemplo sozinho na primeira vez.
      if (demo && store.getEstado().fase === "semEvento") await store.abrirEvento(CONFIG_DEMO).catch(console.error);
    });
  }, [store, modoInicial, demo]);

  useEffect(() => store.definirMovimentoOcioso(!leve), [store, leve]);
  useEffect(() => {
    som.ativo = estado.evento?.som ?? true;
  }, [estado.evento?.som]);
  useEffect(() => store.aoTique(() => som.tique()), [store]);
  useEffect(() => {
    if (estado.fase !== "resultado" || estado.retomada) return;
    som.vitoria();
    // a tela de comemoração entra em ~0,9 s: a fanfarra começa com ela e a música de fundo abaixa
    musica.abaixar(0.15, 8.5);
    const t = setTimeout(() => som.festa(), 900);
    return () => clearTimeout(t);
  }, [estado.fase, estado.retomada]);

  // Música de fundo: liga assim que o áudio estiver liberado (no totem o Chrome abre com
  // autoplay liberado; no navegador comum, no primeiro toque). Som do evento desligado = sem música.
  const volumeMusica: VolumeMusica = (estado.evento?.som ?? true) ? prefs.musica : "desligada";
  useEffect(() => {
    if (volumeMusica === "desligada") {
      musica.desligar();
      return;
    }
    const tentar = () => {
      som.desbloquear();
      const ctx = som.contexto();
      if (!ctx || ctx.state !== "running") return false;
      musica.ligar(ctx, volumeMusica);
      return true;
    };
    if (tentar()) return;
    const id = setInterval(() => {
      if (tentar()) clearInterval(id);
    }, 500);
    return () => clearInterval(id);
  }, [volumeMusica]);
  useEffect(() => () => musica.desligar(), []);
  // mixagem: durante o giro a música baixa (os tiques aparecem); no resultado volta aos poucos
  useEffect(() => {
    musica.definirClima(estado.fase === "girando" ? 0.5 : estado.fase === "resultado" ? 0.8 : 1);
  }, [estado.fase]);
  // soltou a roleta
  const faseAntesGiro = useRef(estado.fase);
  useEffect(() => {
    const antes = faseAntesGiro.current;
    faseAntesGiro.current = estado.fase;
    if (estado.fase === "girando" && antes === "pronto") som.lancar();
  }, [estado.fase]);
  // efeitos que a cena 3D avisa: viagem das cadentes, constelações acendendo, cadentes de fundo
  useEffect(() => {
    const viagem = (e: Event) => som.viagem(Number((e as CustomEvent).detail) || 3.5);
    const constelacao = () => som.constelacao();
    const meteoro = () => som.meteoro();
    window.addEventListener("roleta:viagem", viagem);
    window.addEventListener("roleta:constelacao", constelacao);
    window.addEventListener("roleta:meteoro", meteoro);
    return () => {
      window.removeEventListener("roleta:viagem", viagem);
      window.removeEventListener("roleta:constelacao", constelacao);
      window.removeEventListener("roleta:meteoro", meteoro);
      som.pararViagem();
    };
  }, []);

  // Confirmou o CPF: o cartão "descola" da tela (2D) ou vira estrela (3D) enquanto a roleta chega.
  const [cpfSaindo, setCpfSaindo] = useState<string | null>(null);
  const faseAnterior = useRef(estado.fase);
  const timerSaida = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const antes = faseAnterior.current;
    faseAnterior.current = estado.fase;
    if (antes !== "cpf" || estado.fase !== "pronto" || estado.avulsa) return;
    setCpfSaindo(estado.digitos);
    som.brilho();
    if (timerSaida.current) clearTimeout(timerSaida.current);
    timerSaida.current = setTimeout(() => setCpfSaindo(null), 950);
  }, [estado.fase, estado.digitos, estado.avulsa]);
  useEffect(() => () => {
    if (timerSaida.current) clearTimeout(timerSaida.current);
  }, []);

  useEffect(() => {
    const el = celulaRef.current;
    if (!el) return;
    return ligarGesto(el, store, () => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, raio: r.width / 2 };
    });
  }, [store]);

  const abrirAdmin = useCallback(() => {
    if (store.podeAbrirAdmin()) setAdmin(true);
  }, [store]);
  const fecharAdmin = useCallback(() => setAdmin(false), []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        e.stopPropagation();
        abrirAdmin();
      }
    };
    window.addEventListener("keydown", tecla, { capture: true });
    return () => window.removeEventListener("keydown", tecla, { capture: true });
  }, [abrirAdmin]);

  // Qualquer toque reinicia o contador de ociosidade.
  useEffect(() => {
    const tocar = () => store.tocar();
    window.addEventListener("pointerdown", tocar, { capture: true, passive: true });
    return () => window.removeEventListener("pointerdown", tocar, { capture: true });
  }, [store]);

  const toqueCanto = () => {
    const agora = Date.now();
    toquesCanto.current = [...toquesCanto.current.filter((t) => agora - t < 3000), agora];
    if (toquesCanto.current.length >= 5) {
      toquesCanto.current = [];
      abrirAdmin();
    }
  };

  const mudarPrefs = (p: Preferencias) => {
    setPrefs(p);
    if (!demo) salvarPreferencias(p);
    if (p.modo === "3d") setMotivo3d(null);
  };

  const falhou3d = useCallback(
    (m: string) => {
      console.warn("3D desativado:", m);
      setMotivo3d(m);
      // lembra a queda para não repetir a tentativa a cada recarga (só no totem real)
      if (!demo) salvarPreferencias({ ...lerPreferencias(), modo: "2d" });
    },
    [demo],
  );

  // versões alternativas são palcos 2D (canvas) sobre o céu 2D; o 3D é só da roleta
  const versao: Versao = prefs.versao;
  const modo: ModoPalco = versao === "roleta" && prefs.modo === "3d" && !motivo3d ? "3d" : "2d";
  const comRoleta = estado.fase === "pronto" || estado.fase === "girando" || estado.fase === "resultado";

  // 3D: enquanto a estrela viaja e vira roleta (~8 s), o painel com "Girar" fica escondido
  // e a roleta não aceita arrasto. A cena avisa o fim com o evento "roleta:chegada-concluida".
  const [aguardandoRoleta, setAguardandoRoleta] = useState(false);
  const faseAntesChegada = useRef(estado.fase);
  useEffect(() => {
    const antes = faseAntesChegada.current;
    faseAntesChegada.current = estado.fase;
    const semRoleta = antes !== "pronto" && antes !== "girando" && antes !== "resultado";
    if (estado.fase !== "pronto" || !semRoleta || antes === "carregando" || modo !== "3d") return;
    setAguardandoRoleta(true);
    store.tocar();
    const fim = () => {
      clearTimeout(seguranca);
      window.removeEventListener("roleta:chegada-concluida", fim);
      setAguardandoRoleta(false);
      store.tocar(); // o prazo de inatividade conta a partir da roleta pronta, não da confirmação
    };
    window.addEventListener("roleta:chegada-concluida", fim, { once: true });
    // nunca deixa o participante sem o botão; menor que a ociosidade (20 s) para sempre vencer
    const seguranca = setTimeout(fim, 13_000);
    return () => {
      window.removeEventListener("roleta:chegada-concluida", fim);
      clearTimeout(seguranca);
      setAguardandoRoleta(false);
    };
  }, [estado.fase, modo, store]);

  // Som de formação: no 3D a cena avisa o instante em que as estrelas viram a roleta;
  // no 2D toca junto com a chegada em CSS.
  const somEscolhido = prefs.som;
  useEffect(() => {
    const formou = () => {
      som.pararViagem();
      som.formacao(somEscolhido);
      musica.abaixar(0.4, 1.8);
    };
    window.addEventListener("roleta:formou", formou);
    return () => window.removeEventListener("roleta:formou", formou);
  }, [somEscolhido]);
  const faseAntesSom = useRef(estado.fase);
  useEffect(() => {
    const antes = faseAntesSom.current;
    faseAntesSom.current = estado.fase;
    if (modo !== "2d" || estado.fase !== "pronto" || (antes !== "cpf" && antes !== "atracao")) return;
    const t = setTimeout(() => som.formacao(somEscolhido), 450);
    return () => clearTimeout(t);
  }, [estado.fase, modo, somEscolhido]);
  // atração e CPF são a mesma tela: não remonta (nem reanima) o painel ao digitar o 1º número
  const chavePainel = estado.fase === "atracao" || estado.fase === "cpf" ? "cpf" : estado.fase;

  return (
    <>
      {modo === "2d" && <CeuFundo leve={leve} />}
      {modo === "3d" && (
        <GuardaPalco aoFalhar={falhou3d}>
          <Palco3D store={store} fatias={estado.fatias} fase={estado.fase} qualidade={prefs.qualidade} entrada={prefs.entrada} tema={prefs.tema} celulaRef={celulaRef} aoFalhar={falhou3d} />
        </GuardaPalco>
      )}
      <main
        className={`${s.totem} ${modo === "3d" ? s.modo3d : ""} ${comRoleta ? "" : s.semRoleta} ${aguardandoRoleta ? s.aguardando : ""} ${estado.fase === "resultado" ? s.celebrando : ""}`}
      >
        <div ref={celulaRef} className={s.celula} data-roleta>
          {modo === "2d" && versao === "roleta" && <Palco2D store={store} fatias={estado.fatias} fase={estado.fase} leve={leve} tema={prefs.tema} />}
          <IndicadorHorario visivel={estado.fase === "pronto" && !aguardandoRoleta && (versao === "roleta" || versao === "orbitas" || versao === "constelacao")} />
          {versao !== "roleta" && <PalcoVersao store={store} fatias={estado.fatias} fase={estado.fase} versao={versao} leve={leve} />}
        </div>
        <div className={s.lado}>
          <Painel
            key={chavePainel}
            store={store}
            estado={estado}
            abrirAdmin={abrirAdmin}
            aguardandoRoleta={aguardandoRoleta}
            atrasoCss={modo === "2d"}
            chamada={CHAMADAS[versao]}
          />
        </div>
      </main>
      {estado.fase === "resultado" && estado.jogadaAtual && <Celebracao store={store} estado={estado} leve={leve} />}
      {cpfSaindo && <CpfSaindo digitos={cpfSaindo} variante={modo === "3d" ? "estrela" : "descolar"} />}
      <div className={s.cantoAdmin} onPointerDown={toqueCanto} aria-hidden />
      {demo && (
        <PainelTeste
          store={store}
          estado={estado}
          modo={modo}
          qualidade={prefs.qualidade}
          motivo3d={motivo3d}
          nivelAtivo={nivelAtivo}
          aguardandoRoleta={aguardandoRoleta}
          alternarModo={() => mudarPrefs({ ...prefs, modo: modo === "3d" ? "2d" : "3d" })}
          entrada={prefs.entrada}
          alternarEntrada={() => mudarPrefs({ ...prefs, entrada: proximo(ENTRADAS, prefs.entrada) })}
          somFormacao={prefs.som}
          volumeMusica={prefs.musica}
          versao={versao}
          tema={prefs.tema}
          alternarTema={() => mudarPrefs({ ...prefs, tema: proximo(TEMAS, prefs.tema) })}
          alternarVersao={() => mudarPrefs({ ...prefs, versao: proximo(VERSOES, prefs.versao) })}
          alternarMusica={() => mudarPrefs({ ...prefs, musica: proximo(VOLUMES_MUSICA, prefs.musica) })}
          alternarSom={() => {
            const novo = proximo(SONS_FORMACAO, prefs.som);
            mudarPrefs({ ...prefs, som: novo });
            ouvirSom(novo);
          }}
          alternarQualidade={() => mudarPrefs({ ...prefs, qualidade: proximaQualidade(prefs.qualidade) })}
        />
      )}
      {admin && <Admin store={store} estado={estado} prefs={prefs} mudarPrefs={mudarPrefs} motivo3d={motivo3d} fechar={fecharAdmin} />}
    </>
  );
}
