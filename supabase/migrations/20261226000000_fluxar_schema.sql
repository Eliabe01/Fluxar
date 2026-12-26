-- Esquema do Fluxar. Toda tabela pertence a um usuário e só ele a enxerga (RLS).

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.banks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  initial_balance numeric(14, 2) not null default 0,
  color text,
  logo_url text,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  amount numeric(14, 2) not null,
  category text not null,
  description text not null default '',
  date timestamptz not null default now(),
  bank_id uuid,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  -- O user_id na chave impede apontar para o banco de outra pessoa.
  foreign key (bank_id, user_id) references public.banks (id, user_id) on delete set null (bank_id)
);
create index transactions_user_date_idx on public.transactions (user_id, date desc);
create index transactions_bank_idx on public.transactions (bank_id);

create table public.bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description text not null,
  value numeric(14, 2) not null,
  due_date timestamptz not null,
  barcode text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'scheduled', 'cancelled')),
  recurrent boolean not null default false,
  recurrence_end_date timestamptz,
  last_payment_date timestamptz,
  scheduled_payment_date timestamptz,
  created_at timestamptz not null default now()
);
create index bills_user_due_idx on public.bills (user_id, due_date);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null,
  amount numeric(14, 2) not null,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  created_at timestamptz not null default now(),
  unique (user_id, month, category)
);

create table public.credit_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  brand text not null,
  category text not null,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index credit_cards_user_idx on public.credit_cards (user_id);

create table public.installments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id uuid not null,
  description text not null,
  total_amount numeric(14, 2) not null,
  installments_total integer not null check (installments_total > 0),
  installments_paid integer not null default 0 check (installments_paid >= 0),
  category text not null,
  purchase_date timestamptz not null,
  last_paid_month text,
  created_at timestamptz not null default now(),
  foreign key (card_id, user_id) references public.credit_cards (id, user_id) on delete cascade
);
create index installments_user_idx on public.installments (user_id, purchase_date desc);
create index installments_card_idx on public.installments (card_id);

create table public.fixed_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description text not null,
  amount numeric(14, 2) not null,
  category text not null,
  last_paid_month text,
  created_at timestamptz not null default now()
);
create index fixed_expenses_user_idx on public.fixed_expenses (user_id);

create table public.fixed_incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description text not null,
  amount numeric(14, 2) not null,
  frequency text not null check (frequency in ('monthly', 'fortnightly')),
  created_at timestamptz not null default now()
);
create index fixed_incomes_user_idx on public.fixed_incomes (user_id);

create table public.extra_incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  description text not null,
  amount numeric(14, 2) not null,
  date timestamptz not null,
  transaction_id uuid,
  created_at timestamptz not null default now(),
  foreign key (transaction_id, user_id) references public.transactions (id, user_id) on delete set null (transaction_id)
);
create index extra_incomes_user_idx on public.extra_incomes (user_id, date desc);
create index extra_incomes_transaction_idx on public.extra_incomes (transaction_id);

create table public.dreams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  target_amount numeric(14, 2) not null check (target_amount > 0),
  current_amount numeric(14, 2) not null default 0,
  due_date timestamptz not null,
  image_path text not null,
  created_at timestamptz not null default now()
);
create index dreams_user_idx on public.dreams (user_id, due_date);

create table public.user_gamification (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  streak_days integer not null default 0,
  level integer not null default 1,
  last_updated timestamptz not null default now()
);

create table public.onboarding_tasks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  label text not null,
  completed boolean not null default false,
  completed_at timestamptz,
  primary key (user_id, name)
);

create table public.badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  label text not null,
  awarded_at timestamptz not null default now()
);
create index badges_user_idx on public.badges (user_id);

