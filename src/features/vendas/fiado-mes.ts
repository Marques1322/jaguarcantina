/**
 * Separa o saldo do fiado por mês da compra. Os pagamentos quitam primeiro as compras
 * mais antigas, então o que sobra em aberto de cada mês é o que ainda falta cobrar dele.
 */

export type VendaFiado = { militar_id: string; total: number; created_at: string };
export type PagamentoFiado = { militar_id: string; valor: number };

const centavos = (v: number) => Math.round(Number(v) * 100);

/** "2026-11" no fuso da cantina. */
export function mesDaData(iso: string, fuso: string) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date(iso));
  const ano = partes.find((p) => p.type === "year")?.value;
  const mes = partes.find((p) => p.type === "month")?.value;
  return `${ano}-${mes}`;
}

const NOMES_MES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "2026-11" → "novembro/2026". */
export function nomeDoMes(mes: string) {
  const [ano, m] = mes.split("-");
  return `${NOMES_MES[Number(m) - 1] ?? m}/${ano}`;
}

/** Saldo em aberto por militar e por mês: Map<militar_id, Map<mes, valor>>. */
export function saldosPorMes(vendas: VendaFiado[], pagamentos: PagamentoFiado[], fuso: string) {
  const pago = new Map<string, number>();
  for (const p of pagamentos)
    pago.set(p.militar_id, (pago.get(p.militar_id) ?? 0) + centavos(p.valor));

  const ordenadas = [...vendas].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const resultado = new Map<string, Map<string, number>>();
  for (const v of ordenadas) {
    const disponivel = pago.get(v.militar_id) ?? 0;
    const total = centavos(v.total);
    const usado = Math.min(disponivel, total);
    pago.set(v.militar_id, disponivel - usado);
    const aberto = total - usado;
    if (aberto <= 0) continue;
    const mes = mesDaData(v.created_at, fuso);
    const porMes = resultado.get(v.militar_id) ?? new Map<string, number>();
    porMes.set(mes, (porMes.get(mes) ?? 0) + aberto);
    resultado.set(v.militar_id, porMes);
  }
  const emReais = new Map<string, Map<string, number>>();
  for (const [id, porMes] of resultado)
    emReais.set(id, new Map([...porMes].map(([mes, c]) => [mes, c / 100])));
  return emReais;
}
