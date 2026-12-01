import { useState, type FormEvent } from "react";
import { Ban, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

/** Diálogo de cancelamento com motivo obrigatório. */
export function CancelarDialog({
  aberto,
  titulo,
  descricao,
  pendente,
  erro,
  onFechar,
  onConfirmar,
}: {
  aberto: boolean;
  titulo: string;
  descricao: string;
  pendente: boolean;
  erro: string;
  onFechar: () => void;
  onConfirmar: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState("");
  function enviar(e: FormEvent) {
    e.preventDefault();
    if (motivo.trim()) onConfirmar(motivo.trim());
  }
  return (
    <Dialog
      open={aberto}
      onOpenChange={(v) => {
        if (!v && !pendente) {
          setMotivo("");
          onFechar();
        }
      }}
    >
      <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md">
        <DialogTitle>{titulo}</DialogTitle>
        <DialogDescription>{descricao}</DialogDescription>
        <form onSubmit={enviar} className="grid gap-4">
          <label className="grid gap-2 text-sm font-medium">
            Motivo do cancelamento
            <Textarea
              required
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex.: lançado em duplicidade"
            />
          </label>
          {erro && (
            <p role="alert" className="text-sm text-destructive">
              {erro}
            </p>
          )}
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={pendente}
              onClick={() => {
                setMotivo("");
                onFechar();
              }}
            >
              Voltar
            </Button>
            <Button type="submit" variant="destructive" disabled={pendente || !motivo.trim()}>
              {pendente ? <LoaderCircle className="animate-spin" /> : <Ban />}
              Confirmar cancelamento
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
