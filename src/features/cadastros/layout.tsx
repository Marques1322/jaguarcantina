import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  UsersRound,
  Package,
  ShieldCheck,
  ArrowUpRight,
  LayoutDashboard,
  ShoppingCart,
  ReceiptText,
  HandCoins,
  FileBarChart,
  Settings,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export type Secao =
  | "dashboard"
  | "caixa"
  | "vendas"
  | "fiado"
  | "militares"
  | "produtos"
  | "relatorios"
  | "configuracoes";

type Rota =
  | "/"
  | "/produtos"
  | "/dashboard"
  | "/caixa"
  | "/vendas"
  | "/fiado"
  | "/relatorios"
  | "/configuracoes";

const menu: { id: Secao; to: Rota; label: string; icon: ReactNode; grupo: string }[] = [
  { id: "dashboard", to: "/dashboard", label: "Dashboard", icon: <LayoutDashboard />, grupo: "Início" },
  { id: "caixa", to: "/caixa", label: "Caixa", icon: <ShoppingCart />, grupo: "Movimento" },
  { id: "vendas", to: "/vendas", label: "Vendas", icon: <ReceiptText />, grupo: "Movimento" },
  { id: "fiado", to: "/fiado", label: "Fiado", icon: <HandCoins />, grupo: "Movimento" },
  { id: "militares", to: "/", label: "Militares", icon: <UsersRound />, grupo: "Cadastros" },
  { id: "produtos", to: "/produtos", label: "Produtos", icon: <Package />, grupo: "Cadastros" },
  { id: "relatorios", to: "/relatorios", label: "Relatórios", icon: <FileBarChart />, grupo: "Gestão" },
  { id: "configuracoes", to: "/configuracoes", label: "Configurações", icon: <Settings />, grupo: "Gestão" },
];

export function CantinaLayout({ children, active }: { children: ReactNode; active: Secao }) {
  const atual = menu.find((m) => m.id === active);
  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_1fr] print:block">
      <aside className="bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:h-screen flex flex-col p-5 md:p-7 md:overflow-y-auto print:hidden">
        <Link to="/" className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
            <ShieldCheck size={24} />
          </span>
          <span className="font-bold text-lg leading-tight">
            Gestão
            <br className="hidden md:block" /> de Vendas
          </span>
        </Link>
        <div className="mt-8 hidden md:block text-xs uppercase text-sidebar-foreground/50">
          Cantina · Quartel
        </div>
        <nav className="flex md:flex-col gap-2 mt-4 md:mt-6 overflow-x-auto md:overflow-visible -mx-1 px-1 pb-1 md:pb-0">
          {menu.map((item) => (
            <Button
              key={item.id}
              asChild
              variant="ghost"
              className={`justify-start shrink-0 md:shrink h-11 ${active === item.id ? "bg-sidebar-accent text-sidebar-primary" : "hover:bg-sidebar-accent hover:text-sidebar-foreground"}`}
            >
              <Link to={item.to}>
                {item.icon}
                {item.label}
              </Link>
            </Button>
          ))}
        </nav>
        <div className="mt-auto hidden md:block border-t border-sidebar-border pt-5 text-xs text-sidebar-foreground/60">
          <span className="flex items-center gap-2">
            <ArrowUpRight size={14} />
            Acesso público
          </span>
          <span className="block mt-2">Cantina em dia.</span>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="h-16 border-b bg-card px-6 md:px-10 flex items-center justify-between print:hidden">
          <span className="text-sm text-muted-foreground">
            Cantina / {atual?.grupo ?? "Cadastros"} /{" "}
            <span className="text-foreground">{atual?.label}</span>
          </span>
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="size-2 rounded-full bg-primary" />
            Sem login
          </span>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-8 md:px-10 md:py-10 print:max-w-none print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}

/** Cabeçalho padrão das páginas. */
export function Titulo({
  rotulo,
  titulo,
  descricao,
  acao,
}: {
  rotulo: string;
  titulo: string;
  descricao: string;
  acao?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs uppercase font-semibold text-primary mb-2">{rotulo}</p>
        <h1 className="text-3xl font-bold">{titulo}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{descricao}</p>
      </div>
      {acao}
    </div>
  );
}
