-- Fotos da ordem de serviço (Sprint 1): somente online, até 3 por OS.
-- Os arquivos ficam no bucket privado work-order-media, no caminho
-- <tenant_id>/<work_order_id>/<id>.jpg

-- Permite a chave estrangeira composta: a foto e a OS são sempre do mesmo tenant.
ALTER TABLE public.work_orders
  ADD CONSTRAINT work_orders_id_tenant_key UNIQUE (id, tenant_id);

CREATE TABLE public.work_order_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  work_order_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('before', 'after')),
  storage_path text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (work_order_id, tenant_id)
    REFERENCES public.work_orders (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT work_order_media_path_check CHECK (
    storage_path = tenant_id::text || '/' || work_order_id::text || '/' || id::text || '.jpg'
  )
);

CREATE INDEX idx_work_order_media_work_order_id
  ON public.work_order_media (work_order_id);

CREATE FUNCTION public.enforce_work_order_media_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- Trava a OS para que dois envios simultâneos não passem do limite.
  PERFORM 1 FROM public.work_orders WHERE id = NEW.work_order_id FOR UPDATE;

  IF (SELECT count(*) FROM public.work_order_media
      WHERE work_order_id = NEW.work_order_id) >= 3 THEN
    RAISE EXCEPTION 'Cada ordem de serviço aceita no máximo 3 fotos.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_work_order_media_limit
BEFORE INSERT ON public.work_order_media
FOR EACH ROW
EXECUTE FUNCTION public.enforce_work_order_media_limit();

ALTER TABLE public.work_order_media ENABLE ROW LEVEL SECURITY;

CREATE POLICY work_order_media_tenant_read
  ON public.work_order_media FOR SELECT TO authenticated
  USING (tenant_id = (SELECT public.current_tenant_id()));

CREATE POLICY work_order_media_tenant_insert
  ON public.work_order_media FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = (SELECT public.current_tenant_id())
    AND (SELECT public.current_user_role()) IN ('admin', 'manager', 'technician')
  );

CREATE POLICY work_order_media_tenant_delete
  ON public.work_order_media FOR DELETE TO authenticated
  USING (
    tenant_id = (SELECT public.current_tenant_id())
    AND (SELECT public.current_user_role()) IN ('admin', 'manager', 'technician')
  );

REVOKE ALL ON public.work_order_media FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.work_order_media TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('work-order-media', 'work-order-media', false, 2097152, ARRAY['image/jpeg']);

-- A primeira pasta do caminho é o tenant e precisa ser o do usuário logado.
CREATE POLICY work_order_media_objects_read
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'work-order-media'
    AND (storage.foldername(name))[1] = (SELECT public.current_tenant_id())::text
  );

CREATE POLICY work_order_media_objects_insert
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'work-order-media'
    AND (storage.foldername(name))[1] = (SELECT public.current_tenant_id())::text
    AND (SELECT public.current_user_role()) IN ('admin', 'manager', 'technician')
  );

CREATE POLICY work_order_media_objects_delete
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'work-order-media'
    AND (storage.foldername(name))[1] = (SELECT public.current_tenant_id())::text
    AND (SELECT public.current_user_role()) IN ('admin', 'manager', 'technician')
  );
