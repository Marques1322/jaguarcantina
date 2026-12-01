import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "@/features/vendas/dashboard";
import { configuracoesOptions, itensPeriodoOptions, saldosOptions, vendasOptions } from "@/features/vendas/data";
import { hojeNoFuso, inicioDoMes } from "@/features/vendas/utils";
export const Route = createFileRoute("/dashboard")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Dashboard · Gestão de Vendas" },
      { name: "description", content: "Resumo de vendas e fiado da cantina." },
      { property: "og:title", content: "Dashboard · Gestão de Vendas" },
      { property: "og:description", content: "Resumo de vendas e fiado da cantina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    const cfg = await context.queryClient.ensureQueryData(configuracoesOptions());
    const hoje = hojeNoFuso(cfg.fuso_horario);
    const mes = inicioDoMes(hoje);
    await Promise.all([
      context.queryClient.ensureQueryData(vendasOptions(hoje, hoje, cfg.fuso_horario, "", "ativa")),
      context.queryClient.ensureQueryData(vendasOptions(mes, hoje, cfg.fuso_horario, "", "ativa")),
      context.queryClient.ensureQueryData(itensPeriodoOptions(mes, hoje, cfg.fuso_horario)),
      context.queryClient.ensureQueryData(saldosOptions()),
    ]);
  },
  component: DashboardPage,
});
