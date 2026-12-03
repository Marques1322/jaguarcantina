import { useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Ban, ChevronDown, ReceiptText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { CantinaLayout, Titulo } from "@/features/cadastros/layout";
import { atualizarMovimento, configuracoesOptions, vendasOptions } from "./data";
import { CancelarDialog } from "./cancelar";
import {
  formasPagamento,
  formatBRL,
  formatDataHora,
  hojeNoFuso,
  mensagemDeErro,
  somar,
  type FormaPagamento,
} from "./utils";

/**
 * Cancela a venda. Se for fiado já pago, estorna antes os pagamentos mais recentes
 * necessários (e registra de novo a sobra que pagava outras compras), para o saldo
 * não ficar negativo. Retorna o valor a devolver ao militar.
 */
async function cancelarVendaComEstorno(
  id: string,
  motivo: string,
  venda?: { forma_pagamento: string; militar_id: string | null; total: number },
) {
  const cancelarVenda = async () => {
    const r = await supabase.rpc("cancelar_venda", { p_venda_id: id, p_motivo: motivo });
    if (r.error) throw new Error(mensagemDeErro(r.error));
  };
  if (!venda || venda.forma_pagamento !== "fiado" || !venda.militar_id || !motivo.trim()) {
    await cancelarVenda();
    return 0;
  }
  const militarId = venda.militar_id;
  const total = Number(venda.total);
  const s = await supabase.rpc("saldo_militar", { p_militar_id: militarId });
  if (s.error) throw new Error(mensagemDeErro(s.error));
  const saldo = Number(s.data);
  const falta = Math.round((total - saldo) * 100) / 100;
  if (falta <= 0) {
    await cancelarVenda();
    return 0;
  }

  const p = await supabase
    .from("pagamentos")
    .select("id, valor, forma")
    .eq("militar_id", militarId)
    .eq("status", "ativo")
    .order("created_at", { ascending: false });
  if (p.error) throw new Error(mensagemDeErro(p.error));
  const estornar: { id: string; valor: number; forma: string }[] = [];
  let soma = 0;
  for (const pg of p.data) {
    if (soma >= falta) break;
    estornar.push({ id: pg.id, valor: Number(pg.valor), forma: pg.forma });
    soma = Math.round((soma + Number(pg.valor)) * 100) / 100;
  }
  if (soma < falta) throw new Error("Não foi possível encontrar o pagamento desta venda.");

  for (const pg of estornar) {
    const r = await supabase.rpc("cancelar_pagamento", {
      p_pagamento_id: pg.id,
      p_motivo: `Estorno: venda cancelada (${motivo.trim()})`,
    });
    if (r.error) throw new Error(mensagemDeErro(r.error));
  }
  await cancelarVenda();

  // O que sobrou dos pagamentos estornados pagava outras compras: registra de novo.
  const sobra = Math.round((soma - falta) * 100) / 100;
  if (sobra > 0) {
    const r = await supabase.rpc("registrar_pagamento", {
      p_militar_id: militarId,
      p_valor: sobra,
      p_forma: estornar.at(-1)?.forma ?? "pix",
    });
    if (r.error) throw new Error(mensagemDeErro(r.error));
  }
  return falta;
}

const selectClass =
  "h-10 w-full rounded-md border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function VendasPage() {
  const { data: cfg } = useSuspenseQuery(configuracoesOptions());
  const hoje = hojeNoFuso(cfg.fuso_horario);
  const [de, setDe] = useState(hoje);
  const [ate, setAte] = useState(hoje);
  const [forma, setForma] = useState<FormaPagamento | "">("");
  const [status, setStatus] = useState<"ativa" | "cancelada" | "">("");
  const { data: vendas } = useSuspenseQuery(
    vendasOptions(de, ate < de ? de : ate, cfg.fuso_horario, forma, status),
  );
  const [aberta, setAberta] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const queryClient = useQueryClient();

  const cancelar = useMutation({
    mutationFn: async ({ id, motivo }: { id: string; motivo: string }) => {
      const venda = vendas.find((v) => v.id === id);
      return cancelarVendaComEstorno(id, motivo, venda);
    },
    onSuccess: async (estornado) => {
      setCancelando(null);
      toast.success(
        estornado > 0
          ? `Venda cancelada e estoque reposto. Devolva ${formatBRL(estornado)} ao militar (o pagamento foi estornado).`
          : "Venda cancelada. Estoque reposto.",
      );
      await atualizarMovimento(queryClient);
    },
    onError: (e) => setErro(mensagemDeErro(e)),
  });

  const ativas = vendas.filter((v) => v.status === "ativa");
  const total = somar(ativas.map((v) => v.total));

  return (
    <CantinaLayout active="vendas">
      <Titulo
        rotulo="Movimento"
        titulo="Vendas"
        descricao="Histórico de vendas por período, com itens e cancelamento."
      />
      <div className="mt-8 flex flex-wrap items-center gap-6 border-y py-5">
        <div className="flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-md bg-accent text-primary">
            <ReceiptText />
          </div>
          <div>
            <span className="text-2xl font-semibold tabular-nums">{formatBRL(total)}</span>
            <p className="text-xs text-muted-foreground">
              {ativas.length} venda(s) válidas no período
            </p>
          </div>
        </div>
      </div>
      <div className="my-6 grid gap-3 grid-cols-2 sm:grid-cols-4">
        <label className="grid gap-1 text-xs text-muted-foreground">
          De
          <Input
            type="date"
            value={de}
            max={hoje}
            onChange={(e) => e.target.value && setDe(e.target.value)}
            className="h-10 bg-card"
          />
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">
          Até
          <Input
            type="date"
            value={ate}
            min={de}
            max={hoje}
            onChange={(e) => e.target.value && setAte(e.target.value)}
            className="h-10 bg-card"
          />
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">
          Forma
          <select
            className={selectClass}
            value={forma}
            onChange={(e) => setForma(e.target.value as FormaPagamento | "")}
          >
            <option value="">Todas</option>
            {Object.entries(formasPagamento).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">
          Situação
          <select
            className={selectClass}
            value={status}
            onChange={(e) => setStatus(e.target.value as "ativa" | "cancelada" | "")}
          >
            <option value="">Todas</option>
            <option value="ativa">Válidas</option>
            <option value="cancelada">Canceladas</option>
          </select>
        </label>
      </div>
      <section className="border-t">
        {vendas.length === 0 ? (
          <p className="py-20 text-center text-sm text-muted-foreground">
            Nenhuma venda no período.
          </p>
        ) : (
          vendas.map((v) => {
            const cancelada = v.status === "cancelada";
            const expandida = aberta === v.id;
            return (
              <div key={v.id} className="border-b py-4">
                <button
                  type="button"
                  className="grid w-full grid-cols-[1fr_auto_auto] items-center gap-3 text-left"
                  onClick={() => setAberta(expandida ? null : v.id)}
                  aria-expanded={expandida}
                >
                  <div>
                    <p
                      className={`font-semibold ${cancelada ? "line-through text-muted-foreground" : ""}`}
                    >
                      {v.militares
                        ? `${v.militares.posto_graduacao} ${v.militares.nome_guerra}`
                        : "Avulso"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDataHora(v.created_at, cfg.fuso_horario)} ·{" "}
                      {formasPagamento[v.forma_pagamento as FormaPagamento] ?? v.forma_pagamento}
                      {cancelada ? " · Cancelada" : ""}
                    </p>
                  </div>
                  <span
                    className={`font-semibold tabular-nums ${cancelada ? "line-through text-muted-foreground" : ""}`}
                  >
                    {formatBRL(v.total)}
                  </span>
                  <ChevronDown
                    className={`size-4 transition-transform ${expandida ? "rotate-180" : ""}`}
                  />
                </button>
                {expandida && (
                  <div className="mt-3 rounded-md bg-muted/50 p-3 text-sm">
                    {v.itens_venda.map((i) => (
                      <div key={i.id} className="flex justify-between py-1">
                        <span>
                          {i.quantidade}× {i.produto_nome}{" "}
                          <span className="text-muted-foreground">
                            ({formatBRL(i.preco_unitario)})
                          </span>
                        </span>
                        <span className="tabular-nums">{formatBRL(i.subtotal)}</span>
                      </div>
                    ))}
                    {Number(v.acrescimo) > 0 && (
                      <div className="flex justify-between py-1 text-muted-foreground">
                        <span>Acréscimo fiado</span>
                        <span className="tabular-nums">{formatBRL(v.acrescimo)}</span>
                      </div>
                    )}
                    {cancelada ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Cancelada em{" "}
                        {v.cancelada_em ? formatDataHora(v.cancelada_em, cfg.fuso_horario) : "—"}
                        {v.motivo_cancelamento ? ` · Motivo: ${v.motivo_cancelamento}` : ""}
                      </p>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3 text-destructive"
                        onClick={() => {
                          setErro("");
                          setCancelando(v.id);
                        }}
                      >
                        <Ban /> Cancelar venda
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>
      <CancelarDialog
        key={cancelando ?? "nenhum"}
        aberto={cancelando !== null}
        titulo="Cancelar venda"
        descricao="A venda fica no histórico como cancelada e o estoque é reposto. Se for fiado já pago, o pagamento é estornado automaticamente."
        pendente={cancelar.isPending}
        erro={erro}
        onFechar={() => setCancelando(null)}
        onConfirmar={(motivo) => cancelando && cancelar.mutate({ id: cancelando, motivo })}
      />
    </CantinaLayout>
  );
}
