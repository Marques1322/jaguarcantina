import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { UsersRound, Package, ShieldCheck, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
export function CantinaLayout({
  children,
  active,
}: {
  children: ReactNode;
  active: "militares" | "produtos";
}) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_1fr]">
      <aside className="bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:h-screen flex flex-col p-5 md:p-7">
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
        <nav className="flex md:flex-col gap-2 mt-4 md:mt-6">
          <Button
            asChild
            variant="ghost"
            className={`justify-start flex-1 md:flex-none h-11 ${active === "militares" ? "bg-sidebar-accent text-sidebar-primary" : "hover:bg-sidebar-accent hover:text-sidebar-foreground"}`}
          >
            <Link to="/">
              <UsersRound />
              Militares
            </Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            className={`justify-start flex-1 md:flex-none h-11 ${active === "produtos" ? "bg-sidebar-accent text-sidebar-primary" : "hover:bg-sidebar-accent hover:text-sidebar-foreground"}`}
          >
            <Link to="/produtos">
              <Package />
              Produtos
            </Link>
          </Button>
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
        <header className="h-16 border-b bg-card px-6 md:px-10 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            Cantina / <span className="text-foreground">Cadastros</span>
          </span>
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="size-2 rounded-full bg-primary" />
            Sem login
          </span>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-8 md:px-10 md:py-10">{children}</main>
      </div>
    </div>
  );
}
