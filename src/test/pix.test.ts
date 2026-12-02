import { describe, expect, it } from "vitest";
import {
  crc16,
  gerarPixCopiaECola,
  gerarTxid,
  limparTexto,
  normalizarChave,
} from "@/features/vendas/pix";

describe("Pix copia e cola", () => {
  it("calcula o CRC16-CCITT padrão", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("monta o BR Code estático com valor, recebedor e CRC válido", () => {
    const payload = gerarPixCopiaECola({
      chave: "cantina@exemplo.com",
      nome: "Cantina do Quartel",
      cidade: "Brasília",
      valor: 12.5,
      txid: "VENDA123",
    });
    expect(payload.startsWith("000201")).toBe(true);
    expect(payload).toContain("0014br.gov.bcb.pix0119cantina@exemplo.com");
    expect(payload).toContain("540512.50");
    expect(payload).toContain("5802BR");
    expect(payload).toContain("5918CANTINA DO QUARTEL");
    expect(payload).toContain("6008BRASILIA");
    expect(payload).toContain("62120508VENDA123");
    const semCrc = payload.slice(0, -4);
    expect(semCrc.endsWith("6304")).toBe(true);
    expect(payload.slice(-4)).toBe(crc16(semCrc));
  });

  it("limita e remove acentos de nome e cidade", () => {
    expect(limparTexto("São João d'Aliança", 15)).toBe("SAO JOAO DALIAN");
  });

  it("normaliza chaves", () => {
    expect(normalizarChave("123.456.789-09")).toBe("12345678909");
    expect(normalizarChave("+55 (61) 99999-8888")).toBe("+5561999998888");
    expect(normalizarChave("(61) 99999-8888")).toBe("+5561999998888");
    expect(normalizarChave("Fulano@Email.com")).toBe("fulano@email.com");
  });

  it("gera txid alfanumérico de até 25 caracteres", () => {
    const txid = gerarTxid();
    expect(txid).toMatch(/^[A-Z0-9]{1,25}$/);
  });
});
