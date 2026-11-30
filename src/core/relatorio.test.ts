import { describe, expect, it } from "vitest";
import { montarRelatorio } from "./relatorio";
import type { Evento, Jogada } from "./regras";
import { crc32, gerarXlsx } from "./xlsx";

const evento: Evento = {
  id: "ev",
  nome: "Convenção Teste",
  criadoEm: 0,
  sal: "c2Fs",
  iteracoes: 1,
  pinHash: "x",
  modoSorteio: "porTipo",
  som: true,
  brindes: [
    { id: "caneca", nome: "Caneca", rotulo: "Caneca", quantidade: 3 },
    { id: "fone", nome: "Fone", rotulo: "Fone", quantidade: 1 },
  ],
};

function jogada(seq: number, brindeId: string, extra: Partial<Jogada> = {}): Jogada {
  return {
    id: `j${seq}`,
    seq,
    cpfChave: `CHAVE-SECRETA-${seq}`,
    avulsa: false,
    brindeId,
    brindeNome: brindeId === "caneca" ? "Caneca" : "Fone",
    fatias: [{ id: brindeId, nome: brindeId, rotulo: brindeId, peso: 1 }],
    indice: 0,
    fracao: 0.5,
    status: "revelado",
    criadoEm: new Date(2026, 11, 5, 20, 15, 0).getTime(),
    ...extra,
  };
}

describe("relatório", () => {
  const jogadas = [jogada(1, "caneca"), jogada(2, "fone"), jogada(3, "caneca", { status: "estornado", devolvido: true })];
  const abas = montarRelatorio(evento, jogadas, [], new Date(2026, 11, 5, 23, 0).getTime());

  it("resume saídas, estornos e o que resta por brinde", () => {
    const resumo = abas[0].linhas;
    const caneca = resumo.find((l) => l[0] === "Caneca");
    const fone = resumo.find((l) => l[0] === "Fone");
    expect(caneca).toEqual(["Caneca", 3, 0, 1, 1, 2, "Na roleta"]);
    expect(fone).toEqual(["Fone", 1, 0, 1, 0, 0, "Esgotado"]);
    expect(resumo[resumo.length - 1]).toEqual(["Total", 4, 0, 2, 1, 2, ""]);
  });

  it("lista as entregas com código e horário, sem CPF", () => {
    const entregas = abas[1].linhas;
    expect(entregas[1].slice(0, 4)).toEqual(["#001", "05/12/2026", "20:15:00", "Caneca"]);
    expect(entregas).toHaveLength(4);
    expect(JSON.stringify(abas)).not.toContain("CHAVE-SECRETA");
  });
});

describe("xlsx", () => {
  it("crc32 confere com o valor de referência", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("gera um zip com as abas e o texto escapado", () => {
    const bytes = gerarXlsx([{ nome: "Resumo", linhas: [["A & B <c>", 2]] }, { nome: "Resumo", linhas: [] }]);
    expect(bytes[0]).toBe(0x50); // "PK"
    expect(bytes[1]).toBe(0x4b);
    const texto = new TextDecoder().decode(bytes);
    expect(texto).toContain("A &amp; B &lt;c&gt;");
    expect(texto).toContain('name="Resumo"');
    expect(texto).toContain('name="Resumo 2"');
    expect(texto).toContain("xl/worksheets/sheet2.xml");
  });
});
