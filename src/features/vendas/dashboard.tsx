import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarDays, HandCoins, ShoppingCart, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CantinaLayout, Titulo } from "@/features/cadastros/layout";
import { configuracoesOptions, itensPeriodoOptions, saldosOptions, vendasOptions } from "./data";
import { maisVendidos, totaisPorForma } from "./resumo";
import { formatBRL, formatData, hojeNoFuso, inicioDoDia, inicioDoMes, somar } from "./utils";

function Indicador({
  icone,
  titulo,
  valor,
  detalhe,
}: {
  icone: ReactNode;
  titulo: string;
  valor: string;
  detalhe: ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="grid size-8 place-items-center rounded-md bg-accent text-primary">{icone}</span>
        {titulo}
      </div>
      <p className="mt-3 text-3xl font-bold tabular-nums">{valor}</p>
      <div className="mt-2 text-xs text-muted-foreground">{detalhe}</div>
    </div>
  );
}

function Formas({ t }: { t: ReturnType<typeof totaisPorForma> }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      <span>Dinheiro {formatBRL(t.dinheiro)}</span>
      <span>Pix {formatBRL(t.pix)}</span>
      <span>Fiado {formatBRL(t.fiado)}</span>
    </span>
  );
}

export function DashboardPage() {
  const { data: cfg } = useSuspenseQuery(configuracoesOptions());
  const fuso = cfg.fuso_horario;
  const hoje = hojeNoFuso(fuso);
  const mes = inicioDoMes(hoje);
  const [vHoje, vMes, itens, saldos] = useSuspenseQueries({
    queries: [
      vendasOptions(hoje, hoje, fuso, "", "ativa"),
      vendasOptions(mes, hoje, fuso, "", "ativa"),
      itensPeriodoOptions(mes, hoje, fuso),
      saldosOptions(),
    ],
  });
  const tHoje = totaisPorForma(vHoje.data);
  const tMes = totaisPorForma(vMes.data);
  const top = maisVendidos(itens.data);
  const devedores = saldos.data.slice(0, 5);
  const aReceber = somar(saldos.data.map((s) => s.saldo));
  const nomeMes = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${mes}T12:00:00Z`),
  );

  return (
    <CantinaLayout active="dashboard">
      <Titulo
        rotulo="Início"
        titulo="Dashboard"
        descricao={`Resumo da cantina · hoje é ${formatData(inicioDoDia(hoje, fuso), fuso)}.`}
        acao={
          <Button asChild className="h-11">
            <Link to="/caixa">
              <ShoppingCart /> Nova venda
            </Link>
          </Button>
        }
      />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Indicador
          icone={<Sun className="size-4" />}
          titulo={`Hoje · ${tHoje.quantidade} venda(s)`}
          valor={formatBRL(tHoje.total)}
          detalhe={<Formas t={tHoje} />}
        />
        <Indicador
          icone={<CalendarDays className="size-4" />}
          titulo={`Mês (${nomeMes}) · ${tMes.quantidade} venda(s)`}
          valor={formatBRL(tMes.total)}
          detalhe={<Formas t={tMes} />}
        />
        <Indicador
          icone={<HandCoins className="size-4" />}
          titulo="Total a receber (fiado)"
          valor={formatBRL(aReceber)}
          detalhe={`${saldos.data.length} militar(es) com saldo`}
        />
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Maiores devedores</h2>
            <Link to="/fiado" className="text-sm text-primary hover:underline">
              Ver fiado
            </Link>
          </div>
          <div className="mt-3 border-t">
            {devedores.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">Ninguém devendo.</p>
            ) : (
              devedores.map((d) => (
                <div key={d.militar_id} className="flex justify-between border-b py-3 text-sm">
                  <span>
                    <strong>{d.nome_guerra}</strong>{" "}
                    <span className="text-muted-foreground">{d.posto_graduacao}</span>
                  </span>
                  <span className="font-semibold tabular-nums text-destructive">{formatBRL(d.saldo)}</span>
                </div>
              ))
            )}
          </div>
        </section>
        <section>
          <h2 className="font-semibold">Produtos mais vendidos no mês</h2>
          <div className="mt-3 border-t">
            {top.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma venda no mês.</p>
            ) : (
              top.map((p, i) => (
                <div key={p.nome + i} className="flex justify-between border-b py-3 text-sm">
                  <span>
                    <span className="mr-2 text-muted-foreground">{i + 1}.</span>
                    {p.nome}
                  </span>
                  <span className="tabular-nums">
                    {p.quantidade} un. · <span className="text-muted-foreground">{formatBRL(p.valor)}</span>
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </CantinaLayout>
  );
}
