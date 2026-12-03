import { describe, expect, it } from "vitest";
import {
  combinaBusca,
  combinaValor,
  pixDaDivida,
  textoCobranca,
  txidFiado,
} from "@/features/vendas/cobranca";
import type { Configuracoes } from "@/features/vendas/data";

const cfg: Configuracoes = {
  chave_pix: "cantina@exemplo.com",
  nome_recebedor: "CANTINA TESTE",
  cidade_recebedor: "BOA VISTA",
  mensagem_cobranca: "Olá, {posto} {nome_guerra}! Saldo: {saldo}.",
  fuso_horario: "America/Boa_Vista",
  acrescimo_fiado: 1,
};

describe("cobrança do fiado", () => {
  it("monta o identificador FIADO + nome de guerra", () => {
    expect(txidFiado("Marquês")).toBe("FIADOMARQUES");
    expect(txidFiado("da Silva Júnior Oliveira Santos").length).toBeLessThanOrEqual(25);
  });

  it("gera Pix com o valor exato e o identificador", () => {
    const pix = pixDaDivida({ nome_guerra: "Marques", saldo: 13 }, cfg);
    expect(pix).toContain("540513.00");
    expect(pix).toContain("FIADOMARQUES");
  });

  it("não gera Pix sem configuração completa", () => {
    expect(pixDaDivida({ nome_guerra: "X", saldo: 5 }, { ...cfg, nome_recebedor: "" })).toBeNull();
  });

  it("anexa o Pix copia e cola à mensagem", () => {
    const t = textoCobranca({ posto_graduacao: "SD", nome_guerra: "Marques", saldo: 7 }, cfg);
    expect(t).toMatch(/^Olá, SD Marques!/);
    expect(t).toContain("Pix copia e cola");
    expect(t).toContain("FIADOMARQUES");
  });

  it("busca pelo valor", () => {
    expect(combinaValor([21, 49], "21")).toBe(true);
    expect(combinaValor([21], "21,00")).toBe(true);
    expect(combinaValor([21], "R$ 21")).toBe(true);
    expect(combinaValor([0.1 + 0.2], "0,30")).toBe(true);
    expect(combinaValor([21], "22")).toBe(false);
    expect(combinaValor([21], "marques")).toBeNull();
  });

  it("busca por nome completo sem acento", () => {
    const s = {
      posto_graduacao: "SD",
      nome_guerra: "Marques",
      nome_completo: "João Marques Sousa",
    };
    expect(combinaBusca(s, "joao")).toBe(true);
    expect(combinaBusca(s, "sousa")).toBe(true);
    expect(combinaBusca(s, "pedro")).toBe(false);
  });
});
