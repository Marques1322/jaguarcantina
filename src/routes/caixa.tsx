import { createFileRoute } from "@tanstack/react-router";
import { CaixaPage } from "@/features/vendas/caixa";
import { caixaOptions, configuracoesOptions } from "@/features/vendas/data";
export const Route = createFileRoute("/caixa")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Caixa · Gestão de Vendas" },
      { name: "description", content: "Registro de vendas da cantina." },
      { property: "og:title", content: "Caixa · Gestão de Vendas" },
      { property: "og:description", content: "Registro de vendas da cantina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(caixaOptions()),
      context.queryClient.ensureQueryData(configuracoesOptions()),
    ]),
  component: CaixaPage,
});
