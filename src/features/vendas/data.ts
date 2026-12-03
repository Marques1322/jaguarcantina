import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { FUSO_PADRAO, MENSAGEM_PADRAO, formatBRL, intervalo, type FormaPagamento } from "./utils";

export type Configuracoes = {
  chave_pix: string;
  nome_recebedor: string;
  cidade_recebedor: string;
  mensagem_cobranca: string;
  fuso_horario: string;
  acrescimo_fiado: number;
};

export const configuracoesOptions = () =>
  queryOptions({
    queryKey: ["configuracoes"],
    queryFn: async (): Promise<Configuracoes> => {
      const r = await supabase.from("configuracoes").select("*").eq("id", 1).maybeSingle();
      if (r.error) throw new Error("Não foi possível carregar as configurações.");
      return {
        chave_pix: r.data?.chave_pix ?? "",
        nome_recebedor: r.data?.nome_recebedor ?? "",
        cidade_recebedor: r.data?.cidade_recebedor ?? "",
        mensagem_cobranca: r.data?.mensagem_cobranca || MENSAGEM_PADRAO,
        fuso_horario: r.data?.fuso_horario || FUSO_PADRAO,
        acrescimo_fiado: Number(r.data?.acrescimo_fiado ?? 1),
      };
    },
  });

/** Militares e produtos ativos para o caixa. */
export const caixaOptions = () =>
  queryOptions({
    queryKey: ["caixa"],
    queryFn: async () => {
      const [m, p] = await Promise.all([
        supabase
          .from("militares")
          .select("id, posto_graduacao, nome_guerra, telefone")
          .eq("ativo", true)
          .order("nome_guerra"),
        supabase
          .from("produtos")
          .select("id, nome, categoria, estoque, preco")
          .eq("ativo", true)
          .order("nome"),
      ]);
      if (m.error || p.error) throw new Error("Não foi possível carregar o caixa.");
      return { militares: m.data, produtos: p.data };
    },
  });

const selectVenda =
  "id, militar_id, forma_pagamento, total, acrescimo, status, created_at, cancelada_em, motivo_cancelamento, militares(posto_graduacao, nome_guerra), itens_venda(id, produto_nome, quantidade, preco_unitario, subtotal)";

export const vendasOptions = (
  de: string,
  ate: string,
  fuso: string,
  forma: FormaPagamento | "" = "",
  status: "ativa" | "cancelada" | "" = "",
) =>
  queryOptions({
    queryKey: ["vendas", de, ate, fuso, forma, status],
    queryFn: async () => {
      const { inicio, fim } = intervalo(de, ate, fuso);
      let q = supabase
        .from("vendas")
        .select(selectVenda)
        .gte("created_at", inicio)
        .lt("created_at", fim)
        .order("created_at", { ascending: false });
      if (forma) q = q.eq("forma_pagamento", forma);
      if (status) q = q.eq("status", status);
      const r = await q;
      if (r.error) throw new Error("Não foi possível carregar as vendas.");
      return r.data;
    },
  });

export const pagamentosPeriodoOptions = (de: string, ate: string, fuso: string) =>
  queryOptions({
    queryKey: ["pagamentos", "periodo", de, ate, fuso],
    queryFn: async () => {
      const { inicio, fim } = intervalo(de, ate, fuso);
      const r = await supabase
        .from("pagamentos")
        .select(
          "id, militar_id, valor, forma, status, created_at, militares(posto_graduacao, nome_guerra)",
        )
        .eq("status", "ativo")
        .gte("created_at", inicio)
        .lt("created_at", fim)
        .order("created_at", { ascending: false });
      if (r.error) throw new Error("Não foi possível carregar os recebimentos.");
      return r.data;
    },
  });

export type Saldo = {
  militar_id: string;
  posto_graduacao: string;
  nome_guerra: string;
  nome_completo: string | null;
  telefone: string;
  ativo: boolean;
  total_fiado: number;
  total_pago: number;
  saldo: number;
};

