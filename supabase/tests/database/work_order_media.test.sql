-- Fotos da OS: isolamento entre clientes, papéis, caminho e limite de 3.
begin;
select plan(11);

insert into public.tenants (id, name) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Cliente A'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'Cliente B');
insert into auth.users (id, email) values
  ('a2a2a2a2-0000-0000-0000-000000000002', 'tecnico-a@teste.local'),
  ('a3a3a3a3-0000-0000-0000-000000000003', 'leitor-a@teste.local'),
  ('b1b1b1b1-0000-0000-0000-000000000004', 'admin-b@teste.local');
insert into public.profiles (id, tenant_id, role) values
  ('a2a2a2a2-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'technician'),
  ('a3a3a3a3-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'viewer'),
  ('b1b1b1b1-0000-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000002', 'admin');
insert into public.work_orders (id, tenant_id, title, status, priority) values
  ('a0000000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001', 'OS A', 'open', 'normal');

create function pg_temp.add_photo(tenant uuid, photo uuid) returns void language sql as $$
  insert into public.work_order_media (id, tenant_id, work_order_id, kind, storage_path)
  values (photo, tenant, 'a0000000-0000-0000-0000-0000000000a1', 'before',
          tenant || '/a0000000-0000-0000-0000-0000000000a1/' || photo || '.jpg')
$$;

-- técnico do cliente A
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"a2a2a2a2-0000-0000-0000-000000000002","role":"authenticated"}', true);

select lives_ok(
  $$ select pg_temp.add_photo('aaaaaaaa-0000-0000-0000-000000000001', gen_random_uuid()) $$,
  'técnico anexa foto');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values
     ('work-order-media', 'aaaaaaaa-0000-0000-0000-000000000001/os/foto.jpg') $$,
  'técnico envia arquivo na pasta do próprio cliente');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
     ('work-order-media', 'bbbbbbbb-0000-0000-0000-000000000002/os/foto.jpg') $$,
  '42501', null, 'técnico não envia arquivo na pasta de outro cliente');
select throws_ok(
  $$ insert into public.work_order_media (tenant_id, work_order_id, kind, storage_path)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000000a1',
             'before', 'bbbbbbbb-0000-0000-0000-000000000002/x/y.jpg') $$,
  '23514', null, 'linha não pode apontar para o caminho de outro cliente');
select pg_temp.add_photo('aaaaaaaa-0000-0000-0000-000000000001', gen_random_uuid());
select pg_temp.add_photo('aaaaaaaa-0000-0000-0000-000000000001', gen_random_uuid());
select throws_ok(
  $$ select pg_temp.add_photo('aaaaaaaa-0000-0000-0000-000000000001', gen_random_uuid()) $$,
  '23514', null, 'quarta foto é recusada');

-- admin do cliente B
select set_config('request.jwt.claims',
  '{"sub":"b1b1b1b1-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is((select count(*) from public.work_order_media), 0::bigint,
  'outro cliente não vê as fotos');
select is((select count(*) from storage.objects where bucket_id = 'work-order-media'), 0::bigint,
  'outro cliente não vê os arquivos');
select throws_ok(
  $$ select pg_temp.add_photo('bbbbbbbb-0000-0000-0000-000000000002', gen_random_uuid()) $$,
  null, null, 'outro cliente não anexa foto em OS alheia');

-- leitor do cliente A
select set_config('request.jwt.claims',
  '{"sub":"a3a3a3a3-0000-0000-0000-000000000003","role":"authenticated"}', true);
select is((select count(*) from public.work_order_media), 3::bigint, 'leitor vê as fotos');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
     ('work-order-media', 'aaaaaaaa-0000-0000-0000-000000000001/os/leitor.jpg') $$,
  '42501', null, 'leitor não envia arquivo');
delete from public.work_order_media;

reset role;
select is((select count(*) from public.work_order_media), 3::bigint, 'leitor não apaga fotos');

select * from finish();
rollback;
