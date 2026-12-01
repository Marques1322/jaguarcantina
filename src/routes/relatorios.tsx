import { createFileRoute } from "@tanstack/react-router";
import { RelatoriosPage } from "@/features/vendas/relatorios";
import { configuracoesOptions } from "@/features/vendas/data";
export const Route = createFileRoute("/relatorios")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Relatórios · Gestão de Vendas" },
      { name: "description", content: "Relatórios de vendas, recebimentos e fiado." },
      { property: "og:title", content: "Relatórios · Gestão de Vendas" },
      { property: "og:description", content: "Relatórios de vendas, recebimentos e fiado." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(configuracoesOptions()),
  component: RelatoriosPage,
});
