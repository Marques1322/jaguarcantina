import { createFileRoute } from "@tanstack/react-router";
import { CadastroPage } from "@/features/cadastros/page";
import { cadastrosOptions } from "@/features/cadastros/data";
export const Route = createFileRoute("/produtos")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Produtos · Gestão de Vendas" },
      { name: "description", content: "Produtos e estoque da cantina do quartel." },
      { property: "og:title", content: "Produtos · Gestão de Vendas" },
      { property: "og:description", content: "Produtos e estoque da cantina do quartel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(cadastrosOptions("produtos")),
  component: () => <CadastroPage kind="produtos" />,
});
