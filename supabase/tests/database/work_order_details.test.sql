-- Detalhes da OS (categoria, respostas guiadas, responsável, prazo).
begin;
select plan(7);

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

-- técnico do cliente A
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"a2a2a2a2-0000-0000-0000-000000000002","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.work_orders
       (id, tenant_id, title, status, priority, category, guided, assignee_name, due_date)
     values ('a0000000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-000000000001',
             'OS guiada', 'open', 'normal', 'plumbing', '{"item":"Torneira"}', 'Encanador', '2027-01-15') $$,
  'técnico cria ordem com os detalhes');
select lives_ok(
  $$ insert into public.work_orders (tenant_id, title, status, priority)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'OS sem detalhes', 'open', 'normal') $$,
  'detalhes são opcionais (app antigo continua funcionando)');
select throws_ok(
  $$ insert into public.work_orders (tenant_id, title, status, priority, category)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'x', 'open', 'normal', 'Hidráulica') $$,
  '23514', null, 'categoria fora das 7 chaves é recusada');

-- admin do cliente B não vê nem altera
select set_config('request.jwt.claims',
  '{"sub":"b1b1b1b1-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is((select count(*) from public.work_orders where assignee_name = 'Encanador'), 0::bigint,
  'outro cliente não vê os detalhes');
update public.work_orders set assignee_name = 'invasor'
  where id = 'a0000000-0000-0000-0000-0000000000a1';

-- leitor do cliente A vê, mas não altera
select set_config('request.jwt.claims',
  '{"sub":"a3a3a3a3-0000-0000-0000-000000000003","role":"authenticated"}', true);
select is((select category from public.work_orders where id = 'a0000000-0000-0000-0000-0000000000a1'),
  'plumbing', 'leitor vê a categoria');
update public.work_orders set due_date = '2030-01-01'
  where id = 'a0000000-0000-0000-0000-0000000000a1';

reset role;
select is((select assignee_name from public.work_orders where id = 'a0000000-0000-0000-0000-0000000000a1'),
  'Encanador', 'responsável não foi alterado por outro cliente');
select is((select due_date from public.work_orders where id = 'a0000000-0000-0000-0000-0000000000a1'),
  '2027-01-15'::date, 'prazo não foi alterado pelo leitor');

select * from finish();
rollback;
