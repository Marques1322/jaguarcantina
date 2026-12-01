import { createFileRoute } from "@tanstack/react-router";
import { VendasPage } from "@/features/vendas/historico";
import { configuracoesOptions, vendasOptions } from "@/features/vendas/data";
import { hojeNoFuso } from "@/features/vendas/utils";
export const Route = createFileRoute("/vendas")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Vendas · Gestão de Vendas" },
      { name: "description", content: "Histórico e cancelamento de vendas." },
      { property: "og:title", content: "Vendas · Gestão de Vendas" },
      { property: "og:description", content: "Histórico e cancelamento de vendas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    const cfg = await context.queryClient.ensureQueryData(configuracoesOptions());
    const hoje = hojeNoFuso(cfg.fuso_horario);
    await context.queryClient.ensureQueryData(vendasOptions(hoje, hoje, cfg.fuso_horario, "", ""));
  },
  component: VendasPage,
});
