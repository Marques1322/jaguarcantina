-- Preço padrão por produto (pré-preenche o caixa; ainda pode ser alterado na venda).
ALTER TABLE public.produtos ADD COLUMN preco numeric(12,2) CHECK (preco IS NULL OR preco > 0);

-- Acréscimo cobrado uma vez por venda fiado (configurável) e gravado em cada venda.
ALTER TABLE public.configuracoes ADD COLUMN acrescimo_fiado numeric(12,2) NOT NULL DEFAULT 1.00 CHECK (acrescimo_fiado >= 0);
ALTER TABLE public.vendas ADD COLUMN acrescimo numeric(12,2) NOT NULL DEFAULT 0 CHECK (acrescimo >= 0);

CREATE OR REPLACE FUNCTION public.registrar_venda(p_forma text,p_itens jsonb,p_militar_id uuid DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
 DECLARE v_venda uuid; v_item jsonb; v_prod public.produtos%ROWTYPE; v_qtd integer; v_preco numeric(12,2); v_total numeric(12,2):=0; v_acrescimo numeric(12,2):=0;
 BEGIN
 IF p_forma IS NULL OR p_forma NOT IN ('dinheiro','pix','fiado') THEN RAISE EXCEPTION 'Forma de pagamento inválida.'; END IF;
 IF p_forma='fiado' AND p_militar_id IS NULL THEN RAISE EXCEPTION 'Venda fiado exige um militar.'; END IF;
 IF p_militar_id IS NOT NULL THEN
 PERFORM 1 FROM public.militares WHERE id=p_militar_id AND ativo FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Militar não encontrado ou inativo.'; END IF;
 END IF;
 IF p_itens IS NULL OR jsonb_typeof(p_itens)<>'array' THEN RAISE EXCEPTION 'Adicione ao menos um item.'; END IF;
 IF jsonb_array_length(p_itens)=0 THEN RAISE EXCEPTION 'Adicione ao menos um item.'; END IF;
 PERFORM 1 FROM public.produtos WHERE id IN (SELECT (value->>'produto_id')::uuid FROM jsonb_array_elements(p_itens)) ORDER BY id FOR UPDATE;
 IF p_forma='fiado' THEN
 SELECT coalesce((SELECT acrescimo_fiado FROM public.configuracoes WHERE id=1),1.00) INTO v_acrescimo;
 END IF;
 INSERT INTO public.vendas(militar_id,forma_pagamento,total,acrescimo) VALUES(p_militar_id,p_forma,0,v_acrescimo) RETURNING id INTO v_venda;
 FOR v_item IN SELECT * FROM jsonb_array_elements(p_itens) LOOP
 IF coalesce(v_item->>'quantidade','') !~ '^[0-9]+$' THEN RAISE EXCEPTION 'Quantidade inválida.'; END IF;
 v_qtd:=(v_item->>'quantidade')::integer;
 v_preco:=round((v_item->>'preco_unitario')::numeric,2);
 IF v_qtd IS NULL OR v_qtd<=0 THEN RAISE EXCEPTION 'Quantidade inválida.'; END IF;
 IF v_preco IS NULL OR v_preco<=0 OR v_preco='NaN'::numeric THEN RAISE EXCEPTION 'Informe o valor de cada item.'; END IF;
 SELECT * INTO v_prod FROM public.produtos WHERE id=(v_item->>'produto_id')::uuid FOR UPDATE;
 IF NOT FOUND OR NOT v_prod.ativo THEN RAISE EXCEPTION 'Produto não encontrado ou inativo.'; END IF;
 IF v_prod.estoque IS NOT NULL THEN
 IF v_prod.estoque<v_qtd THEN RAISE EXCEPTION 'Estoque insuficiente de %: restam %.',v_prod.nome,v_prod.estoque; END IF;
 UPDATE public.produtos SET estoque=estoque-v_qtd WHERE id=v_prod.id;
 END IF;
 INSERT INTO public.itens_venda(venda_id,produto_id,produto_nome,quantidade,preco_unitario,subtotal) VALUES(v_venda,v_prod.id,v_prod.nome,v_qtd,v_preco,v_qtd*v_preco);
 v_total:=v_total+v_qtd*v_preco;
 END LOOP;
 UPDATE public.vendas SET total=v_total+v_acrescimo WHERE id=v_venda;
 RETURN v_venda;
 END; $$;
COMMENT ON FUNCTION public.registrar_venda(text,jsonb,uuid) IS 'Registra venda com preço informado no caixa; no fiado soma o acréscimo de configuracoes.acrescimo_fiado ao total.';

-- Produtos da cantina (sem controle de estoque); não duplica se já existirem com o mesmo nome.
INSERT INTO public.produtos (nome, categoria, preco)
SELECT v.nome, v.categoria, v.preco
FROM (VALUES
  ('Salgado', 'salgado', 6.00),
  ('Biscoito', 'outros', 5.00),
  ('Refri', 'refrigerante', 6.00),
  ('Energético', 'outros', 13.00)
) AS v(nome, categoria, preco)
WHERE NOT EXISTS (SELECT 1 FROM public.produtos p WHERE lower(p.nome) = lower(v.nome));
