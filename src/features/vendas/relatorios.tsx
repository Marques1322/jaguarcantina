import { useState } from "react";
import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CantinaLayout, Titulo } from "@/features/cadastros/layout";
import {
  configuracoesOptions,
  itensPeriodoOptions,
  pagamentosPeriodoOptions,
  saldosOptions,
  vendasOptions,
} from "./data";
import { maisVendidos, totaisPorForma } from "./resumo";
import {
  baixarArquivo,
  formasPagamento,
  formasRecebimento,
  formatBRL,
  formatData,
  formatDataHora,
  gerarCSV,
  hojeNoFuso,
  inicioDoDia,
  inicioDoMes,
  somar,
  type FormaPagamento,
  type FormaRecebimento,
} from "./utils";

const selectClass =
  "h-10 w-full rounded-md border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function RelatoriosPage() {
  const { data: cfg } = useSuspenseQuery(configuracoesOptions());
  const fuso = cfg.fuso_horario;
  const hoje = hojeNoFuso(fuso);
  const [de, setDe] = useState(inicioDoMes(hoje));
  const [ate, setAte] = useState(hoje);
  const [forma, setForma] = useState<FormaPagamento | "">("");
  const fim = ate < de ? de : ate;
  const [vendasQ, pagamentosQ, itensQ, saldosQ] = useSuspenseQueries({
    queries: [
      vendasOptions(de, fim, fuso, forma, "ativa"),
      pagamentosPeriodoOptions(de, fim, fuso),
      itensPeriodoOptions(de, fim, fuso),
      saldosOptions(),
    ],
  });
  const vendas = vendasQ.data;
  const pagamentos = pagamentosQ.data;
  const saldos = saldosQ.data;
  const t = totaisPorForma(vendas);
  const recebido = somar(pagamentos.map((p) => p.valor));
  const produtos = maisVendidos(itensQ.data, 1000);
  const periodo = `${formatData(inicioDoDia(de, fuso), fuso)} a ${formatData(inicioDoDia(fim, fuso), fuso)}`;
  const cliente = (m: { posto_graduacao: string; nome_guerra: string } | null) =>
    m ? `${m.posto_graduacao} ${m.nome_guerra}` : "Avulso";

  function csvVendas() {
    baixarArquivo(
      `vendas_${de}_a_${fim}.csv`,
      gerarCSV([
        ["Data/hora", "Cliente", "Forma", "Itens", "Total (R$)"],
        ...vendas.map((v) => [
          formatDataHora(v.created_at, fuso),
          cliente(v.militares),
          formasPagamento[v.forma_pagamento as FormaPagamento] ?? v.forma_pagamento,
          v.itens_venda.map((i) => `${i.quantidade}x ${i.produto_nome}`).join(", "),
          Number(v.total),
        ]),
      ]),
    );
  }
  function csvFiado() {
    baixarArquivo(
      `fiado_${hoje}.csv`,
      gerarCSV([
        ["Posto/graduação", "Nome de guerra", "Telefone", "Comprado fiado (R$)", "Pago (R$)", "Saldo (R$)"],
        ...saldos.map((s) => [s.posto_graduacao, s.nome_guerra, s.telefone, s.total_fiado, s.total_pago, s.saldo]),
      ]),
    );
  }
  function csvRecebimentos() {
    baixarArquivo(
      `recebimentos_${de}_a_${fim}.csv`,
      gerarCSV([
        ["Data/hora", "Militar", "Forma", "Valor (R$)"],
        ...pagamentos.map((p) => [
          formatDataHora(p.created_at, fuso),
          cliente(p.militares),
          formasRecebimento[p.forma as FormaRecebimento] ?? p.forma,
          Number(p.valor),
        ]),
      ]),
    );
  }

  return (
    <CantinaLayout active="relatorios">
      <Titulo
        rotulo="Gestão"
        titulo="Relatórios"
        descricao={`Período: ${periodo}${forma ? ` · ${formasPagamento[forma]}` : ""}`}
        acao={
          <Button variant="outline" className="h-11 print:hidden" onClick={() => window.print()}>
            <Printer /> Imprimir
          </Button>
        }
      />
      <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-3 print:hidden">
        <label className="grid gap-1 text-xs text-muted-foreground">
          De
          <Input type="date" value={de} max={hoje} onChange={(e) => e.target.value && setDe(e.target.value)} className="h-10 bg-card" />
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">
          Até
          <Input type="date" value={ate} min={de} max={hoje} onChange={(e) => e.target.value && setAte(e.target.value)} className="h-10 bg-card" />
        </label>
        <label className="col-span-2 sm:col-span-1 grid gap-1 text-xs text-muted-foreground">
          Forma de pagamento
          <select className={selectClass} value={forma} onChange={(e) => setForma(e.target.value as FormaPagamento | "")}>
            <option value="">Todas</option>
            {Object.entries(formasPagamento).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="grid gap-4 grid-cols-2 lg:grid-cols-5 border-y py-5">
        {[
          ["Vendas", `${t.quantidade}`],
          ["Total vendido", formatBRL(t.total)],
          ["Dinheiro", formatBRL(t.dinheiro)],
          ["Pix", formatBRL(t.pix)],
          ["Fiado", formatBRL(t.fiado)],
        ].map(([rotulo, valor]) => (
          <div key={rotulo}>
            <p className="text-xs text-muted-foreground">{rotulo}</p>
            <p className="text-xl font-semibold tabular-nums">{valor}</p>
          </div>
        ))}
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Vendas no período</h2>
          <Button variant="outline" size="sm" className="print:hidden" disabled={vendas.length === 0} onClick={csvVendas}>
            <Download /> CSV
          </Button>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Data/hora</th>
                <th className="py-2 pr-3 font-medium">Cliente</th>
                <th className="py-2 pr-3 font-medium">Forma</th>
                <th className="py-2 pr-3 font-medium">Itens</th>
                <th className="py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {vendas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-muted-foreground">
                    Nenhuma venda no período.
                  </td>
                </tr>
              ) : (
                vendas.map((v) => (
                  <tr key={v.id} className="border-b align-top">
                    <td className="py-2 pr-3 whitespace-nowrap tabular-nums">{formatDataHora(v.created_at, fuso)}</td>
                    <td className="py-2 pr-3">{cliente(v.militares)}</td>
                    <td className="py-2 pr-3">{formasPagamento[v.forma_pagamento as FormaPagamento] ?? v.forma_pagamento}</td>
                    <td className="py-2 pr-3 text-muted-foreground">
                      {v.itens_venda.map((i) => `${i.quantidade}× ${i.produto_nome}`).join(", ")}
                    </td>
                    <td className="py-2 text-right tabular-nums">{formatBRL(v.total)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10 grid gap-10 lg:grid-cols-2 print:block">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Recebimentos do fiado · {formatBRL(recebido)}</h2>
            <Button variant="outline" size="sm" className="print:hidden" disabled={pagamentos.length === 0} onClick={csvRecebimentos}>
              <Download /> CSV
            </Button>
          </div>
          <div className="mt-3 border-t">
            {pagamentos.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Nenhum recebimento no período.</p>
            ) : (
              pagamentos.map((p) => (
                <div key={p.id} className="flex justify-between gap-3 border-b py-2 text-sm">
                  <span>
                    {cliente(p.militares)}{" "}
                    <span className="text-muted-foreground">
                      · {formatData(p.created_at, fuso)} · {formasRecebimento[p.forma as FormaRecebimento] ?? p.forma}
                    </span>
                  </span>
                  <span className="tabular-nums">{formatBRL(p.valor)}</span>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="print:mt-8">
          <h2 className="font-semibold">Produtos vendidos no período</h2>
          <div className="mt-3 border-t">
            {produtos.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Nenhum produto vendido.</p>
            ) : (
              produtos.map((p, i) => (
                <div key={p.nome + i} className="flex justify-between border-b py-2 text-sm">
                  <span>{p.nome}</span>
                  <span className="tabular-nums">
                    {p.quantidade} un. · {formatBRL(p.valor)}
                  </span>
                </div>
              ))
            )}
          </div>
          {forma && (
            <p className="mt-2 text-xs text-muted-foreground">
              Produtos consideram todas as formas de pagamento.
            </p>
          )}
        </div>
      </section>

      <section className="mt-10 print:break-before-page">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">
            Consolidação do fiado (posição atual) · {formatBRL(somar(saldos.map((s) => s.saldo)))}
          </h2>
          <Button variant="outline" size="sm" className="print:hidden" disabled={saldos.length === 0} onClick={csvFiado}>
            <Download /> CSV
          </Button>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Militar</th>
                <th className="py-2 pr-3 text-right font-medium">Comprado</th>
                <th className="py-2 pr-3 text-right font-medium">Pago</th>
                <th className="py-2 text-right font-medium">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {saldos.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-muted-foreground">
                    Ninguém devendo.
                  </td>
                </tr>
              ) : (
                saldos.map((s) => (
                  <tr key={s.militar_id} className="border-b">
                    <td className="py-2 pr-3">
                      {s.posto_graduacao} {s.nome_guerra}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatBRL(s.total_fiado)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatBRL(s.total_pago)}</td>
                    <td className="py-2 text-right font-semibold tabular-nums">{formatBRL(s.saldo)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </CantinaLayout>
  );
}
