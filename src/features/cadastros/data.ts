import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
export const PAGE_SIZE = 20;
export const cadastrosOptions = (
  kind: "militares" | "produtos",
  search = "",
  filter = "",
  status = "ativos",
  page = 0,
) =>
  queryOptions({
    queryKey: ["cadastros", kind, search, filter, status, page],
    queryFn: async () => {
      const clean = search.replace(/[%_,()]/g, "");
      if (kind === "militares") {
        let q = supabase
          .from("militares")
          .select("*", { count: "exact" })
          .order("nome_guerra")
          .order("id");
        if (clean) q = q.or(`nome_guerra.ilike.%${clean}%,nome_completo.ilike.%${clean}%`);
        if (filter) q = q.eq("posto_graduacao", filter);
        if (status !== "todos") q = q.eq("ativo", status === "ativos");
        const result = await q.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
        if (result.error) throw new Error("Não foi possível carregar os militares.");
        return { militares: result.data, produtos: [], count: result.count ?? 0 };
      }
      let q = supabase.from("produtos").select("*", { count: "exact" }).order("nome").order("id");
      if (clean) q = q.ilike("nome", `%${clean}%`);
      if (filter) q = q.eq("categoria", filter);
      if (status !== "todos") q = q.eq("ativo", status === "ativos");
      const result = await q.range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (result.error) throw new Error("Não foi possível carregar os produtos.");
      return { militares: [], produtos: result.data, count: result.count ?? 0 };
    },
  });
