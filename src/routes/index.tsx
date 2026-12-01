import { createFileRoute } from "@tanstack/react-router";
import { CadastroPage } from "@/features/cadastros/page";
import { cadastrosOptions } from "@/features/cadastros/data";
export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Militares · Gestão de Vendas" },
      { name: "description", content: "Cadastro de militares e contatos da cantina." },
      { property: "og:title", content: "Militares · Gestão de Vendas" },
      { property: "og:description", content: "Cadastro de militares e contatos da cantina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(cadastrosOptions("militares")),
  component: () => <CadastroPage kind="militares" />,
});
