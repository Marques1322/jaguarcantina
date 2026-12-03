import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Check, LoaderCircle } from "lucide-react";
import { ZodError } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { militarSchema, postos } from "@/features/cadastros/schema";

const selectClass =
  "h-10 w-full rounded-md border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

function erroAmigavel(e: unknown) {
  if (e instanceof ZodError) return e.issues[0]?.message ?? "Confira os dados.";
  const msg = e && typeof e === "object" && "message" in e ? String(e.message) : "";
  if (msg.includes("telefone") && msg.includes("null"))
    return "Por enquanto o telefone é obrigatório. Informe com DDD.";
  return msg || "Não foi possível cadastrar. Tente novamente.";
}

/** Cadastro rápido de militar direto do caixa (ex.: militar de outra OM). */
export function CadastroRapidoMilitar({
  nomeInicial,
  onFechar,
  onCadastrado,
}: {
  nomeInicial: string;
  onFechar: () => void;
  onCadastrado: (id: string) => Promise<void> | void;
}) {
  const [erro, setErro] = useState("");
  const salvar = useMutation({
    mutationFn: async (form: FormData) => {
      const values = militarSchema.parse({
        posto_graduacao: form.get("posto_graduacao"),
        nome_guerra: String(form.get("nome_guerra") ?? "").toUpperCase(),
        nome_completo: String(form.get("nome_completo") ?? "").toUpperCase() || null,
        telefone: String(form.get("telefone") ?? ""),
        pelotao_secao: form.get("pelotao_secao") || null,
        ativo: true,
      });
      const r = await supabase.from("militares").insert(values).select("id").single();
      if (r.error) throw r.error;
      return r.data.id;
    },
    onSuccess: async (id) => {
      await onCadastrado(id);
    },
    onError: (e) => setErro(erroAmigavel(e)),
  });

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro("");
    salvar.mutate(new FormData(e.currentTarget));
  }

  return (
    <Dialog open onOpenChange={(v) => !v && !salvar.isPending && onFechar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto max-w-[calc(100%-2rem)] sm:max-w-md">
        <DialogTitle>Cadastrar militar</DialogTitle>
        <DialogDescription>
          Cadastro rápido para vender agora, inclusive fiado. Depois dá para completar em Militares.
        </DialogDescription>
        <form onSubmit={enviar} className="grid gap-4">
          <label className="grid gap-2 text-sm font-medium">
            Posto / graduação
            <select name="posto_graduacao" className={selectClass} defaultValue="Soldado">
              {postos.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Nome de guerra
            <Input
              name="nome_guerra"
              defaultValue={nomeInicial.toUpperCase()}
              autoFocus
              className="uppercase"
            />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Nome completo (opcional)
            <Input name="nome_completo" className="uppercase" />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            Telefone com DDD (para cobrar no WhatsApp)
            <Input name="telefone" inputMode="tel" placeholder="95 99999-9999" />
          </label>
          <label className="grid gap-2 text-sm font-medium">
            OM / pelotão (opcional)
            <Input name="pelotao_secao" placeholder="Ex.: de fora, 2ª Cia..." />
          </label>
          {erro && (
            <p role="alert" className="text-sm text-destructive">
              {erro}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={salvar.isPending} onClick={onFechar}>
              Voltar
            </Button>
            <Button type="submit" disabled={salvar.isPending}>
              {salvar.isPending ? <LoaderCircle className="animate-spin" /> : <Check />}
              Cadastrar e usar na venda
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
