import { createFileRoute } from "@tanstack/react-router";
import { ConfiguracoesPage } from "@/features/vendas/configuracoes";
import { configuracoesOptions } from "@/features/vendas/data";
export const Route = createFileRoute("/configuracoes")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Configurações · Gestão de Vendas" },
      { name: "description", content: "Chave Pix e mensagem de cobrança." },
      { property: "og:title", content: "Configurações · Gestão de Vendas" },
      { property: "og:description", content: "Chave Pix e mensagem de cobrança." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(configuracoesOptions()),
  component: ConfiguracoesPage,
});
