# Banco — vendas, fiado e configurações

Esquema que o código das telas Caixa, Vendas, Fiado, Dashboard, Relatórios e
Configurações espera encontrar. Deve ser criado pelo Lovable (migração própria),
exatamente com estes nomes de tabelas, colunas, view e funções.

Acesso público sem login: leitura liberada para `anon`; vendas, itens e
pagamentos **só** são gravados pelas funções abaixo (validação e transação no
banco). Sem exclusão física.

```sql
-- Vendas -------------------------------------------------------------------
CREATE TABLE public.vendas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  militar_id uuid REFERENCES public.militares(id) ON DELETE RESTRICT,
  forma_pagamento text NOT NULL CHECK (forma_pagamento IN ('dinheiro','pix','fiado')),
  total numeric(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  status text NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa','cancelada')),
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelada_em timestamptz,
  motivo_cancelamento text,
  CHECK (forma_pagamento <> 'fiado' OR militar_id IS NOT NULL)
);
CREATE INDEX vendas_militar_idx ON public.vendas (militar_id);
CREATE INDEX vendas_data_idx ON public.vendas (created_at);
CREATE INDEX vendas_status_idx ON public.vendas (status);

CREATE TABLE public.itens_venda (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venda_id uuid NOT NULL REFERENCES public.vendas(id) ON DELETE RESTRICT,
  produto_id uuid NOT NULL REFERENCES public.produtos(id) ON DELETE RESTRICT,
  produto_nome text NOT NULL,
  quantidade integer NOT NULL CHECK (quantidade > 0),
  preco_unitario numeric(12,2) NOT NULL CHECK (preco_unitario > 0),
  subtotal numeric(12,2) NOT NULL CHECK (subtotal > 0)
);
CREATE INDEX itens_venda_venda_idx ON public.itens_venda (venda_id);

-- Pagamentos do fiado -------------------------------------------------------
CREATE TABLE public.pagamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  militar_id uuid NOT NULL REFERENCES public.militares(id) ON DELETE RESTRICT,
  valor numeric(12,2) NOT NULL CHECK (valor > 0),
  forma text NOT NULL CHECK (forma IN ('dinheiro','pix')),
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo','cancelado')),
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelado_em timestamptz,
  motivo_cancelamento text
);
CREATE INDEX pagamentos_militar_idx ON public.pagamentos (militar_id);
CREATE INDEX pagamentos_data_idx ON public.pagamentos (created_at);

-- Configurações (linha única, id = 1) ---------------------------------------
CREATE TABLE public.configuracoes (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  chave_pix text,
  -- Usados no QR Code Pix do caixa (BR Code: nome até 25 e cidade até 15 caracteres).
  nome_recebedor text CHECK (nome_recebedor IS NULL OR length(nome_recebedor) <= 25),
  cidade_recebedor text CHECK (cidade_recebedor IS NULL OR length(cidade_recebedor) <= 15),
  mensagem_cobranca text,
  fuso_horario text NOT NULL DEFAULT 'America/Manaus',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER configuracoes_updated BEFORE UPDATE ON public.configuracoes
  FOR EACH ROW EXECUTE FUNCTION public.cadastros_updated_at();

-- Permissões / RLS ------------------------------------------------------------
ALTER TABLE public.vendas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itens_venda ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.configuracoes ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.vendas, public.itens_venda, public.pagamentos TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.configuracoes TO anon, authenticated;
GRANT ALL ON public.vendas, public.itens_venda, public.pagamentos, public.configuracoes TO service_role;
CREATE POLICY vendas_leitura ON public.vendas FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY itens_venda_leitura ON public.itens_venda FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY pagamentos_leitura ON public.pagamentos FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY configuracoes_leitura ON public.configuracoes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY configuracoes_cadastro ON public.configuracoes FOR INSERT TO anon, authenticated WITH CHECK (id = 1);
CREATE POLICY configuracoes_edicao ON public.configuracoes FOR UPDATE TO anon, authenticated USING (id = 1) WITH CHECK (id = 1);

-- Saldo do fiado ----------------------------------------------------------------
CREATE FUNCTION public.saldo_militar(p_militar_id uuid) RETURNS numeric
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce((SELECT sum(total) FROM vendas
                    WHERE militar_id = p_militar_id AND forma_pagamento = 'fiado' AND status = 'ativa'), 0)
       - coalesce((SELECT sum(valor) FROM pagamentos
                    WHERE militar_id = p_militar_id AND status = 'ativo'), 0);
$$;

CREATE VIEW public.saldos_fiado WITH (security_invoker = true) AS
SELECT m.id AS militar_id, m.posto_graduacao, m.nome_guerra, m.telefone, m.ativo,
       coalesce(v.total, 0)::numeric(12,2) AS total_fiado,
       coalesce(p.total, 0)::numeric(12,2) AS total_pago,
       (coalesce(v.total, 0) - coalesce(p.total, 0))::numeric(12,2) AS saldo
FROM public.militares m
LEFT JOIN (SELECT militar_id, sum(total) AS total FROM public.vendas
            WHERE forma_pagamento = 'fiado' AND status = 'ativa' GROUP BY militar_id) v ON v.militar_id = m.id
LEFT JOIN (SELECT militar_id, sum(valor) AS total FROM public.pagamentos
            WHERE status = 'ativo' GROUP BY militar_id) p ON p.militar_id = m.id;
GRANT SELECT ON public.saldos_fiado TO anon, authenticated;

-- Registrar venda (total calculado no banco, baixa de estoque na mesma transação) --
CREATE FUNCTION public.registrar_venda(p_forma text, p_itens jsonb, p_militar_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_venda uuid; v_item jsonb; v_prod produtos%ROWTYPE;
  v_qtd integer; v_preco numeric(12,2); v_total numeric(12,2) := 0;
BEGIN
  IF p_forma IS NULL OR p_forma NOT IN ('dinheiro','pix','fiado') THEN
    RAISE EXCEPTION 'Forma de pagamento inválida.';
  END IF;
  IF p_forma = 'fiado' AND p_militar_id IS NULL THEN
    RAISE EXCEPTION 'Venda fiado exige um militar.';
  END IF;
  IF p_militar_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM militares WHERE id = p_militar_id AND ativo) THEN
    RAISE EXCEPTION 'Militar não encontrado ou inativo.';
  END IF;
  IF p_itens IS NULL OR jsonb_typeof(p_itens) <> 'array' OR jsonb_array_length(p_itens) = 0 THEN
    RAISE EXCEPTION 'Adicione ao menos um item.';
  END IF;

  INSERT INTO vendas (militar_id, forma_pagamento, total)
  VALUES (p_militar_id, p_forma, 0) RETURNING id INTO v_venda;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_itens) LOOP
    v_qtd := (v_item->>'quantidade')::integer;
    v_preco := round((v_item->>'preco_unitario')::numeric, 2);
    IF v_qtd IS NULL OR v_qtd <= 0 THEN RAISE EXCEPTION 'Quantidade inválida.'; END IF;
    IF v_preco IS NULL OR v_preco <= 0 THEN RAISE EXCEPTION 'Informe o valor de cada item.'; END IF;
    SELECT * INTO v_prod FROM produtos WHERE id = (v_item->>'produto_id')::uuid FOR UPDATE;
    IF NOT FOUND OR NOT v_prod.ativo THEN RAISE EXCEPTION 'Produto não encontrado ou inativo.'; END IF;
    IF v_prod.estoque IS NOT NULL THEN
      IF v_prod.estoque < v_qtd THEN
        RAISE EXCEPTION 'Estoque insuficiente de %: restam %.', v_prod.nome, v_prod.estoque;
      END IF;
      UPDATE produtos SET estoque = estoque - v_qtd WHERE id = v_prod.id;
    END IF;
    INSERT INTO itens_venda (venda_id, produto_id, produto_nome, quantidade, preco_unitario, subtotal)
    VALUES (v_venda, v_prod.id, v_prod.nome, v_qtd, v_preco, v_qtd * v_preco);
    v_total := v_total + v_qtd * v_preco;
  END LOOP;

  UPDATE vendas SET total = v_total WHERE id = v_venda;
  RETURN v_venda;
END;
$$;

-- Cancelar venda (repõe estoque uma única vez; impede saldo negativo) ------------
CREATE FUNCTION public.cancelar_venda(p_venda_id uuid, p_motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v vendas%ROWTYPE;
BEGIN
  IF coalesce(trim(p_motivo), '') = '' THEN RAISE EXCEPTION 'Informe o motivo do cancelamento.'; END IF;
  SELECT * INTO v FROM vendas WHERE id = p_venda_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Venda não encontrada.'; END IF;
  IF v.status = 'cancelada' THEN RAISE EXCEPTION 'Esta venda já foi cancelada.'; END IF;
  IF v.forma_pagamento = 'fiado' THEN
    PERFORM 1 FROM militares WHERE id = v.militar_id FOR UPDATE;
    IF saldo_militar(v.militar_id) - v.total < 0 THEN
      RAISE EXCEPTION 'Cancelar esta venda deixaria o saldo negativo. Cancele antes o pagamento correspondente.';
    END IF;
  END IF;
  UPDATE produtos p SET estoque = p.estoque + i.qtd
  FROM (SELECT produto_id, sum(quantidade) AS qtd FROM itens_venda WHERE venda_id = v.id GROUP BY produto_id) i
  WHERE p.id = i.produto_id AND p.estoque IS NOT NULL;
  UPDATE vendas SET status = 'cancelada', cancelada_em = now(), motivo_cancelamento = trim(p_motivo)
  WHERE id = v.id;
END;
$$;

-- Registrar pagamento do fiado (parcial permitido; nunca maior que o saldo) -------
CREATE FUNCTION public.registrar_pagamento(p_militar_id uuid, p_valor numeric, p_forma text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_valor numeric(12,2) := round(p_valor, 2); v_saldo numeric;
BEGIN
  IF p_forma IS NULL OR p_forma NOT IN ('dinheiro','pix') THEN RAISE EXCEPTION 'Forma de pagamento inválida.'; END IF;
  IF v_valor IS NULL OR v_valor <= 0 THEN RAISE EXCEPTION 'Informe um valor positivo.'; END IF;
  PERFORM 1 FROM militares WHERE id = p_militar_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Militar não encontrado.'; END IF;
  v_saldo := saldo_militar(p_militar_id);
  IF v_valor > v_saldo THEN
    RAISE EXCEPTION 'O valor é maior que o saldo devedor (R$ %).', to_char(v_saldo, 'FM999G999G990D00');
  END IF;
  INSERT INTO pagamentos (militar_id, valor, forma) VALUES (p_militar_id, v_valor, p_forma) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE FUNCTION public.cancelar_pagamento(p_pagamento_id uuid, p_motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v pagamentos%ROWTYPE;
BEGIN
  IF coalesce(trim(p_motivo), '') = '' THEN RAISE EXCEPTION 'Informe o motivo do cancelamento.'; END IF;
  SELECT * INTO v FROM pagamentos WHERE id = p_pagamento_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pagamento não encontrado.'; END IF;
  IF v.status = 'cancelado' THEN RAISE EXCEPTION 'Este pagamento já foi cancelado.'; END IF;
  UPDATE pagamentos SET status = 'cancelado', cancelado_em = now(), motivo_cancelamento = trim(p_motivo)
  WHERE id = v.id;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_venda(text, jsonb, uuid), public.cancelar_venda(uuid, text),
  public.registrar_pagamento(uuid, numeric, text), public.cancelar_pagamento(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registrar_venda(text, jsonb, uuid), public.cancelar_venda(uuid, text),
  public.registrar_pagamento(uuid, numeric, text), public.cancelar_pagamento(uuid, text),
  public.saldo_militar(uuid) TO anon, authenticated;
```
