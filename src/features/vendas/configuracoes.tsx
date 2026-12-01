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
import { MENSAGEM_PADRAO, fusos, mensagemDeErro, montarMensagem } from "./utils";

const selectClass =
  "h-10 w-full rounded-md border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function ConfiguracoesPage() {
  const { data: cfg } = useSuspenseQuery(configuracoesOptions());
  const queryClient = useQueryClient();
  const [chave, setChave] = useState(cfg.chave_pix);
  const [mensagem, setMensagem] = useState(cfg.mensagem_cobranca);
  const [fuso, setFuso] = useState(cfg.fuso_horario);
  const [erro, setErro] = useState("");

  const salvar = useMutation({
    mutationFn: async () => {
      if (!mensagem.trim()) throw new Error("Escreva a mensagem de cobrança.");
      const r = await supabase.from("configuracoes").upsert({
        id: 1,
        chave_pix: chave.trim() || null,
        mensagem_cobranca: mensagem.trim(),
        fuso_horario: fuso,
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
        </label>
        <div className="grid gap-2 text-sm font-medium">
          <div className="flex items-center justify-between">
            <label htmlFor="mensagem">Mensagem de cobrança (WhatsApp)</label>
            <Button type="button" variant="ghost" size="sm" onClick={() => setMensagem(MENSAGEM_PADRAO)}>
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
            <code>{"{saldo}"}</code>, <code>{"{chave_pix}"}</code>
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
