import { parseValor, type FormaPagamento } from "./utils";

export type LinhaCaixa = {
  produto_id: string;
  produto_nome: string;
  estoque: number | null;
  quantidade: number;
  valor: string;
};

export function montarItensVenda(
  linhas: LinhaCaixa[],
  forma: FormaPagamento,
  militarId: string | null,
) {
  if (linhas.length === 0) throw new Error("Adicione ao menos um produto.");
  if (forma === "fiado" && !militarId) throw new Error("Venda fiado exige um militar.");
  return linhas.map((linha) => {
    const preco = parseValor(linha.valor);
    if (preco === null || !Number.isFinite(preco) || preco <= 0)
      throw new Error(`Informe o valor de "${linha.produto_nome}".`);
    if (!Number.isInteger(linha.quantidade) || linha.quantidade <= 0)
      throw new Error(`Quantidade inválida em "${linha.produto_nome}".`);
    if (linha.estoque !== null && linha.quantidade > linha.estoque)
      throw new Error(`Estoque insuficiente de "${linha.produto_nome}" (restam ${linha.estoque}).`);
    return {
      produto_id: linha.produto_id,
      quantidade: linha.quantidade,
      preco_unitario: preco,
    };
  });
}