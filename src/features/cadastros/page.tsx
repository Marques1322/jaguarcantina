import { useDeferredValue, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useSuspenseQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Pencil,
  UsersRound,
  Package,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { cadastrosOptions, PAGE_SIZE } from "./data";
import { postos, categorias, militarSchema, produtoSchema, lerPreco } from "./schema";
import { CantinaLayout } from "./layout";
const selectClass =
  "h-10 w-full rounded-md border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
export function CadastroPage({ kind }: { kind: "militares" | "produtos" }) {
  const military = kind === "militares";
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [status, setStatus] = useState("ativos");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Tables<"militares"> | Tables<"produtos"> | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  // Espera uma pausa na digitação antes de buscar, e mantém a lista atual na tela
  // enquanto a nova carrega (sem trocar pela tela de carregamento a cada letra).
  const [busca, setBusca] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setBusca(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);
  const qBusca = useDeferredValue(busca);
  const qFilter = useDeferredValue(filter);
  const qStatus = useDeferredValue(status);
  const qPage = useDeferredValue(page);
  const atualizando =
    search.trim() !== qBusca || filter !== qFilter || status !== qStatus || page !== qPage;
  const { data } = useSuspenseQuery(cadastrosOptions(kind, qBusca, qFilter, qStatus, qPage));
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const ativo = form.get("ativo") === "on";
      if (military) {
        const values = militarSchema.parse({
          posto_graduacao: form.get("posto_graduacao"),
          nome_guerra: form.get("nome_guerra"),
          nome_completo: form.get("nome_completo") || null,
          telefone: String(form.get("telefone") ?? ""),
          pelotao_secao: form.get("pelotao_secao") || null,
          ativo,
        });
        const result = editing
          ? await supabase
              .from("militares")
              .update(values)
              .eq("id", editing.id)
              .select("id")
              .single()
          : await supabase.from("militares").insert(values).select("id").single();
        if (result.error) throw new Error("Não foi possível salvar. Tente novamente.");
      } else {
        const stock = form.get("estoque");
        const values = produtoSchema.parse({
          nome: form.get("nome"),
          categoria: form.get("categoria"),
          estoque: stock === "" ? null : Number(stock),
          preco: lerPreco(form.get("preco")),
          ativo,
        });
        const result = editing
          ? await supabase
              .from("produtos")
              .update(values)
              .eq("id", editing.id)
              .select("id")
              .single()
          : await supabase.from("produtos").insert(values).select("id").single();
        if (result.error) throw new Error("Não foi possível salvar. Tente novamente.");
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["cadastros"] });
      setOpen(false);
      toast.success("Cadastro salvo.");
    },
    onError: (e) => {
      const message =
        "issues" in e && Array.isArray(e.issues)
          ? String(e.issues[0]?.message ?? "Confira os campos.")
          : e.message;
      setError(message);
    },
  });
  function startEdit(row: typeof editing) {
    setEditing(row);
    setError("");
    setOpen(true);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    save.mutate(new FormData(e.currentTarget));
  }
  const person = editing && "nome_guerra" in editing ? editing : null;
  const product = editing && "nome" in editing ? editing : null;
  return (
    <CantinaLayout active={kind}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase font-semibold text-primary mb-2">Cadastros da cantina</p>
          <h1 className="text-3xl font-bold">{military ? "Militares" : "Produtos"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {military
              ? "Clientes e contatos da sua cantina."
              : "Itens disponíveis e controle de estoque."}
          </p>
        </div>
        <Button onClick={() => startEdit(null)} className="h-11">
          <Plus />
          {military ? "Novo militar" : "Novo produto"}
        </Button>
      </div>
      <div className="mt-8 flex items-center gap-3 border-y py-5">
        <div className="grid size-11 place-items-center rounded-md bg-accent text-primary">
          {military ? <UsersRound /> : <Package />}
        </div>
        <div>
          <span className="text-2xl font-semibold tabular-nums">{data.count}</span>
          <p className="text-xs text-muted-foreground">
            {military ? "militares" : "produtos"} ·{" "}
            {status === "todos" ? "todas as situações" : status}
          </p>
        </div>
      </div>
      <div className="my-6 grid gap-3 sm:grid-cols-[1fr_180px_140px]">
        <label className="relative">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            aria-label={military ? "Buscar militar" : "Buscar produto"}
            placeholder={
              military ? "Buscar por nome de guerra ou nome completo..." : "Buscar produto..."
            }
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            className="h-10 bg-card pl-10"
          />
        </label>
        <select
          aria-label={military ? "Filtrar por posto" : "Filtrar por categoria"}
          className={selectClass}
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(0);
          }}
        >
          <option value="">{military ? "Todos os postos" : "Todas as categorias"}</option>
          {military
            ? postos.map((p) => <option key={p}>{p}</option>)
            : Object.entries(categorias).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
        </select>
        <select
          aria-label="Situação"
          className={selectClass}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(0);
          }}
        >
          <option value="ativos">Ativos</option>
          <option value="inativos">Inativos</option>
          <option value="todos">Todos</option>
        </select>
      </div>
      <section
        className={`border-t transition-opacity ${atualizando ? "opacity-60" : ""}`}
        aria-busy={atualizando}
      >
        {data.count === 0 ? (
          <div className="py-20 text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-muted text-muted-foreground">
              {military ? <UsersRound size={26} /> : <Package size={26} />}
            </div>
            <h2 className="mt-5 font-semibold">
              {search || filter
                ? "Nenhum resultado encontrado"
                : military
                  ? "Nenhum militar cadastrado"
                  : "Nenhum produto cadastrado"}
            </h2>
            <Button variant="outline" className="mt-5" onClick={() => startEdit(null)}>
              <Plus />
              {military ? "Cadastrar militar" : "Cadastrar produto"}
            </Button>
          </div>
        ) : (
          <>
            <div className="hidden md:grid grid-cols-[1fr_180px_130px_48px] gap-4 border-b py-3 text-xs uppercase text-muted-foreground">
              <span>{military ? "Militar" : "Produto"}</span>
              <span>{military ? "Contato" : "Estoque"}</span>
              <span>Situação</span>
              <span />
            </div>
            {data.militares.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-[1fr_44px] md:grid-cols-[1fr_180px_130px_48px] gap-4 items-center py-5 border-b"
              >
                <div className="flex items-center gap-3">
                  <span className="size-10 shrink-0 grid place-items-center rounded-md bg-accent text-primary font-semibold">
                    {row.nome_guerra.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <p className="font-semibold">{row.nome_guerra}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {row.posto_graduacao}
                      {row.pelotao_secao ? ` · ${row.pelotao_secao}` : ""}
                    </p>
                    <p className="md:hidden text-xs text-muted-foreground mt-1">
                      {row.telefone ?? "Sem telefone"} · {row.ativo ? "Ativo" : "Inativo"}
                    </p>
                  </div>
                </div>
                <span className="hidden md:block text-sm tabular-nums">
                  {row.telefone ?? "Sem telefone"}
                </span>
                <span
                  className={`hidden md:block text-sm ${row.ativo ? "text-primary" : "text-muted-foreground"}`}
                >
                  {row.ativo ? "● Ativo" : "○ Inativo"}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Editar ${row.nome_guerra}`}
                  title="Editar militar"
                  onClick={() => startEdit(row)}
                >
                  <Pencil />
                </Button>
              </div>
            ))}
            {data.produtos.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-[1fr_44px] md:grid-cols-[1fr_180px_130px_48px] gap-4 items-center py-5 border-b"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center bg-accent text-primary rounded-md">
                    <Package size={20} />
                  </span>
                  <div>
                    <p className="font-semibold">{row.nome}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {categorias[row.categoria as keyof typeof categorias]}
                      {row.preco != null && (
                        <>
                          {" · "}
                          <strong className="font-semibold text-foreground tabular-nums">
                            {Number(row.preco).toLocaleString("pt-BR", {
                              style: "currency",
                              currency: "BRL",
                            })}
                          </strong>
                        </>
                      )}
                    </p>
                    <p className="md:hidden text-xs text-muted-foreground mt-1">
                      {row.estoque === null ? "Sem controle de estoque" : `${row.estoque} un.`} ·{" "}
                      {row.ativo ? "Ativo" : "Inativo"}
                    </p>
                  </div>
                </div>
                <span className="hidden md:block text-sm">
                  {row.estoque === null ? "Sem controle" : `${row.estoque} un.`}
                </span>
                <span
                  className={`hidden md:block text-sm ${row.ativo ? "text-primary" : "text-muted-foreground"}`}
                >
                  {row.ativo ? "● Ativo" : "○ Inativo"}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Editar ${row.nome}`}
                  title="Editar produto"
                  onClick={() => startEdit(row)}
                >
                  <Pencil />
                </Button>
              </div>
            ))}
          </>
        )}
      </section>
      {data.count > PAGE_SIZE && (
        <div className="flex justify-between items-center mt-5">
          <span className="text-sm text-muted-foreground">
            Página {page + 1} de {Math.ceil(data.count / PAGE_SIZE)}
          </span>
          <div className="flex gap-2">
            <Button
              size="icon"
              variant="outline"
              aria-label="Página anterior"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              size="icon"
              variant="outline"
              aria-label="Próxima página"
              disabled={(page + 1) * PAGE_SIZE >= data.count}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!save.isPending) setOpen(value);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto max-w-[calc(100%-2rem)] sm:max-w-lg">
          <DialogTitle>
            {editing ? "Editar" : "Cadastrar"} {military ? "militar" : "produto"}
          </DialogTitle>
          <DialogDescription>
            {military ? "Dados do cliente da cantina." : "Dados do item e disponibilidade."}
          </DialogDescription>
          <form onSubmit={submit} className="grid gap-4">
            {military ? (
              <>
                <Field label="Posto / graduação">
                  <Input
                    name="posto_graduacao"
                    list="postos"
                    required
                    defaultValue={person?.posto_graduacao ?? ""}
                  />
                  <datalist id="postos">
                    {postos.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </Field>
                <Field label="Nome de guerra">
                  <Input name="nome_guerra" required defaultValue={person?.nome_guerra ?? ""} />
                </Field>
                <Field label="Nome completo (opcional)">
                  <Input name="nome_completo" defaultValue={person?.nome_completo ?? ""} />
                </Field>
                <Field label="Telefone com DDD (opcional)">
                  <Input
                    name="telefone"
                    type="tel"
                    inputMode="tel"
                    placeholder="(00) 00000-0000 — vazio: sem cobrança por WhatsApp"
                    defaultValue={person?.telefone ?? ""}
                  />
                </Field>
                <Field label="Pelotão / seção (opcional)">
                  <Input name="pelotao_secao" defaultValue={person?.pelotao_secao ?? ""} />
                </Field>
              </>
            ) : (
              <>
                <Field label="Nome do produto">
                  <Input name="nome" required defaultValue={product?.nome ?? ""} />
                </Field>
                <Field label="Categoria">
                  <select
                    name="categoria"
                    className={selectClass}
                    defaultValue={product?.categoria ?? "salgado"}
                  >
                    {Object.entries(categorias).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Preço de venda (R$)">
                  <Input
                    name="preco"
                    inputMode="decimal"
                    placeholder="0,00 — vazio: informar no caixa"
                    defaultValue={
                      product?.preco != null
                        ? Number(product.preco).toFixed(2).replace(".", ",")
                        : ""
                    }
                  />
                </Field>
                <Field label="Estoque (opcional)">
                  <Input
                    name="estoque"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    placeholder="Sem controle"
                    defaultValue={product?.estoque ?? ""}
                  />
                </Field>
              </>
            )}
            <label className="flex gap-2 items-center text-sm">
              <input
                name="ativo"
                type="checkbox"
                defaultChecked={editing?.ativo ?? true}
                className="accent-primary size-4"
              />
              Cadastro ativo
            </label>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={save.isPending}
                onClick={() => setOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? <LoaderCircle className="animate-spin" /> : <Check />}Salvar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </CantinaLayout>
  );
}