/** Militares com saldo devedor, do maior para o menor. */
export const saldosOptions = () =>
  queryOptions({
    queryKey: ["saldos"],
    queryFn: async (): Promise<Saldo[]> => {
      const r = await supabase
        .from("saldos_fiado")
        .select("*")
        .gt("saldo", 0)
        .order("saldo", { ascending: false });
      if (r.error) throw new Error("Não foi possível carregar o fiado.");
      const ids = r.data.map((s) => s.militar_id).filter((id): id is string => Boolean(id));
      const nomes = new Map<string, string | null>();
      if (ids.length) {
        const m = await supabase.from("militares").select("id, nome_completo").in("id", ids);
        if (m.error) throw new Error("Não foi possível carregar o fiado.");
        for (const x of m.data) nomes.set(x.id, x.nome_completo);
      }
      return r.data.map((s) => ({
        militar_id: s.militar_id ?? "",
        posto_graduacao: s.posto_graduacao ?? "",
        nome_guerra: s.nome_guerra ?? "",
        nome_completo: nomes.get(s.militar_id ?? "") ?? null,
        telefone: s.telefone ?? "",
        ativo: s.ativo ?? true,
        total_fiado: Number(s.total_fiado ?? 0),
        total_pago: Number(s.total_pago ?? 0),
        saldo: Number(s.saldo ?? 0),
      }));
    },
  });

export type Movimento = {
  id: string;
  tipo: "venda" | "pagamento";
  data: string;
  valor: number;
  forma: string;
  cancelado: boolean;
  motivo: string | null;
  descricao: string;
};

export const extratoOptions = (militarId: string) =>
  queryOptions({
    queryKey: ["extrato", militarId],
    queryFn: async () => {
      const [v, p] = await Promise.all([
        supabase
          .from("vendas")
          .select(
            "id, total, acrescimo, status, created_at, motivo_cancelamento, itens_venda(produto_nome, quantidade)",
          )
          .eq("militar_id", militarId)
          .eq("forma_pagamento", "fiado")
          .order("created_at", { ascending: false }),
        supabase
          .from("pagamentos")
          .select("id, valor, forma, status, created_at, motivo_cancelamento")
          .eq("militar_id", militarId)
          .order("created_at", { ascending: false }),
      ]);
      if (v.error || p.error) throw new Error("Não foi possível carregar o extrato.");
      const movimentos: Movimento[] = [
        ...v.data.map((x) => ({
          id: x.id,
          tipo: "venda" as const,
          data: x.created_at,
          valor: Number(x.total),
          forma: "fiado",
          cancelado: x.status === "cancelada",
          motivo: x.motivo_cancelamento,
          descricao:
            x.itens_venda.map((i) => `${i.quantidade}× ${i.produto_nome}`).join(", ") +
            (Number(x.acrescimo) > 0 ? ` + acréscimo fiado ${formatBRL(x.acrescimo)}` : ""),
        })),
        ...p.data.map((x) => ({
          id: x.id,
          tipo: "pagamento" as const,
          data: x.created_at,
          valor: Number(x.valor),
          forma: x.forma,
          cancelado: x.status === "cancelado",
          motivo: x.motivo_cancelamento,
          descricao: "Pagamento",
        })),
      ];
      return movimentos.sort((a, b) => b.data.localeCompare(a.data));
    },
  });

export const itensPeriodoOptions = (de: string, ate: string, fuso: string) =>
  queryOptions({
    queryKey: ["itens", de, ate, fuso],
    queryFn: async () => {
      const { inicio, fim } = intervalo(de, ate, fuso);
      const r = await supabase
        .from("itens_venda")
        .select("produto_id, produto_nome, quantidade, subtotal, vendas!inner(status, created_at)")
        .eq("vendas.status", "ativa")
        .gte("vendas.created_at", inicio)
        .lt("vendas.created_at", fim);
      if (r.error) throw new Error("Não foi possível carregar os produtos vendidos.");
      return r.data;
    },
  });

/** Atualiza tudo que depende de vendas, pagamentos ou estoque. */
export function atualizarMovimento(queryClient: QueryClient) {
  return Promise.all(
    ["vendas", "pagamentos", "saldos", "extrato", "itens", "caixa", "cadastros"].map((k) =>
      queryClient.invalidateQueries({ queryKey: [k] }),
    ),
  );
}
