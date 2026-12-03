import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  HandCoins,
  LoaderCircle,
  MessageCircle,
  Search,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { CantinaLayout, Titulo } from "@/features/cadastros/layout";
import {
  atualizarMovimento,
  configuracoesOptions,
  extratoOptions,
  fiadoPorMesOptions,
  saldosOptions,
  type Configuracoes,
  type Saldo,
} from "./data";
import { CancelarDialog } from "./cancelar";
import {
  formasRecebimento,
  formatBRL,
  formatDataHora,
  linkWhatsApp,
  mensagemDeErro,
  parseValor,
  somar,
  type FormaRecebimento,
} from "./utils";
import { combinaBusca, combinaValor, pixDaDivida, textoCobranca } from "./cobranca";
import { nomeDoMes } from "./fiado-mes";

function cobranca(s: Saldo, cfg: Configuracoes, referencia?: string) {
  if (!s.telefone) return null;
  return linkWhatsApp(s.telefone, textoCobranca(s, cfg, referencia));
}

const mesCurto = (mes: string) => {
  const [nome = "", ano = ""] = nomeDoMes(mes).split("/");
  return `${nome.slice(0, 3)}/${ano.slice(2)}`;
};

export function FiadoPage() {
  const { data: todosSaldos } = useSuspenseQuery(saldosOptions());
  const { data: cfg } = useSuspenseQuery(configuracoesOptions());
  const { data: porMes } = useSuspenseQuery(fiadoPorMesOptions(cfg.fuso_horario));
  const [mes, setMes] = useState("todos");
  const [busca, setBusca] = useState("");

  // Abas: um mês por compra em aberto, do mais recente para o mais antigo.
  const totaisMes = new Map<string, number>();
  for (const meses of Object.values(porMes))
    for (const [m, v] of Object.entries(meses)) totaisMes.set(m, (totaisMes.get(m) ?? 0) + v);
  const abas = [...totaisMes.keys()].sort().reverse();
  const mesAtivo = mes !== "todos" && totaisMes.has(mes) ? mes : "todos";
  const referencia = mesAtivo === "todos" ? undefined : nomeDoMes(mesAtivo);
  const saldos =
    mesAtivo === "todos"
      ? todosSaldos
      : todosSaldos
          .map((s) => ({ ...s, saldo: porMes[s.militar_id]?.[mesAtivo] ?? 0 }))
          .filter((s) => s.saldo > 0)
          .sort((a, b) => b.saldo - a.saldo);
  const [extrato, setExtrato] = useState<Saldo | null>(null);
  const [sequencia, setSequencia] = useState<number | null>(null);
  const [quitando, setQuitando] = useState<Saldo | null>(null);
  const queryClient = useQueryClient();

  const quitar = useMutation({
    mutationFn: async ({ s, forma }: { s: Saldo; forma: FormaRecebimento }) => {
      const r = await supabase.rpc("registrar_pagamento", {
        p_militar_id: s.militar_id,
        p_valor: s.saldo,
        p_forma: forma,
      });
      if (r.error) throw new Error(mensagemDeErro(r.error));
    },
    onSuccess: async (_, { s, forma }) => {
      toast.success(`${s.nome_guerra} quitou ${formatBRL(s.saldo)} (${formasRecebimento[forma]}).`);
      setQuitando(null);
      await atualizarMovimento(queryClient);
    },
    onError: (e) => toast.error(mensagemDeErro(e)),
  });

  // Busca por valor (ex.: Pix de R$ 21 sem comprovante) ou por nome.
  const totalDe = new Map(todosSaldos.map((s) => [s.militar_id, s.saldo]));
  const porValor = parseValor(busca) !== null;
  const lista = saldos.filter((s) => {
    const valores = [
      s.saldo,
      totalDe.get(s.militar_id) ?? 0,
      ...Object.values(porMes[s.militar_id] ?? {}),
    ];
    return combinaValor(valores, busca) ?? combinaBusca(s, busca);
  });
  const total = somar(saldos.map((s) => s.saldo));
  const atualSeq = sequencia !== null ? saldos[sequencia] : undefined;

  return (
    <CantinaLayout active="fiado">
      <Titulo
        rotulo="Movimento"
        titulo="Fiado"
        descricao="Saldos a receber, extrato, pagamentos e cobrança pelo WhatsApp."
        acao={
          <Button className="h-11" disabled={saldos.length === 0} onClick={() => setSequencia(0)}>
            <Send /> Cobrar em sequência
          </Button>
        }
      />
      <div className="mt-8 flex items-center gap-3 border-y py-5">
        <div className="grid size-11 place-items-center rounded-md bg-accent text-primary">
          <HandCoins />
        </div>
        <div>
          <span className="text-2xl font-semibold tabular-nums">{formatBRL(total)}</span>
          <p className="text-xs text-muted-foreground">
            a receber{referencia ? ` de ${referencia}` : ""} · {saldos.length} militar(es) com saldo
          </p>
        </div>
      </div>
      {abas.length > 0 && (
        <div role="tablist" aria-label="Mês do fiado" className="mt-4 flex flex-wrap gap-2">
          {["todos", ...abas].map((m) => {
            const ativo = m === mesAtivo;
            const valor = m === "todos" ? somar(todosSaldos.map((s) => s.saldo)) : totaisMes.get(m);
            return (
              <Button
                key={m}
                role="tab"
                aria-selected={ativo}
                variant={ativo ? "default" : "outline"}
                className="h-auto flex-col items-start gap-0 px-4 py-2"
                onClick={() => {
                  setMes(m);
                  setSequencia(null);
                }}
              >
                <span className="text-sm font-semibold capitalize">
                  {m === "todos" ? "Todos" : nomeDoMes(m)}
                </span>
                <span
                  className={`text-xs tabular-nums ${ativo ? "opacity-90" : "text-muted-foreground"}`}
                >
                  {formatBRL(valor ?? 0)}
                </span>
              </Button>
            );
          })}
        </div>
      )}
      {!cfg.chave_pix && (
        <p className="mt-4 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
          A chave Pix ainda não foi configurada. Defina em Configurações para ela aparecer na
          mensagem de cobrança.
        </p>
      )}
      {cfg.chave_pix && (!cfg.nome_recebedor || !cfg.cidade_recebedor) && (
        <p className="mt-4 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
          Preencha nome e cidade do recebedor em Configurações para a cobrança levar o Pix copia e
          cola com o valor exato.
        </p>
      )}
      <label className="relative my-6 block">
        <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
        <Input
          aria-label="Buscar militar"
          placeholder="Buscar por nome ou pelo valor (ex.: 21,00)..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="h-10 bg-card pl-10"
        />
      </label>
      {porValor && lista.length > 0 && (
        <p className="mb-3 text-sm text-muted-foreground">
          {lista.length === 1 ? "1 militar deve" : `${lista.length} militares devem`} exatamente{" "}
          <strong className="text-foreground">{formatBRL(parseValor(busca) ?? 0)}</strong> (no total
          ou em algum mês).
        </p>
      )}
      <section className="border-t">
        {lista.length === 0 ? (
          <p className="py-20 text-center text-sm text-muted-foreground">
            {saldos.length === 0
              ? "Ninguém devendo. Cantina em dia!"
              : porValor
                ? `Ninguém deve exatamente ${formatBRL(parseValor(busca) ?? 0)}${referencia ? ` em ${referencia}. Veja também na aba Todos.` : "."}`
                : "Nenhum resultado."}
          </p>
        ) : (
          lista.map((s) => (
            <div
              key={s.militar_id}
              className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_140px_auto] items-center gap-3 border-b py-4"
            >
              <div>
                <p className="font-semibold">{s.nome_guerra}</p>
                {s.nome_completo && (
                  <p className="text-sm text-muted-foreground">{s.nome_completo}</p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  {s.posto_graduacao} · {s.telefone || "sem telefone"}
                </p>
                {mesAtivo === "todos" && Object.keys(porMes[s.militar_id] ?? {}).length > 1 && (
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                    {Object.entries(porMes[s.militar_id] ?? {})
                      .sort(([a], [b]) => a.localeCompare(b))
                      .map(([m, v]) => `${mesCurto(m)} ${formatBRL(v)}`)
                      .join(" · ")}
                  </p>
                )}
                <p className="md:hidden mt-1 font-semibold tabular-nums text-destructive">
                  {formatBRL(s.saldo)}
                </p>
              </div>
              <span className="hidden md:block text-right font-semibold tabular-nums text-destructive">
                {formatBRL(s.saldo)}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setExtrato(s)}>
                  <FileText /> <span className="hidden sm:inline">Extrato</span>
                </Button>
                {s.telefone ? (
                  <Button asChild size="sm">
                    <a
                      href={cobranca(s, cfg, referencia) ?? undefined}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle /> <span className="hidden sm:inline">Cobrar</span>
                    </a>
                  </Button>
                ) : (
                  <Button size="sm" disabled title="Militar sem telefone cadastrado">
                    <MessageCircle /> <span className="hidden sm:inline">Sem telefone</span>
                  </Button>
                )}
                <Button
                  size="sm"
                  aria-label={`Dar baixa: ${s.nome_guerra} pagou`}
                  title="Pagou: dar baixa e tirar da lista"
                  className="bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-600/40"
                  onClick={() => setQuitando(s)}
                >
                  <Check className="stroke-[3]" />
                  <span className="hidden sm:inline">Pagou</span>
                </Button>
              </div>
            </div>
          ))
        )}
      </section>

      {extrato && <ExtratoDialog saldo={extrato} cfg={cfg} onFechar={() => setExtrato(null)} />}

      <Dialog
        open={quitando !== null}
        onOpenChange={(v) => !v && !quitar.isPending && setQuitando(null)}
      >
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-sm">
          <DialogTitle>Dar baixa no fiado</DialogTitle>
          <DialogDescription>
            {quitando && (
              <>
                {quitando.posto_graduacao} {quitando.nome_guerra} pagou{" "}
                <strong className="text-foreground tabular-nums">
                  {formatBRL(quitando.saldo)}
                </strong>
                {referencia ? ` de ${referencia}` : ""}? O pagamento fica no extrato e ele sai da
                lista. Como ele pagou?
              </>
            )}
          </DialogDescription>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(formasRecebimento) as FormaRecebimento[]).map((f) => (
              <Button
                key={f}
                className={`h-11 ${f === "pix" ? "bg-emerald-600 text-white hover:bg-emerald-700" : ""}`}
                variant={f === "pix" ? "default" : "outline"}
                disabled={quitar.isPending}
                onClick={() => quitando && quitar.mutate({ s: quitando, forma: f })}
              >
                {quitar.isPending && quitar.variables?.forma === f ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <Check />
                )}
                {formasRecebimento[f]}
              </Button>
            ))}
          </div>
          <Button variant="ghost" disabled={quitar.isPending} onClick={() => setQuitando(null)}>
            Voltar
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={sequencia !== null} onOpenChange={(v) => !v && setSequencia(null)}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md">
          <DialogTitle>Cobrança em sequência</DialogTitle>
          <DialogDescription>
            Abra o WhatsApp de cada devedor e avance para o próximo.
          </DialogDescription>
          {atualSeq && sequencia !== null && (
            <div className="grid gap-4">
              <p className="text-xs text-muted-foreground">
                {sequencia + 1} de {saldos.length}
              </p>
              <div className="rounded-md bg-accent p-4">
                <p className="font-semibold">
                  {atualSeq.posto_graduacao} {atualSeq.nome_guerra}
                </p>
                {atualSeq.nome_completo && (
                  <p className="text-sm text-muted-foreground">{atualSeq.nome_completo}</p>
                )}
                <p className="mt-1 text-2xl font-bold tabular-nums">{formatBRL(atualSeq.saldo)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {atualSeq.telefone || "Sem telefone: cobre pessoalmente e clique em Pular."}
                </p>
              </div>
              <Button asChild className="h-11" disabled={!atualSeq.telefone}>
                <a
                  href={cobranca(atualSeq, cfg, referencia) ?? undefined}
                  aria-disabled={!atualSeq.telefone}
                  className={atualSeq.telefone ? "" : "pointer-events-none opacity-50"}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() =>
                    setTimeout(
                      () => setSequencia((i) => (i !== null && i + 1 < saldos.length ? i + 1 : i)),
                      400,
                    )
                  }
                >
                  <MessageCircle /> Abrir WhatsApp e ir para o próximo
                </a>
              </Button>
              <div className="flex justify-between">
                <Button
                  variant="outline"
                  disabled={sequencia === 0}
                  onClick={() => setSequencia(sequencia - 1)}
                >
                  <ChevronLeft /> Anterior
                </Button>
                <Button
                  variant="outline"
                  disabled={sequencia + 1 >= saldos.length}
                  onClick={() => setSequencia(sequencia + 1)}
                >
                  Pular <ChevronRight />
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </CantinaLayout>
  );
}

