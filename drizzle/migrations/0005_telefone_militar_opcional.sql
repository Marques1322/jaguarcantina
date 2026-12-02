-- Telefone do militar passa a ser opcional (sem telefone não há cobrança pelo WhatsApp).
-- A restrição de formato existente (10 ou 11 dígitos) continua valendo quando houver número.
ALTER TABLE public.militares ALTER COLUMN telefone DROP NOT NULL;
