import { useMemo, useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  Check,
  LoaderCircle,
  Minus,
  Package,
  Plus,
  QrCode,
  Search,
  ShoppingCart,
  Trash2,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { CantinaLayout, Titulo } from "@/features/cadastros/layout";
import { categorias } from "@/features/cadastros/schema";
import { atualizarMovimento, caixaOptions, configuracoesOptions } from "./data";
import { gerarPixCopiaECola, gerarTxid } from "./pix";
import { PixDialog } from "./pix-dialog";
import { CadastroRapidoMilitar } from "./cadastro-rapido";
import { montarItensVenda, type LinhaCaixa } from "./validacao-caixa";
import {
  formasPagamento,
  formatBRL,
  mensagemDeErro,
  parseValor,
  somar,
  type FormaPagamento,
} from "./utils";

export function CaixaPage() {
  const { data } = useSuspenseQuery(caixaOptions());
  const { data: cfg } = useSuspenseQuery(configuracoesOptions());
  const [pix, setPix] = useState<{ payload: string; valor: number } | null>(null);
  const pixConfigurado = Boolean(cfg.chave_pix && cfg.nome_recebedor && cfg.cidade_recebedor);
  const queryClient = useQueryClient();
  const [buscaProduto, setBuscaProduto] = useState("");
  const [buscaMilitar, setBuscaMilitar] = useState("");
  const [militarId, setMilitarId] = useState<string | null>(null);
  const [forma, setForma] = useState<FormaPagamento>("dinheiro");
  const [linhas, setLinhas] = useState<LinhaCaixa[]>([]);
  const [erro, setErro] = useState("");
  const [cadastrando, setCadastrando] = useState<string | null>(null);

  const militar = data.militares.find((m) => m.id === militarId) ?? null;
  const produtosFiltrados = useMemo(() => {
    const t = buscaProduto.trim().toLowerCase();
    return t ? data.produtos.filter((p) => p.nome.toLowerCase().includes(t)) : data.produtos;
  }, [buscaProduto, data.produtos]);
  const militaresFiltrados = useMemo(() => {
    const t = buscaMilitar.trim().toLowerCase();
    if (!t) return [];
    return data.militares
      .filter((m) => `${m.posto_graduacao} ${m.nome_guerra}`.toLowerCase().includes(t))
      .slice(0, 8);
  }, [buscaMilitar, data.militares]);

  const subtotais = linhas.map((l) => (parseValor(l.valor) ?? 0) * l.quantidade);
  const acrescimo = forma === "fiado" ? cfg.acrescimo_fiado : 0;
  const total = somar([...subtotais, acrescimo]);

  function adicionar(p: (typeof data.produtos)[number]) {
    setErro("");
    setLinhas((atual) => {
      const existe = atual.find((l) => l.produto_id === p.id);
      if (p.estoque !== null && (existe?.quantidade ?? 0) >= p.estoque) return atual;
      if (existe)
        return atual.map((l) =>
          l.produto_id === p.id ? { ...l, quantidade: l.quantidade + 1 } : l,
        );
      return [
        ...atual,
        {
          produto_id: p.id,
          produto_nome: p.nome,
          estoque: p.estoque,
          quantidade: 1,
          valor: p.preco != null ? Number(p.preco).toFixed(2).replace(".", ",") : "",
        },
      ];
    });
  }
  function alterar(id: string, mudanca: Partial<LinhaCaixa>) {
    setLinhas((atual) => atual.map((l) => (l.produto_id === id ? { ...l, ...mudanca } : l)));
  }
  function remover(id: string) {
    setLinhas((atual) => atual.filter((l) => l.produto_id !== id));
  }
  function escolherMilitar(id: string | null) {
    setMilitarId(id);
    setBuscaMilitar("");
    if (!id && forma === "fiado") setForma("dinheiro");
  }

  function montarItens() {
    return montarItensVenda(linhas, forma, militar?.id ?? null);
  }

  function aoFinalizar() {
    setErro("");
    if (forma !== "pix") return finalizar.mutate();
    try {
      const itens = montarItens();
      if (!pixConfigurado)
        throw new Error("Configure a chave Pix, o nome e a cidade do recebedor em Configurações.");
      const valor = somar(itens.map((i) => i.preco_unitario * i.quantidade));
      const payload = gerarPixCopiaECola({
        chave: cfg.chave_pix,
        nome: cfg.nome_recebedor,
        cidade: cfg.cidade_recebedor,
        valor,
        txid: gerarTxid(),
      });
      setPix({ payload, valor });
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  const finalizar = useMutation({
    mutationFn: async () => {
      const itens = montarItens();
      const r = await supabase.rpc("registrar_venda", {
        p_forma: forma,
        p_itens: itens,
        ...(militarId ? { p_militar_id: militarId } : {}),
      });
      if (r.error) throw new Error(mensagemDeErro(r.error));
      const extra = forma === "fiado" ? cfg.acrescimo_fiado : 0;
      return { total: somar([...itens.map((i) => i.preco_unitario * i.quantidade), extra]), forma };
    },
    onSuccess: async (res) => {
      toast.success(`Venda registrada: ${formatBRL(res.total)} (${formasPagamento[res.forma]}).`);
      setLinhas([]);
      setMilitarId(null);
      setBuscaMilitar("");
      setBuscaProduto("");
      setForma("dinheiro");
      setErro("");
      setPix(null);
      await atualizarMovimento(queryClient);
    },
    onError: (e) => {
      setPix(null);
      setErro(mensagemDeErro(e));
    },
  });

  return (
    <CantinaLayout active="caixa">
      <Titulo rotulo="Movimento" titulo="Caixa" descricao="Vendas da cantina" />
      <fieldset
        disabled={finalizar.isPending}
        className="mt-8 grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_400px]"
      >
        <section className="min-w-0">
          <label className="relative block">
            <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
            <Input
              aria-label="Buscar produto"
              placeholder="Buscar produto..."
              value={buscaProduto}
              onChange={(e) => setBuscaProduto(e.target.value)}
              className="h-10 bg-card pl-10"
            />
          </label>
          {data.produtos.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              Nenhum produto ativo. Cadastre produtos para vender.
            </p>
          ) : produtosFiltrados.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              Nenhum produto encontrado.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {produtosFiltrados.map((p) => {
                const esgotado = p.estoque !== null && p.estoque <= 0;
                return (
                  <Button
                    key={p.id}
                    type="button"
                    variant="outline"
                    disabled={
                      esgotado ||
                      (p.estoque !== null &&
                        (linhas.find((l) => l.produto_id === p.id)?.quantidade ?? 0) >= p.estoque)
                    }
                    onClick={() => adicionar(p)}
                    className="h-auto min-h-28 min-w-0 flex-col items-start justify-start gap-0 whitespace-normal bg-card p-4 text-left hover:border-primary"
                  >
                    <Package className="size-5 text-primary" />
                    <p className="mt-2 font-semibold leading-tight">{p.nome}</p>
                    {p.preco != null && (
                      <p className="mt-1 text-base font-bold tabular-nums text-primary">
                        {formatBRL(p.preco)}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {categorias[p.categoria as keyof typeof categorias] ?? p.categoria} ·{" "}
                      {p.estoque === null
                        ? "sem controle"
                        : esgotado
                          ? "esgotado"
                          : `${p.estoque} un.`}
                    </p>
                  </Button>
                );
              })}
            </div>
          )}
        </section>

        <aside className="min-w-0 rounded-lg border bg-card p-4 sm:p-5 h-fit lg:sticky lg:top-6">
          <h2 className="flex items-center gap-2 font-semibold">
            <ShoppingCart className="size-5 text-primary" /> Venda atual
          </h2>

          <div className="mt-4">
            <p className="text-xs uppercase text-muted-foreground mb-2">Cliente</p>
            {militar ? (
              <div className="flex items-center justify-between gap-2 rounded-md bg-accent px-3 py-2">
                <span className="flex items-center gap-2 text-sm">
                  <UserRound className="size-4 text-primary" />
                  <strong>{militar.nome_guerra}</strong>
                  <span className="text-muted-foreground">{militar.posto_graduacao}</span>
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Trocar para cliente avulso"
                  onClick={() => escolherMilitar(null)}
                >
                  <X />
                </Button>
              </div>
            ) : (
              <div className="relative">
                <Input
                  aria-label="Buscar militar"
                  placeholder="Avulso — ou busque o militar..."
                  value={buscaMilitar}
                  onChange={(e) => setBuscaMilitar(e.target.value)}
                  className="h-10"
                />
                {buscaMilitar.trim() && (
                  <div className="absolute z-10 mt-1 w-full rounded-md border bg-popover shadow-md">
                    {militaresFiltrados.map((m) => (
                      <Button
                        key={m.id}
                        type="button"
                        variant="ghost"
                        onClick={() => escolherMilitar(m.id)}
                        className="h-auto w-full justify-start whitespace-normal px-3 py-2 text-left text-sm"
                      >
                        <strong>{m.nome_guerra}</strong>{" "}
                        <span className="text-muted-foreground">{m.posto_graduacao}</span>
                      </Button>
                    ))}
                    {militaresFiltrados.length === 0 && (
                      <p className="px-3 pt-2 text-xs text-muted-foreground">
                        Nenhum militar encontrado.
                      </p>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setCadastrando(buscaMilitar.trim())}
                      className="h-auto w-full justify-start whitespace-normal border-t px-3 py-2 text-left text-sm text-primary"
                    >
                      <UserPlus /> Cadastrar “{buscaMilitar.trim()}” como novo militar
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-5 border-t">
            {linhas.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Nenhum item na venda.
              </p>
            ) : (
              linhas.map((l, i) => (
                <div key={l.produto_id} className="border-b py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm">{l.produto_nome}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Remover ${l.produto_nome}`}
                      onClick={() => remover(l.produto_id)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                  <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8"
                        aria-label="Diminuir quantidade"
                        disabled={l.quantidade <= 1}
                        onClick={() => alterar(l.produto_id, { quantidade: l.quantidade - 1 })}
                      >
                        <Minus />
                      </Button>
                      <span className="w-8 text-center tabular-nums">{l.quantidade}</span>
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8"
                        aria-label="Aumentar quantidade"
                        disabled={l.estoque !== null && l.quantidade >= l.estoque}
                        onClick={() => alterar(l.produto_id, { quantidade: l.quantidade + 1 })}
                      >
                        <Plus />
                      </Button>
                    </div>
                    <span className="w-24 text-right text-sm tabular-nums">
                      {formatBRL(subtotais[i])}
                    </span>
                    <label className="relative col-span-2">
                      <span className="mb-1 block text-xs text-muted-foreground">
                        Valor unitário
                      </span>
                      <span className="absolute left-3 bottom-3 text-xs text-muted-foreground">
                        R$
                      </span>
                      <Input
                        aria-label={`Valor unitário de ${l.produto_nome}`}
                        inputMode="decimal"
                        placeholder="0,00"
                        value={l.valor}
                        onChange={(e) => alterar(l.produto_id, { valor: e.target.value })}
                        className="h-10 pl-9 text-right tabular-nums"
                      />
                    </label>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-4">
            <p className="text-xs uppercase text-muted-foreground mb-2">Pagamento</p>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(formasPagamento) as FormaPagamento[]).map((f) => (
                <Button
                  key={f}
                  type="button"
                  variant={forma === f ? "default" : "outline"}
                  aria-pressed={forma === f}
                  disabled={f === "fiado" && !militar}
                  title={f === "fiado" && !militar ? "Selecione um militar para vender fiado" : ""}
                  onClick={() => setForma(f)}
                >
                  {formasPagamento[f]}
                </Button>
              ))}
            </div>
            {!militar && (
              <p className="mt-2 text-xs text-muted-foreground">
                Cliente avulso: somente dinheiro ou Pix.
              </p>
            )}
            {forma === "pix" && !pixConfigurado && (
              <p className="mt-2 text-xs text-destructive">
                Pix sem configuração: preencha chave, nome e cidade em Configurações.
              </p>
            )}
          </div>

          {acrescimo > 0 && (
            <div className="mt-5 flex items-center justify-between border-t pt-3 text-sm">
              <span className="text-muted-foreground">Acréscimo fiado</span>
              <span className="tabular-nums">+ {formatBRL(acrescimo)}</span>
            </div>
          )}
          <div
            className={`flex items-end justify-between pt-4 ${acrescimo > 0 ? "mt-2" : "mt-5 border-t"}`}
          >
            <span className="text-sm text-muted-foreground">Total</span>
            <span className="text-3xl font-bold tabular-nums">{formatBRL(total)}</span>
          </div>
          {erro && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {erro}
            </p>
          )}
          <Button
            className="mt-4 h-12 w-full text-base"
            disabled={finalizar.isPending || linhas.length === 0}
            onClick={aoFinalizar}
          >
            {finalizar.isPending ? (
              <LoaderCircle className="animate-spin" />
            ) : forma === "pix" ? (
              <QrCode />
            ) : (
              <Check />
            )}
            {forma === "pix" ? "Gerar QR Code Pix" : "Finalizar venda"}
          </Button>
        </aside>
      </fieldset>
      {cadastrando !== null && (
        <CadastroRapidoMilitar
          nomeInicial={cadastrando}
          onFechar={() => setCadastrando(null)}
          onCadastrado={async (id) => {
            await queryClient.refetchQueries({ queryKey: caixaOptions().queryKey });
            void queryClient.invalidateQueries({ queryKey: ["cadastros"] });
            escolherMilitar(id);
            setCadastrando(null);
            toast.success("Militar cadastrado e selecionado. Fiado liberado.");
          }}
        />
      )}
      <PixDialog
        open={pix !== null}
        onOpenChange={(aberto) => !aberto && setPix(null)}
        payload={pix?.payload ?? ""}
        valor={pix?.valor ?? 0}
        pending={finalizar.isPending}
        onConfirm={() => finalizar.mutate()}
      />
    </CantinaLayout>
  );
}
