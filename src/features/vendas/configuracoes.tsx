import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Check, LoaderCircle, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { CantinaLayout, Titulo } from "@/features/cadastros/layout";
import { configuracoesOptions } from "./data";
import { MENSAGEM_PADRAO, fusos, mensagemDeErro, montarMensagem, parseValor } from "./utils";
import { limparTexto } from "./pix";

const selectClass =
  "h-10 w-full rounded-md border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function ConfiguracoesPage() {
  const { data: cfg } = useSuspenseQuery(configuracoesOptions());
  const queryClient = useQueryClient();
  const [chave, setChave] = useState(cfg.chave_pix);
  const [nome, setNome] = useState(cfg.nome_recebedor);
  const [cidade, setCidade] = useState(cfg.cidade_recebedor);
  const [mensagem, setMensagem] = useState(cfg.mensagem_cobranca);
  const [fuso, setFuso] = useState(cfg.fuso_horario);
  const [acrescimo, setAcrescimo] = useState(cfg.acrescimo_fiado.toFixed(2).replace(".", ","));
  const [erro, setErro] = useState("");

  const salvar = useMutation({
    mutationFn: async () => {
      if (!mensagem.trim()) throw new Error("Escreva a mensagem de cobrança.");
      const nomeLimpo = limparTexto(nome, 25);
      const cidadeLimpa = limparTexto(cidade, 15);
      if (chave.trim() && (!nomeLimpo || !cidadeLimpa))
        throw new Error("Para gerar o QR Code Pix, informe também o nome e a cidade do recebedor.");
      const extra = acrescimo.trim() === "" ? 0 : parseValor(acrescimo);
      if (extra === null || !Number.isFinite(extra) || extra < 0)
        throw new Error("Informe um acréscimo do fiado válido (ex.: 1,00 ou 0).");
      const r = await supabase.from("configuracoes").upsert({
        id: 1,
        chave_pix: chave.trim() || null,
        nome_recebedor: nomeLimpo || null,
        cidade_recebedor: cidadeLimpa || null,
        mensagem_cobranca: mensagem.trim(),
        fuso_horario: fuso,
        acrescimo_fiado: Math.round(extra * 100) / 100,
      });
      if (r.error) throw new Error("Não foi possível salvar. Tente novamente.");
    },
    onSuccess: async () => {
      toast.success("Configurações salvas.");
      await queryClient.invalidateQueries();
    },
    onError: (e) => setErro(mensagemDeErro(e)),
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    salvar.mutate();
  }

  const exemplo = montarMensagem(mensagem, {
    posto: "Cabo",
    nome_guerra: "Silva",
    saldo: 27.5,
    chave_pix: chave.trim(),
  });

  return (
    <CantinaLayout active="configuracoes">
      <Titulo
        rotulo="Gestão"
        titulo="Configurações"
        descricao="Chave Pix, mensagem de cobrança e fuso horário da cantina."
      />
      <form onSubmit={enviar} className="mt-8 grid max-w-2xl gap-6">
        <label className="grid gap-2 text-sm font-medium">
          Chave Pix da cantina
          <Input
            value={chave}
            onChange={(e) => setChave(e.target.value)}
            placeholder="CPF, telefone, e-mail ou chave aleatória"
            className="h-10 bg-card"
          />
          <span className="text-xs font-normal text-muted-foreground">
            Telefone no formato +55 DDD número (ex.: +5561999998888).
          </span>
        </label>
        <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
          <label className="grid gap-2 text-sm font-medium">
            Nome do recebedor (QR Code Pix)
            <Input
              value={nome}
              maxLength={25}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Como está na conta Pix"
              className="h-10 bg-card"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Cidade
            <Input
              value={cidade}
              maxLength={15}
              onChange={(e) => setCidade(e.target.value)}
              className="h-10 bg-card"
            />
          </label>
        </div>
        <label className="grid gap-2 text-sm font-medium sm:max-w-xs">
          Acréscimo nas vendas fiado (R$)
          <Input
            value={acrescimo}
            inputMode="decimal"
            onChange={(e) => setAcrescimo(e.target.value)}
            placeholder="1,00"
            className="h-10 bg-card"
          />
          <span className="text-xs font-normal text-muted-foreground">
            Somado uma vez ao total de cada venda fiado. Use 0 para não cobrar.
          </span>
        </label>
        <div className="grid gap-2 text-sm font-medium">
          <div className="flex items-center justify-between">
            <label htmlFor="mensagem">Mensagem de cobrança (WhatsApp)</label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setMensagem(MENSAGEM_PADRAO)}
            >
              <RotateCcw /> Padrão
            </Button>
          </div>
          <Textarea
            id="mensagem"
            rows={5}
            value={mensagem}
            onChange={(e) => setMensagem(e.target.value)}
            className="bg-card"
          />
          <p className="text-xs font-normal text-muted-foreground">
            Campos disponíveis: <code>{"{posto}"}</code>, <code>{"{nome_guerra}"}</code>,{" "}
            <code>{"{saldo}"}</code>, <code>{"{chave_pix}"}</code>. O Pix copia e cola com o valor
            exato da dívida (identificado como FIADO + nome de guerra) é anexado automaticamente no
            final.
          </p>
        </div>
        <div className="rounded-md border bg-muted/40 p-4 text-sm">
          <p className="mb-2 text-xs uppercase text-muted-foreground">Exemplo</p>
          <p className="whitespace-pre-wrap">{exemplo}</p>
        </div>
        <label className="grid gap-2 text-sm font-medium">
          Fuso horário (define o “hoje” e o “mês” nos relatórios)
          <select className={selectClass} value={fuso} onChange={(e) => setFuso(e.target.value)}>
            {fusos.map((f) => (
              <option key={f} value={f}>
                {f.replace("America/", "").replace("_", " ")}
              </option>
            ))}
          </select>
        </label>
        {erro && (
          <p role="alert" className="text-sm text-destructive">
            {erro}
          </p>
        )}
        <div>
          <Button type="submit" className="h-11" disabled={salvar.isPending}>
            {salvar.isPending ? <LoaderCircle className="animate-spin" /> : <Check />}
            Salvar configurações
          </Button>
        </div>
      </form>
    </CantinaLayout>
  );
}
