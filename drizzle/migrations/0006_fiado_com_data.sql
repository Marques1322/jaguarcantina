-- Fiado lançado com data (ex.: contas de novembro trazidas de planilha), sem itens e sem
-- acréscimo, para não misturar com as vendas do mês atual. A aba Fiado agrupa por mês.

-- Também deixa o telefone do militar opcional (mesmo conteúdo da 0005, caso ainda não aplicada).
ALTER TABLE public.militares ALTER COLUMN telefone DROP NOT NULL;

ALTER TABLE public.vendas ADD COLUMN IF NOT EXISTS descricao text;

CREATE OR REPLACE FUNCTION public.lancar_fiado_com_data(
  p_militar_id uuid,
  p_valor numeric,
  p_data timestamptz,
  p_descricao text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid;
  v_valor numeric(12,2) := round(p_valor, 2);
BEGIN
  IF v_valor IS NULL OR v_valor <= 0 OR v_valor = 'NaN'::numeric THEN
    RAISE EXCEPTION 'Informe um valor positivo.';
  END IF;
  IF p_data IS NULL OR p_data > now() THEN
    RAISE EXCEPTION 'Informe uma data que não esteja no futuro.';
  END IF;
  PERFORM 1 FROM public.militares WHERE id = p_militar_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Militar não encontrado.';
  END IF;
  INSERT INTO public.vendas (militar_id, forma_pagamento, total, acrescimo, created_at, descricao)
  VALUES (p_militar_id, 'fiado', v_valor, 0, p_data, nullif(trim(p_descricao), ''))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.lancar_fiado_com_data(uuid, numeric, timestamptz, text)
  TO anon, authenticated, service_role;
