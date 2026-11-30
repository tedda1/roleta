"use client";
import { formatarCpf } from "@/core/cpf";
import { codigoRetirada } from "@/core/regras";
import type { EstadoTotem, TotemStore } from "@/core/totem";
import { Teclado } from "./Teclado";
import s from "./Painel.module.css";

interface Props {
  store: TotemStore;
  estado: EstadoTotem;
  abrirAdmin: () => void;
}

function Visor({ digitos, ok }: { digitos: string; ok?: boolean }) {
  const mascara = "___.___.___-__";
  const texto = formatarCpf(digitos);
  return (
    <div className={`${s.visor} ${ok ? s.visorOk : ""}`} aria-live="polite">
      <span>{texto}</span>
      <span className={s.resto}>{mascara.slice(texto.length)}</span>
    </div>
  );
}

/**
 * Cartão do CPF no instante da confirmação (só visual, ~0,9 s).
 * "estrela" (3D): o cartão se contrai num ponto de luz, que vira a estrela viajante da cena.
 * "descolar" (2D): o cartão inclina e se afasta em profundidade.
 */
export function CpfSaindo({ digitos, variante }: { digitos: string; variante: "estrela" | "descolar" }) {
  return (
    <div className={s.saindo} aria-hidden>
      <section className={`${s.painel} ${variante === "estrela" ? s.cartaoEstrela : s.cartaoSaindo}`}>
        <p className={s.kicker}>CPF confirmado ✓</p>
        <Visor digitos={digitos} ok />
      </section>
      {variante === "estrela" && <span className={s.pontoLuz} />}
    </div>
  );
}

export function Painel({ store, estado, abrirAdmin }: Props) {
  const { fase } = estado;

  if (fase === "carregando") {
    return (
      <section className={s.painel}>
        <p className={s.sub}>Preparando a constelação…</p>
      </section>
    );
  }

  if (fase === "outraJanela") {
    return (
      <section className={s.painel}>
        <h2 className={s.titulo}>Roleta já aberta</h2>
        <p className={s.sub}>
          A roleta está aberta em outra janela deste computador. Feche a outra janela (Alt+F4): esta aqui continua sozinha.
        </p>
        <button className={s.botaoSecundario} onClick={() => location.reload()}>
          Tentar de novo
        </button>
      </section>
    );
  }

  if (fase === "erro") {
    return (
      <section className={s.painel}>
        <h2 className={s.titulo}>Algo deu errado</h2>
        <p className={s.sub}>{estado.erro}</p>
        <button className={s.botao} onClick={() => location.reload()}>
          Recarregar
        </button>
      </section>
    );
  }

  if (fase === "semEvento") {
    return (
      <section className={s.painel}>
        <p className={s.kicker}>Convenção 2026</p>
        <h1 className={s.titulo}>Roleta Constelação</h1>
        <p className={s.sub}>O evento ainda não foi aberto.</p>
        <button className={s.botaoSecundario} onClick={abrirAdmin}>
          Abrir administrador
        </button>
      </section>
    );
  }

  // Tela inicial: só o CPF (a roleta aparece depois que ele é confirmado).
  if (fase === "atracao" || fase === "cpf") {
    return (
      <section className={`${s.painel} ${s.painelCpf}`}>
        <div className={s.entradaCpf}>
          <h2 className={s.tituloMenor}>Digite seu CPF</h2>
          <Visor digitos={estado.digitos} />
          <p className={`${s.aviso} ${estado.aviso ? s.avisoAtivo : ""}`} role="status">
            {estado.verificando ? "Verificando…" : (estado.aviso ?? "Uma jogada por pessoa")}
          </p>
          <Teclado
            aoDigito={(d) => store.digitar(d)}
            aoApagar={() => store.apagar()}
            aoLimpar={() => store.limpar()}
            desativado={estado.verificando}
          />
          {fase === "cpf" && estado.digitos && (
            <button className={s.botaoTexto} onClick={() => store.cancelar()}>
              Cancelar
            </button>
          )}
        </div>
      </section>
    );
  }

  // Com a roleta na tela (pronto/girando) não há painel ao lado: a roleta fica sozinha, no centro,
  // com a indicação discreta do sentido de giro. (O resultado é a comemoração em tela cheia.)
  if (fase === "pronto" || fase === "girando") return null;

  if (fase === "resultado" && estado.jogadaAtual) {
    const j = estado.jogadaAtual;
    const foto = estado.evento?.brindes.find((b) => b.id === j.brindeId)?.foto;
    return (
      <section className={s.painel}>
        <div className={s.cartao}>
          {foto && (
            // eslint-disable-next-line @next/next/no-img-element -- foto local (data URL)
            <img className={s.fotoPremio} src={foto} alt={j.brindeNome} />
          )}
          <p className={s.kicker}>Você ganhou</p>
          <h2 className={s.premio}>{j.brindeNome}</h2>
          <p className={s.codigo}>
            Código de retirada <strong>{codigoRetirada(j.seq)}</strong>
          </p>
          <p className={s.sub}>Retire seu brinde com a equipe.</p>
          {estado.retomada && <p className={s.aviso + " " + s.avisoAtivo}>Resultado recuperado após reinício. Mostre à equipe.</p>}
        </div>
        <button className={s.botao} onClick={() => store.fecharResultado()}>
          Concluir
        </button>
      </section>
    );
  }

  if (fase === "esgotado") {
    return (
      <section className={s.painel}>
        <p className={s.kicker}>{estado.evento?.nome}</p>
        <h2 className={s.titulo}>Os brindes acabaram!</h2>
        <p className={s.lema}>Obrigado por brilhar com a gente.</p>
      </section>
    );
  }

  return null;
}
