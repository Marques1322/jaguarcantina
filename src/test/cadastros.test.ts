import { describe, expect, it } from "vitest";
import { militarSchema, produtoSchema } from "@/features/cadastros/schema";
describe("Regras da cantina", () => {
  it("cadastra produtos sem preço fixo para informar valor apenas no caixa", () => {
    const item = produtoSchema.parse({
      nome: "Salgado",
      categoria: "salgado",
      estoque: null,
      ativo: true,
    });
    expect(item).toEqual({ nome: "Salgado", categoria: "salgado", estoque: null, ativo: true });
    expect("preco_venda" in item).toBe(false);
  });
  it("permite estoque opcional", () => {
    expect(
      produtoSchema.parse({ nome: "Baguete", categoria: "baguete", estoque: null, ativo: true })
        .estoque,
    ).toBeNull();
  });
  it("inativa militar preservando cadastro", () => {
    const row = militarSchema.parse({
      posto_graduacao: "Cabo",
      nome_guerra: "Teste",
      nome_completo: null,
      telefone: "(11) 99999-9999",
      pelotao_secao: null,
      ativo: false,
    });
    expect(row.ativo).toBe(false);
    expect(row.nome_guerra).toBe("Teste");
    expect(row.telefone).toBe("11999999999");
  });
});
