import { describe, expect, it } from "vitest";
import { mesDaData, nomeDoMes, saldosPorMes } from "@/features/vendas/fiado-mes";

const fuso = "America/Boa_Vista";

describe("fiado por mês", () => {
  it("usa o mês no fuso da cantina", () => {
    // 1º/12 às 02:00 UTC ainda é 30/11 em Boa Vista (UTC-4).
    expect(mesDaData("2026-12-01T02:00:00Z", fuso)).toBe("2026-11");
    expect(mesDaData("2026-12-01T05:00:00Z", fuso)).toBe("2026-12");
    expect(nomeDoMes("2026-11")).toBe("novembro/2026");
  });

  it("separa o saldo por mês", () => {
    const r = saldosPorMes(
      [
        { militar_id: "a", total: 21, created_at: "2026-11-30T16:00:00Z" },
        { militar_id: "a", total: 7, created_at: "2026-12-02T16:00:00Z" },
      ],
      [],
      fuso,
    );
    expect(Object.fromEntries(r.get("a")!)).toEqual({ "2026-11": 21, "2026-12": 7 });
  });

  it("pagamento quita primeiro o mês mais antigo", () => {
    const r = saldosPorMes(
      [
        { militar_id: "a", total: 7, created_at: "2026-12-02T16:00:00Z" },
        { militar_id: "a", total: 21, created_at: "2026-11-30T16:00:00Z" },
        { militar_id: "b", total: 5, created_at: "2026-11-10T16:00:00Z" },
      ],
      [
        { militar_id: "a", valor: 25 },
        { militar_id: "b", valor: 5 },
      ],
      fuso,
    );
    expect(Object.fromEntries(r.get("a")!)).toEqual({ "2026-12": 3 });
    expect(r.has("b")).toBe(false);
  });

  it("não erra com centavos", () => {
    const r = saldosPorMes(
      [{ militar_id: "a", total: 0.3, created_at: "2026-11-01T16:00:00Z" }],
      [
        { militar_id: "a", valor: 0.1 },
        { militar_id: "a", valor: 0.2 },
      ],
      fuso,
    );
    expect(r.has("a")).toBe(false);
  });
});
