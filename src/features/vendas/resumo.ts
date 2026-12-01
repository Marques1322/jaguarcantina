import { somar, type FormaPagamento } from "./utils";

type VendaResumo = { total: number | string; forma_pagamento: string; status: string };
type ItemResumo = { produto_id: string; produto_nome: string; quantidade: number; subtotal: number | string };

export function totaisPorForma(vendas: VendaResumo[]) {
  const ativas = vendas.filter((v) => v.status === "ativa");
  const por = (f: FormaPagamento) =>
    somar(ativas.filter((v) => v.forma_pagamento === f).map((v) => v.total));
  return {
    quantidade: ativas.length,
    total: somar(ativas.map((v) => v.total)),
    dinheiro: por("dinheiro"),
    pix: por("pix"),
    fiado: por("fiado"),
  };
}

export function maisVendidos(itens: ItemResumo[], limite = 5) {
  const mapa = new Map<string, { nome: string; quantidade: number; valor: number }>();
  for (const i of itens) {
    const atual = mapa.get(i.produto_id) ?? { nome: i.produto_nome, quantidade: 0, valor: 0 };
    atual.quantidade += i.quantidade;
    atual.valor = somar([atual.valor, i.subtotal]);
    mapa.set(i.produto_id, atual);
  }
  return [...mapa.values()].sort((a, b) => b.quantidade - a.quantidade).slice(0, limite);
}
