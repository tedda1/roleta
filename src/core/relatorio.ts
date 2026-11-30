/**
 * Relatório do evento para a mesa de entrega: resumo por brinde e lista de entregas.
 * NUNCA inclui CPF nem a chave derivada: só código de retirada, horário e brinde.
 */
import type { Ajuste, Evento, Jogada } from "./regras";
import { brindeAtivo, calcularEstoque, codigoRetirada } from "./regras";
import type { Aba } from "./xlsx";

const doisDig = (n: number) => String(n).padStart(2, "0");
export const dataBr = (t: number) => {
  const d = new Date(t);
  return `${doisDig(d.getDate())}/${doisDig(d.getMonth() + 1)}/${d.getFullYear()}`;
};
export const horaBr = (t: number) => {
  const d = new Date(t);
  return `${doisDig(d.getHours())}:${doisDig(d.getMinutes())}:${doisDig(d.getSeconds())}`;
};

function situacao(j: Jogada): string {
  if (j.status === "estornado") return j.devolvido === false ? "Estornada (unidade não devolvida)" : "Estornada (devolvida ao estoque)";
  if (j.status === "sorteado") return "Sorteada (resultado não confirmado na tela)";
  return "Entregue";
}

export function montarRelatorio(evento: Evento, jogadas: readonly Jogada[], ajustes: readonly Ajuste[], agora = Date.now()): Aba[] {
  const estoque = calcularEstoque(evento, jogadas, ajustes);
  const ajustesPor = new Map<string, number>();
  for (const a of ajustes) ajustesPor.set(a.brindeId, (ajustesPor.get(a.brindeId) ?? 0) + a.delta);
  const saiuPor = new Map<string, number>();
  const estornoPor = new Map<string, number>();
  for (const j of jogadas) {
    if (j.status === "estornado") estornoPor.set(j.brindeId, (estornoPor.get(j.brindeId) ?? 0) + 1);
    else saiuPor.set(j.brindeId, (saiuPor.get(j.brindeId) ?? 0) + 1);
  }
  // brindes de jogadas antigas que não estão mais no cadastro também aparecem
  const nomes = new Map(evento.brindes.map((b) => [b.id, b.nome]));
  for (const j of jogadas) if (!nomes.has(j.brindeId)) nomes.set(j.brindeId, j.brindeNome);

  const resumo: Aba["linhas"] = [
    [evento.nome],
    [`Relatório gerado em ${dataBr(agora)} às ${horaBr(agora)}`],
    [],
    ["Brinde", "Quantidade inicial", "Ajustes (+/−)", "Saíram", "Estornados", "Restam", "Situação"],
  ];
  let tIni = 0;
  let tAj = 0;
  let tSaiu = 0;
  let tEst = 0;
  let tResta = 0;
  for (const [id, nome] of nomes) {
    const b = evento.brindes.find((x) => x.id === id);
    const ini = b?.quantidade ?? 0;
    const aj = ajustesPor.get(id) ?? 0;
    const saiu = saiuPor.get(id) ?? 0;
    const est = estornoPor.get(id) ?? 0;
    const resta = estoque.get(id) ?? 0;
    const sit = !b ? "Removido do cadastro" : !brindeAtivo(b) ? "Desativado" : resta <= 0 ? "Esgotado" : "Na roleta";
    resumo.push([nome, ini, aj, saiu, est, resta, sit]);
    tIni += ini;
    tAj += aj;
    tSaiu += saiu;
    tEst += est;
    tResta += resta;
  }
  resumo.push(["Total", tIni, tAj, tSaiu, tEst, tResta, ""]);

  const entregas: Aba["linhas"] = [["Código de retirada", "Data", "Hora", "Brinde", "Tipo", "Situação"]];
  for (const j of [...jogadas].sort((a, b) => a.seq - b.seq)) {
    entregas.push([codigoRetirada(j.seq), dataBr(j.criadoEm), horaBr(j.criadoEm), j.brindeNome, j.avulsa ? "Jogada avulsa (liberada pela equipe)" : "CPF", situacao(j)]);
  }

  const porHora = new Map<string, number>();
  for (const j of jogadas) {
    if (j.status === "estornado") continue;
    const d = new Date(j.criadoEm);
    const chave = `${dataBr(j.criadoEm)} ${doisDig(d.getHours())}h`;
    porHora.set(chave, (porHora.get(chave) ?? 0) + 1);
  }
  const horas: Aba["linhas"] = [["Data e hora", "Jogadas"]];
  for (const [h, n] of porHora) horas.push([h, n]);

  return [
    { nome: "Resumo", linhas: resumo, negrito: [0, 3, resumo.length - 1], congelar: 4, larguras: [34, 18, 14, 10, 12, 10, 22] },
    { nome: "Entregas", linhas: entregas, negrito: [0], congelar: 1, larguras: [18, 12, 10, 34, 34, 40] },
    { nome: "Por hora", linhas: horas, negrito: [0], congelar: 1, larguras: [20, 10] },
  ];
}

/** Nome do arquivo: relatorio-<evento>-AAAA-MM-DD-HHhMM.xlsx */
export function nomeArquivoRelatorio(evento: Evento, agora = Date.now()): string {
  const d = new Date(agora);
  const base = evento.nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `relatorio-${base || "evento"}-${d.getFullYear()}-${doisDig(d.getMonth() + 1)}-${doisDig(d.getDate())}-${doisDig(d.getHours())}h${doisDig(d.getMinutes())}.xlsx`;
}
