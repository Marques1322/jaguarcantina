import { createFileRoute } from "@tanstack/react-router";
import { FiadoPage } from "@/features/vendas/fiado";
import { configuracoesOptions, fiadoPorMesOptions, saldosOptions } from "@/features/vendas/data";
export const Route = createFileRoute("/fiado")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Fiado · Gestão de Vendas" },
      { name: "description", content: "Saldos a receber, extrato e cobrança." },
      { property: "og:title", content: "Fiado · Gestão de Vendas" },
      { property: "og:description", content: "Saldos a receber, extrato e cobrança." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(saldosOptions()),
      context.queryClient
        .ensureQueryData(configuracoesOptions())
        .then((cfg) => context.queryClient.ensureQueryData(fiadoPorMesOptions(cfg.fuso_horario))),
    ]),
  component: FiadoPage,
});