-- ---------------------------------------------------------------------------
-- Permissões, RLS e tempo real
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'banks', 'transactions', 'bills', 'budgets', 'credit_cards', 'installments',
    'fixed_expenses', 'fixed_incomes', 'extra_incomes', 'dreams',
    'user_gamification', 'onboarding_tasks', 'badges'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format(
      'create policy "somente o dono" on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Operações que mexem em mais de uma tabela (tudo ou nada).
-- Rodam com as permissões de quem chama, então o RLS continua valendo.
-- ---------------------------------------------------------------------------

-- Paga um boleto. Devolve false se ele já estava pago, para que duas chamadas
-- simultâneas não lancem a despesa duas vezes.
create function public.pay_bill(p_bill_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  b public.bills;
  v_next timestamptz;
begin
  select * into b from public.bills where id = p_bill_id for update;
  if not found then
    raise exception 'Boleto não encontrado.';
  end if;
  if b.status = 'paid' then
    return false;
  end if;

  insert into public.transactions (type, amount, category, description, date)
  values ('expense', b.value, 'bills', 'Pagamento Boleto: ' || b.description, now());

  update public.bills set status = 'paid', last_payment_date = now() where id = b.id;

  if b.recurrent then
    -- Soma um mês no fuso do Brasil para não trocar o dia do vencimento.
    v_next := ((b.due_date at time zone 'America/Sao_Paulo') + interval '1 month') at time zone 'America/Sao_Paulo';
    if b.recurrence_end_date is null or v_next <= b.recurrence_end_date then
      insert into public.bills (description, value, due_date, barcode, status, recurrent, recurrence_end_date)
      values (b.description, b.value, v_next, b.barcode, 'pending', true, b.recurrence_end_date);
    end if;
  end if;
  return true;
end
$$;

create function public.pay_fixed_expense(p_expense_id uuid, p_month text, p_description text, p_date timestamptz)
returns void
language plpgsql
set search_path = ''
as $$
declare
  e public.fixed_expenses;
begin
  select * into e from public.fixed_expenses where id = p_expense_id for update;
  if not found then
    raise exception 'Despesa fixa não encontrada.';
  end if;
  if e.last_paid_month = p_month then
    raise exception 'Esta despesa já foi paga neste mês.';
  end if;

  insert into public.transactions (type, amount, category, description, date)
  values ('expense', e.amount, e.category, p_description, p_date);
  update public.fixed_expenses set last_paid_month = p_month where id = e.id;
end
$$;

create function public.pay_all_fixed_expenses(p_month text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_total numeric(14, 2);
begin
  with paid as (
    update public.fixed_expenses set last_paid_month = p_month
    where last_paid_month is distinct from p_month
    returning amount
  )
  select sum(amount) into v_total from paid;

  if v_total is null then
    raise exception 'Nenhuma despesa fixa pendente encontrada para este mês.';
  end if;

  insert into public.transactions (type, amount, category, description, date)
  values ('expense', v_total, 'bills', 'Pagamento de Despesas Fixas do Mês', now());
end
$$;

create function public.pay_card_invoice(p_card_id uuid, p_month text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_name text;
  v_total numeric;
begin
  select name into v_name from public.credit_cards where id = p_card_id;
  if not found then
    raise exception 'Cartão não encontrado.';
  end if;

  with paid as (
    update public.installments
    set installments_paid = installments_paid + 1, last_paid_month = p_month
    where card_id = p_card_id
      and installments_paid < installments_total
      and last_paid_month is distinct from p_month
    returning total_amount / installments_total as parcel
  )
  select sum(parcel) into v_total from paid;

  if v_total is null then
    raise exception 'Nenhuma parcela pendente encontrada para este mês.';
  end if;

  insert into public.transactions (type, amount, category, description, date)
  values ('expense', v_total, 'bills', 'Pagamento Fatura - ' || v_name, now());
end
$$;

create function public.contribute_to_dream(p_dream_id uuid, p_amount numeric)
returns void
language plpgsql
set search_path = ''
as $$
declare
  d public.dreams;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'O valor da contribuição deve ser positivo.';
  end if;
  select * into d from public.dreams where id = p_dream_id for update;
  if not found then
    raise exception 'O sonho não existe!';
  end if;
  if d.current_amount + p_amount > d.target_amount then
    raise exception 'A contribuição ultrapassa a meta do sonho. Você precisa de apenas %.', d.target_amount - d.current_amount;
  end if;

  insert into public.transactions (type, amount, category, description, date)
  values ('expense', p_amount, 'investment', 'Contribuição para o sonho: ' || d.title, now());
  update public.dreams set current_amount = current_amount + p_amount where id = d.id;
end
$$;

-- Zera os dados financeiros e mantém o login.
create function public.reset_my_data()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Usuário não autenticado.';
  end if;
  delete from public.extra_incomes where user_id = v_user;
  delete from public.transactions where user_id = v_user;
  delete from public.banks where user_id = v_user;
  delete from public.bills where user_id = v_user;
  delete from public.budgets where user_id = v_user;
  delete from public.credit_cards where user_id = v_user; -- leva as parcelas junto
  delete from public.fixed_expenses where user_id = v_user;
  delete from public.fixed_incomes where user_id = v_user;
  delete from public.dreams where user_id = v_user;
  delete from public.user_gamification where user_id = v_user;
end
$$;

-- Apaga a conta de quem chama. O "on delete cascade" leva todos os dados.
-- Precisa de security definer porque o usuário não acessa auth.users.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Usuário não autenticado.';
  end if;
  delete from auth.users where id = auth.uid();
end
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'pay_bill(uuid)',
    'pay_fixed_expense(uuid, text, text, timestamptz)',
    'pay_all_fixed_expenses(text)',
    'pay_card_invoice(uuid, text)',
    'contribute_to_dream(uuid, numeric)',
    'reset_my_data()',
    'delete_my_account()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end
$$;

-- ---------------------------------------------------------------------------
-- Imagens dos sonhos: bucket privado, cada usuário na própria pasta
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dream-images', 'dream-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "dream-images: somente o dono" on storage.objects
  for all to authenticated
  using (bucket_id = 'dream-images' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'dream-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
