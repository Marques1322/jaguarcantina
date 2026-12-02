import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, Check, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { formatBRL } from "./utils";

export function PixDialog({
  open,
  onOpenChange,
  payload,
  valor,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payload: string;
  valor: number;
  pending: boolean;
  onConfirm: () => void;
}) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    if (!payload) return;
    QRCode.toDataURL(payload, { margin: 1, width: 280 }).then(setQr, () => setQr(""));
  }, [payload]);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(payload);
      toast.success("Código Pix copiado.");
    } catch {
      toast.error("Não foi possível copiar. Selecione o código e copie manualmente.");
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!pending) onOpenChange(value);
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto max-w-[calc(100%-2rem)] sm:max-w-md">
        <DialogTitle>Pagamento via Pix</DialogTitle>
        <DialogDescription>
          Mostre o QR Code ao cliente. Confirme somente depois de ver o Pix recebido na conta.
        </DialogDescription>
        <div className="grid justify-items-center gap-3">
          <p className="text-3xl font-bold tabular-nums">{formatBRL(valor)}</p>
          {qr ? (
            <img
              src={qr}
              alt="QR Code Pix"
              width={280}
              height={280}
              className="rounded-md border"
            />
          ) : (
            <div className="grid size-[280px] place-items-center rounded-md border">
              <LoaderCircle className="animate-spin text-muted-foreground" />
            </div>
          )}
          <textarea
            readOnly
            aria-label="Pix copia e cola"
            value={payload}
            className="w-full resize-none rounded-md border bg-muted p-2 font-mono text-xs break-all"
            rows={4}
            onFocus={(e) => e.currentTarget.select()}
          />
          <Button variant="outline" className="w-full" onClick={copiar}>
            <Copy />
            Copiar código Pix
          </Button>
        </div>
        <div className="flex justify-end gap-2 border-t pt-4">
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            Voltar
          </Button>
          <Button disabled={pending} onClick={onConfirm}>
            {pending ? <LoaderCircle className="animate-spin" /> : <Check />}
            Pix recebido
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
