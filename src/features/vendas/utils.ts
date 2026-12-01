export const formasPagamento = { dinheiro: "Dinheiro", pix: "Pix", fiado: "Fiado" } as const;
export type FormaPagamento = keyof typeof formasPagamento;
export const formasRecebimento = { dinheiro: "Dinheiro", pix: "Pix" } as const;
export type FormaRecebimento = keyof typeof formasRecebimento;

export const FUSO_PADRAO = "America/Manaus";
export const MENSAGEM_PADRAO =
  "Olá, {posto} {nome_guerra}! Seu saldo na cantina está em {saldo}. Para pagar via Pix, use a chave: {chave_pix}. Obrigado!";
export const fusos = [
  "America/Manaus",
  "America/Boa_Vista",
  "America/Porto_Velho",
  "America/Rio_Branco",
  "America/Cuiaba",
  "America/Campo_Grande",
  "America/Belem",
  "America/Fortaleza",
  "America/Recife",
  "America/Sao_Paulo",
  "America/Noronha",
];

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatBRL = (v: number | string | null | undefined) => brl.format(Number(v ?? 0));

/** Aceita "3,50", "3.50", "R$ 1.234,56". Retorna null quando vazio ou inválido. */
export function parseValor(texto: string): number | null {
  const limpo = texto.trim().replace(/\s|R\$/g, "");
  if (!limpo) return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  if (!/^\d+(\.\d+)?$/.test(normal)) return null;
  return Math.round(Number(normal) * 100) / 100;
}

/** Soma valores monetários sem erro de ponto flutuante. */
export const somar = (valores: (number | string | null | undefined)[]) =>
  valores.reduce<number>((acc, v) => acc + Math.round(Number(v ?? 0) * 100), 0) / 100;

export function formatData(iso: string, fuso = FUSO_PADRAO) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: fuso,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(iso));
}

export function formatDataHora(iso: string, fuso = FUSO_PADRAO) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: fuso,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Dia (AAAA-MM-DD) no fuso da cantina. */
export function hojeNoFuso(fuso = FUSO_PADRAO, agora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
}

function offsetMinutos(fuso: string, data: Date) {
  const nome =
    new Intl.DateTimeFormat("en-US", { timeZone: fuso, timeZoneName: "longOffset" })
      .formatToParts(data)
      .find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const m = nome.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!m) return 0;
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

/** Instante (ISO, UTC) em que começa o dia AAAA-MM-DD no fuso informado. */
export function inicioDoDia(dia: string, fuso = FUSO_PADRAO) {
  const [a = 1970, m = 1, d = 1] = dia.split("-").map(Number);
  const utc = Date.UTC(a, m - 1, d);
  return new Date(utc - offsetMinutos(fuso, new Date(utc)) * 60000).toISOString();
}

export function somarDias(dia: string, n: number) {
  const [a = 1970, m = 1, d = 1] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

export const inicioDoMes = (dia: string) => `${dia.slice(0, 8)}01`;

/** Intervalo [inicio, fim) cobrindo os dias de..até inclusive. */
export function intervalo(de: string, ate: string, fuso = FUSO_PADRAO) {
  return { inicio: inicioDoDia(de, fuso), fim: inicioDoDia(somarDias(ate, 1), fuso) };
}

export function montarMensagem(
  modelo: string,
  dados: { posto: string; nome_guerra: string; saldo: number; chave_pix: string },
) {
  return modelo
    .replaceAll("{posto}", dados.posto)
    .replaceAll("{nome_guerra}", dados.nome_guerra)
    .replaceAll("{saldo}", formatBRL(dados.saldo))
    .replaceAll("{chave_pix}", dados.chave_pix || "(chave Pix não configurada)");
}

export function linkWhatsApp(telefone: string, mensagem: string) {
  const digitos = telefone.replace(/\D/g, "");
  const numero = digitos.length > 11 && digitos.startsWith("55") ? digitos : `55${digitos}`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

/** CSV com ";" (padrão do Excel em português) e BOM para manter acentos. */
export function gerarCSV(linhas: (string | number | null | undefined)[][]) {
  const campo = (v: string | number | null | undefined) => {
    const s = typeof v === "number" ? v.toFixed(2).replace(".", ",") : (v ?? "");
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + linhas.map((l) => l.map(campo).join(";")).join("\r\n");
}

export function baixarArquivo(nome: string, conteudo: string, tipo = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function mensagemDeErro(e: unknown, padrao = "Não foi possível concluir. Tente novamente.") {
  if (e && typeof e === "object" && "message" in e && typeof e.message === "string" && e.message)
    return e.message;
  return padrao;
}
