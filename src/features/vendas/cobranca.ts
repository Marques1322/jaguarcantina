import type { Configuracoes, Saldo } from "./data";
import { gerarPixCopiaECola } from "./pix";
import { formatBRL, montarMensagem, parseValor } from "./utils";

/** Identificador do Pix (txid) que aparece no comprovante de muitos bancos: FIADO + nome de guerra. */
export function txidFiado(nomeGuerra: string) {
  const nome = nomeGuerra
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return ("FIADO" + nome).slice(0, 25);
}

/** Pix copia e cola com o valor exato da dívida, ou null se o Pix não estiver configurado. */
export function pixDaDivida(s: Pick<Saldo, "nome_guerra" | "saldo">, cfg: Configuracoes) {
  if (!cfg.chave_pix || !cfg.nome_recebedor || !cfg.cidade_recebedor || s.saldo <= 0) return null;
  return gerarPixCopiaECola({
    chave: cfg.chave_pix,
    nome: cfg.nome_recebedor,
    cidade: cfg.cidade_recebedor,
    valor: s.saldo,
    txid: txidFiado(s.nome_guerra),
  });
}

/** Texto da cobrança: mensagem configurada + Pix copia e cola com o valor da dívida. */
export function textoCobranca(
  s: Pick<Saldo, "posto_graduacao" | "nome_guerra" | "saldo">,
  cfg: Configuracoes,
  referencia?: string,
) {
  const base = montarMensagem(cfg.mensagem_cobranca, {
    posto: s.posto_graduacao,
    nome_guerra: s.nome_guerra,
    saldo: s.saldo,
    chave_pix: cfg.chave_pix,
  });
  const mensagem = referencia ? `${base}\n\nReferente ao fiado de ${referencia}.` : base;
  const pix = pixDaDivida(s, cfg);
  if (!pix) return mensagem;
  return `${mensagem}\n\nPix copia e cola (já com o valor de ${formatBRL(s.saldo)}):\n${pix}`;
}

/**
 * Busca pelo valor (ex.: "21", "21,00", "R$ 21"): diz se algum dos valores do militar
 * (saldo total ou de algum mês) é exatamente o digitado. Retorna null se o termo não é valor.
 */
export function combinaValor(valores: number[], termo: string) {
  const valor = parseValor(termo);
  if (valor === null || valor <= 0) return null;
  const alvo = Math.round(valor * 100);
  return valores.some((v) => Math.round(v * 100) === alvo);
}

/** Busca sem acentos por nome de guerra ou nome completo. */
export function combinaBusca(
  s: Pick<Saldo, "nome_guerra" | "nome_completo" | "posto_graduacao">,
  termo: string,
) {
  const norm = (v: string) => v.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const t = norm(termo.trim());
  if (!t) return true;
  return [s.nome_guerra, s.nome_completo ?? "", `${s.posto_graduacao} ${s.nome_guerra}`].some((v) =>
    norm(v).includes(t),
  );
}
