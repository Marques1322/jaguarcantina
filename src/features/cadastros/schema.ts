import { z } from "zod";
export const postos = [
  "Soldado",
  "Cabo",
  "3º Sargento",
  "2º Sargento",
  "1º Sargento",
  "Subtenente",
  "Aspirante",
  "2º Tenente",
  "1º Tenente",
  "Capitão",
  "Major",
  "Tenente-coronel",
  "Coronel",
];
export const categorias = {
  salgado: "Salgado",
  baguete: "Baguete",
  refrigerante: "Refrigerante",
  outros: "Outros",
};
export const militarSchema = z.object({
  posto_graduacao: z.string().trim().min(1, "Informe o posto."),
  nome_guerra: z.string().trim().min(1, "Informe o nome de guerra."),
  nome_completo: z.string().trim().nullable(),
  telefone: z
    .string()
    .nullable()
    .transform((v) => (v ?? "").replace(/\D/g, "") || null)
    .pipe(
      z
        .string()
        .regex(/^\d{10,11}$/, "Informe o telefone com DDD ou deixe em branco.")
        .nullable(),
    ),
  pelotao_secao: z.string().trim().nullable(),
  ativo: z.boolean(),
});
export const produtoSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome do produto."),
  categoria: z.enum(["salgado", "baguete", "refrigerante", "outros"]),
  estoque: z.number().int().nonnegative("Estoque não pode ser negativo.").nullable(),
  preco: z
    .number({ error: "Preço inválido." })
    .positive("O preço deve ser maior que zero.")
    .transform((v) => Math.round(v * 100) / 100)
    .nullable(),
  ativo: z.boolean(),
});

/** Lê "6,00", "6.00" ou "R$ 1.234,56"; vazio vira null e texto inválido vira NaN. */
export function lerPreco(texto: FormDataEntryValue | null): number | null {
  const t = String(texto ?? "")
    .trim()
    .replace(/\s|R\$/g, "");
  if (!t) return null;
  const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  const n = Number(normal);
  return Number.isFinite(n) ? n : NaN;
}
