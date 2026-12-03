-- Detalhes do chamado guiado (Sprint 1). Todas as colunas são opcionais, para
-- que a versão do app já publicada continue funcionando depois do db push.
ALTER TABLE public.work_orders
  ADD COLUMN category text
    CONSTRAINT work_orders_category_check
    CHECK (category IN ('electrical', 'plumbing', 'civil', 'hvac', 'security', 'cleaning', 'other')),
  ADD COLUMN guided jsonb,
  ADD COLUMN assignee_name text,
  ADD COLUMN due_date date;
