import { describe, expect, it } from "vitest";
import {
  gerarCSV,
  hojeNoFuso,
  inicioDoDia,
  intervalo,
  linkWhatsApp,
  montarMensagem,
  parseValor,
  somar,
} from "@/features/vendas/utils";
import { maisVendidos, totaisPorForma } from "@/features/vendas/resumo";
import { montarItensVenda, type LinhaCaixa } from "@/features/vendas/validacao-caixa";

const item: LinhaCaixa = {
  produto_id: "produto-1", produto_nome: "Coxinha", estoque: 5, quantidade: 2, valor: "6,75",
};

describe("Regras do caixa", () => {
  it("usa o valor livre digitado em cada venda, sem preço de cadastro", () => {
    expect(montarItensVenda([item], "dinheiro", null)).toEqual([
      { produto_id: "produto-1", quantidade: 2, preco_unitario: 6.75 },
    ]);
    expect(montarItensVenda([{ ...item, valor: "4,20" }], "dinheiro", null)[0]?.preco_unitario).toBe(4.2);
  });
  it("exige militar no fiado", () => {
    expect(() => montarItensVenda([item], "fiado", null)).toThrow();
    expect(montarItensVenda([item], "fiado", "militar-1")).toHaveLength(1);
  });
  it("permite cliente avulso à vista", () => {
    expect(montarItensVenda([item], "dinheiro", null)).toHaveLength(1);
    expect(montarItensVenda([item], "pix", null)).toHaveLength(1);
  });
  it("rejeita venda vazia e valores não positivos", () => {
    expect(() => montarItensVenda([], "dinheiro", null)).toThrow();
    for (const valor of ["", "0", "-2", "abc"]) {
      expect(() => montarItensVenda([{ ...item, valor }], "dinheiro", null)).toThrow();
    }
  });
  it("não permite quantidade maior que o estoque", () => {
    expect(() => montarItensVenda([{ ...item, quantidade: 6 }], "dinheiro", null)).toThrow();
    expect(montarItensVenda([{ ...item, estoque: null, quantidade: 6 }], "dinheiro", null)[0]?.quantidade).toBe(6);
  });
});

describe("Vendas e fiado", () => {
  it("lê valores digitados no caixa", () => {
    expect(parseValor("3,50")).toBe(3.5);
    expect(parseValor("R$ 1.234,56")).toBe(1234.56);
    expect(parseValor("2.5")).toBe(2.5);
    expect(parseValor("")).toBeNull();
    expect(parseValor("abc")).toBeNull();
  });
  it("soma centavos sem erro de arredondamento", () => {
    expect(somar([0.1, 0.2])).toBe(0.3);
    expect(somar(["10.50", 2, null])).toBe(12.5);
  });
  it("delimita o dia no fuso de Manaus", () => {
    expect(inicioDoDia("2026-12-01", "America/Manaus")).toBe("2026-12-01T04:00:00.000Z");
    expect(intervalo("2026-12-01", "2026-12-01", "America/Manaus")).toEqual({
      inicio: "2026-12-01T04:00:00.000Z",
      fim: "2026-12-02T04:00:00.000Z",
    });
    expect(hojeNoFuso("America/Manaus", new Date("2026-12-02T03:30:00Z"))).toBe("2026-12-01");
  });
  it("monta a cobrança do WhatsApp", () => {
    const msg = montarMensagem("{posto} {nome_guerra}: {saldo} · Pix {chave_pix}", {
      posto: "Cabo",
      nome_guerra: "Silva",
      saldo: 27.5,
      chave_pix: "cantina@pix",
    });
    expect(msg).toContain("Cabo Silva");
    expect(msg).toContain("27,50");
    expect(msg).toContain("cantina@pix");
    expect(linkWhatsApp("(92) 99999-0000", "oi")).toBe("https://wa.me/5592999990000?text=oi");
  });
  it("ignora vendas canceladas nos totais", () => {
    const t = totaisPorForma([
      { total: 10, forma_pagamento: "dinheiro", status: "ativa" },
      { total: 5, forma_pagamento: "fiado", status: "ativa" },
      { total: 99, forma_pagamento: "pix", status: "cancelada" },
    ]);
    expect(t).toEqual({ quantidade: 2, total: 15, dinheiro: 10, pix: 0, fiado: 5 });
  });
  it("ordena produtos mais vendidos", () => {
    const top = maisVendidos([
      { produto_id: "a", produto_nome: "Coxinha", quantidade: 2, subtotal: 10 },
      { produto_id: "b", produto_nome: "Refri", quantidade: 5, subtotal: 25 },
      { produto_id: "a", produto_nome: "Coxinha", quantidade: 4, subtotal: 20 },
    ]);
    expect(top[0]).toEqual({ nome: "Coxinha", quantidade: 6, valor: 30 });
  });
  it("gera CSV no padrão do Excel", () => {
    expect(gerarCSV([["a;b", 1.5]])).toBe('﻿"a;b";1,50');
  });
});
