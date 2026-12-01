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
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.string().regex(/^\d{10,11}$/, "Informe o telefone com DDD.")),
  pelotao_secao: z.string().trim().nullable(),
  ativo: z.boolean(),
});
export const produtoSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome do produto."),
  categoria: z.enum(["salgado", "baguete", "refrigerante", "outros"]),
  estoque: z.number().int().nonnegative("Estoque não pode ser negativo.").nullable(),
  ativo: z.boolean(),
});