function ExtratoDialog({
  saldo,
  cfg,
  onFechar,
}: {
  saldo: Saldo;
  cfg: Configuracoes;
  onFechar: () => void;
}) {
  const queryClient = useQueryClient();
  const { data: movimentos, isLoading, error } = useQuery(extratoOptions(saldo.militar_id));
  const { data: saldos } = useSuspenseQuery(saldosOptions());
  const atual = saldos.find((s) => s.militar_id === saldo.militar_id)?.saldo ?? 0;
  const [valor, setValor] = useState("");
  const [forma, setForma] = useState<FormaRecebimento>("dinheiro");
  const [erro, setErro] = useState("");
  const [cancelando, setCancelando] = useState<string | null>(null);
  const [erroCancel, setErroCancel] = useState("");

  const pixTotal = pixDaDivida({ nome_guerra: saldo.nome_guerra, saldo: atual }, cfg);

  const pagar = useMutation({
    mutationFn: async (rapido?: { valor: number; forma: FormaRecebimento }) => {
      const v = rapido ? rapido.valor : parseValor(valor);
      if (!v || v <= 0) throw new Error("Informe um valor positivo.");
      if (v > atual) throw new Error(`O valor é maior que o saldo devedor (${formatBRL(atual)}).`);
      const r = await supabase.rpc("registrar_pagamento", {
        p_militar_id: saldo.militar_id,
        p_valor: v,
        p_forma: rapido ? rapido.forma : forma,
      });
      if (r.error) throw new Error(mensagemDeErro(r.error));
      return v;
    },
    onSuccess: async (v) => {
      toast.success(`Pagamento de ${formatBRL(v)} registrado.`);
      setValor("");
      await atualizarMovimento(queryClient);
    },
    onError: (e) => setErro(mensagemDeErro(e)),
  });

  const cancelar = useMutation({
    mutationFn: async ({ id, motivo }: { id: string; motivo: string }) => {
      const r = await supabase.rpc("cancelar_pagamento", { p_pagamento_id: id, p_motivo: motivo });
      if (r.error) throw new Error(mensagemDeErro(r.error));
    },
    onSuccess: async () => {
      setCancelando(null);
      toast.success("Pagamento cancelado.");
      await atualizarMovimento(queryClient);
    },
    onError: (e) => setErroCancel(mensagemDeErro(e)),
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    pagar.mutate(undefined);
  }

  return (
    <>
      <Dialog open onOpenChange={(v) => !v && !pagar.isPending && onFechar()}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto max-w-[calc(100%-2rem)] sm:max-w-lg">
          <DialogTitle>
            Extrato · {saldo.posto_graduacao} {saldo.nome_guerra}
          </DialogTitle>
          <DialogDescription>
            {saldo.nome_completo && (
              <>
                {saldo.nome_completo}
                <br />
              </>
            )}
            Saldo devedor atual:{" "}
            <strong className="text-foreground tabular-nums">{formatBRL(atual)}</strong>
          </DialogDescription>

          {atual > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                className="h-11"
                disabled={pagar.isPending}
                onClick={() => {
                  setErro("");
                  if (
                    window.confirm(
                      `Confirmar que ${saldo.nome_guerra} pagou ${formatBRL(atual)} via Pix? O saldo será zerado.`,
                    )
                  )
                    pagar.mutate({ valor: atual, forma: "pix" });
                }}
              >
                {pagar.isPending ? <LoaderCircle className="animate-spin" /> : <Check />}
                Recebi Pix de {formatBRL(atual)}
              </Button>
              <Button
                variant="outline"
                className="h-11"
                disabled={!pixTotal}
                title={pixTotal ? undefined : "Configure o Pix em Configurações"}
                onClick={async () => {
                  if (!pixTotal) return;
                  try {
                    await navigator.clipboard.writeText(pixTotal);
                    toast.success("Pix copia e cola copiado.");
                  } catch {
                    toast.error("Não foi possível copiar.");
                  }
                }}
              >
                <Copy /> Copiar Pix do valor
              </Button>
            </div>
          )}

          {atual > 0 && (
            <form onSubmit={enviar} className="grid gap-3 rounded-md border p-4">
              <p className="text-sm font-semibold">Registrar outro valor (pagamento parcial)</p>
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <label className="relative">
                  <span className="absolute left-3 top-2.5 text-sm text-muted-foreground">R$</span>
                  <Input
                    aria-label="Valor do pagamento"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    className="h-10 pl-10 tabular-nums"
                  />
                </label>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10"
                  onClick={() => setValor(atual.toFixed(2).replace(".", ","))}
                >
                  Tudo
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(formasRecebimento) as FormaRecebimento[]).map((f) => (
                  <Button
                    key={f}
                    type="button"
                    variant={forma === f ? "default" : "outline"}
                    onClick={() => setForma(f)}
                  >
                    {formasRecebimento[f]}
                  </Button>
                ))}
              </div>
              {erro && (
                <p role="alert" className="text-sm text-destructive">
                  {erro}
                </p>
              )}
              <Button type="submit" disabled={pagar.isPending || !valor.trim()}>
                {pagar.isPending ? <LoaderCircle className="animate-spin" /> : <Check />}
                Confirmar pagamento
              </Button>
            </form>
          )}

          <div className="flex gap-2">
            {saldo.telefone ? (
              <Button asChild variant="outline" className="flex-1">
                <a
                  href={cobranca({ ...saldo, saldo: atual }, cfg) ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle /> Cobrar no WhatsApp
                </a>
              </Button>
            ) : (
              <Button variant="outline" className="flex-1" disabled>
                <MessageCircle /> Sem telefone cadastrado
              </Button>
            )}
          </div>

          <div className="border-t">
            {isLoading ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Carregando...</p>
            ) : error ? (
              <p className="py-6 text-center text-sm text-destructive">{error.message}</p>
            ) : !movimentos || movimentos.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Sem movimentos.</p>
            ) : (
              movimentos.map((m) => (
                <div
                  key={`${m.tipo}-${m.id}`}
                  className="grid grid-cols-[1fr_auto] gap-2 border-b py-3"
                >
                  <div className={m.cancelado ? "text-muted-foreground" : ""}>
                    <p className={`text-sm font-medium ${m.cancelado ? "line-through" : ""}`}>
                      {m.tipo === "venda"
                        ? "Compra fiado"
                        : `Pagamento (${formasRecebimento[m.forma as FormaRecebimento] ?? m.forma})`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDataHora(m.data, cfg.fuso_horario)}
                      {m.tipo === "venda" && m.descricao ? ` · ${m.descricao}` : ""}
                    </p>
                    {m.cancelado && (
                      <p className="text-xs">Cancelado{m.motivo ? ` · ${m.motivo}` : ""}</p>
                    )}
                    {m.tipo === "pagamento" && !m.cancelado && (
                      <button
                        type="button"
                        className="mt-1 inline-flex items-center gap-1 text-xs text-destructive hover:underline"
                        onClick={() => {
                          setErroCancel("");
                          setCancelando(m.id);
                        }}
                      >
                        <Ban className="size-3" /> Cancelar pagamento
                      </button>
                    )}
                  </div>
                  <span
                    className={`text-sm font-semibold tabular-nums ${m.cancelado ? "line-through text-muted-foreground" : m.tipo === "venda" ? "text-destructive" : "text-primary"}`}
                  >
                    {m.tipo === "venda" ? "+" : "−"} {formatBRL(m.valor)}
                  </span>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
      <CancelarDialog
        key={cancelando ?? "nenhum"}
        aberto={cancelando !== null}
        titulo="Cancelar pagamento"
        descricao="O pagamento fica no extrato como cancelado e o valor volta ao saldo devedor."
        pendente={cancelar.isPending}
        erro={erroCancel}
        onFechar={() => setCancelando(null)}
        onConfirmar={(motivo) => cancelando && cancelar.mutate({ id: cancelando, motivo })}
      />
    </>
  );
}
