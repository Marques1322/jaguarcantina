// Gera o "Pix copia e cola" (BR Code estático) conforme o Manual de Padrões para
// Iniciação do Pix do Banco Central: campos EMV no formato ID + tamanho + valor,
// terminando com o CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF).

function campo(id: string, valor: string) {
  return `${id}${String(valor.length).padStart(2, "0")}${valor}`;
}

/** Remove acentos e caracteres fora do conjunto aceito pelos bancos. */
export function limparTexto(texto: string, max: number) {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9 .-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase()
    .slice(0, max);
}

export function crc16(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Normaliza a chave: telefone ganha +55, CPF/CNPJ ficam só com dígitos. */
export function normalizarChave(chave: string) {
  const c = chave.trim();
  if (c.includes("@")) return c.toLowerCase();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c))
    return c.toLowerCase();
  if (c.startsWith("+")) return "+" + c.replace(/\D/g, "");
  const digitos = c.replace(/\D/g, "");
  // Telefone com DDD digitado sem +55 (com formatação como parênteses ou traço).
  if (/[()]/.test(c) && (digitos.length === 10 || digitos.length === 11)) return `+55${digitos}`;
  return digitos || c;
}

export function gerarTxid() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return "CANT" + Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export function gerarPixCopiaECola({
  chave,
  nome,
  cidade,
  valor,
  txid,
}: {
  chave: string;
  nome: string;
  cidade: string;
  valor: number;
  txid: string;
}) {
  const conta = campo("00", "br.gov.bcb.pix") + campo("01", normalizarChave(chave));
  const semCrc =
    campo("00", "01") +
    campo("26", conta) +
    campo("52", "0000") +
    campo("53", "986") +
    campo("54", valor.toFixed(2)) +
    campo("58", "BR") +
    campo("59", limparTexto(nome, 25) || "CANTINA") +
    campo("60", limparTexto(cidade, 15) || "BRASIL") +
    campo("62", campo("05", txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***")) +
    "6304";
  return semCrc + crc16(semCrc);
}
