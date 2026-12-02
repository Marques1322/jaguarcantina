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
import {
  formasPagamento,
  formatBRL,
  mensagemDeErro,
  parseValor,
  somar,
  type FormaPagamento,
} from "./utils";

type Linha = {
  produto_id: string;
  produto_nome: string;
  estoque: number | null;
  quantidade: number;
  valor: string;
};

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
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [erro, setErro] = useState("");

  const militar = data.militares.find((m) => m.id === militarId) ?? null;
  const produtosFiltrados = useMemo(() => {
    const t = buscaProduto.trim().toLowerCase();
    return t ? data.produtos.filter((p) => p.nome.toLowerCase().includes(t)) : data.produtos;
  }, [buscaProduto, data.produtos]);
  const militaresFiltrados = useMemo(() => {
    const t = buscaMilitar.trim().toLowerCase();
    if (!t) return [];
    return data.militares.filter((m) => m.nome_guerra.toLowerCase().includes(t)).slice(0, 8);
  }, [buscaMilitar, data.militares]);

  const subtotais = linhas.map((l) => (parseValor(l.valor) ?? 0) * l.quantidade);
  const total = somar(subtotais);

  function adicionar(p: (typeof data.produtos)[number]) {
    setErro("");
    setLinhas((atual) => {
      const existe = atual.find((l) => l.produto_id === p.id);
      if (existe)
        return atual.map((l) =>
          l.produto_id === p.id ? { ...l, quantidade: l.quantidade + 1 } : l,
        );
      return [
        ...atual,
        { produto_id: p.id, produto_nome: p.nome, estoque: p.estoque, quantidade: 1, valor: "" },
      ];
    });
  }
  function alterar(id: string, mudanca: Partial<Linha>) {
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
    if (linhas.length === 0) throw new Error("Adicione ao menos um produto.");
    const itens = linhas.map((l) => {
      const preco = parseValor(l.valor);
      if (!preco || preco <= 0) throw new Error(`Informe o valor de "${l.produto_nome}".`);
      if (!Number.isInteger(l.quantidade) || l.quantidade <= 0)
        throw new Error(`Quantidade inválida em "${l.produto_nome}".`);
      if (l.estoque !== null && l.quantidade > l.estoque)
        throw new Error(`Estoque insuficiente de "${l.produto_nome}" (restam ${l.estoque}).`);
      return { produto_id: l.produto_id, quantidade: l.quantidade, preco_unitario: preco };
    });
    if (forma === "fiado" && !militarId) throw new Error("Venda fiado exige um militar.");
    return itens;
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
      return { total: somar(itens.map((i) => i.preco_unitario * i.quantidade)), forma };
    },
    onSuccess: async (res) => {
      toast.success(`Venda registrada: ${formatBRL(res.total)} (${formasPagamento[res.forma]}).`);
      setLinhas([]);
      setMilitarId(null);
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
      <Titulo
        rotulo="Movimento"
        titulo="Caixa"
        descricao="Monte a venda, informe o valor de cada item e escolha a forma de pagamento."
      />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <section>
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
          ) : (
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {produtosFiltrados.map((p) => {
                const esgotado = p.estoque !== null && p.estoque <= 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={esgotado}
                    onClick={() => adicionar(p)}
                    className="rounded-md border bg-card p-4 text-left transition-colors hover:border-primary hover:bg-accent disabled:opacity-50 disabled:hover:bg-card"
                  >
                    <Package className="size-5 text-primary" />
                    <p className="mt-2 font-semibold leading-tight">{p.nome}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {categorias[p.categoria as keyof typeof categorias] ?? p.categoria} ·{" "}
                      {p.estoque === null
                        ? "sem controle"
                        : esgotado
                          ? "esgotado"
                          : `${p.estoque} un.`}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside className="rounded-lg border bg-card p-5 h-fit lg:sticky lg:top-6">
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
                {militaresFiltrados.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full rounded-md border bg-popover shadow-md">
                    {militaresFiltrados.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => escolherMilitar(m.id)}
                        className="block w-full px-3 py-2 text-left text-sm hover:bg-accent"
                      >
                        <strong>{m.nome_guerra}</strong>{" "}
                        <span className="text-muted-foreground">{m.posto_graduacao}</span>
                      </button>
                    ))}
                  </div>
                )}
                {buscaMilitar.trim() && militaresFiltrados.length === 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">Nenhum militar encontrado.</p>
                )}
              </div>
            )}
          </div>

          <div className="mt-5 border-t">
            {linhas.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Toque nos produtos para adicionar.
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
                  <div className="mt-1 grid grid-cols-[auto_1fr_auto] items-center gap-3">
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
                    <label className="relative">
                      <span className="absolute left-2 top-2 text-xs text-muted-foreground">
                        R$
                      </span>
                      <Input
                        aria-label={`Valor unitário de ${l.produto_nome}`}
                        inputMode="decimal"
                        placeholder="0,00"
                        value={l.valor}
                        onChange={(e) => alterar(l.produto_id, { valor: e.target.value })}
                        className="h-8 pl-8 text-right tabular-nums"
                      />
                    </label>
                    <span className="w-20 text-right text-sm tabular-nums">
                      {formatBRL(subtotais[i])}
                    </span>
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

          <div className="mt-5 flex items-end justify-between border-t pt-4">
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
      </div>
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
