-- Run this in Supabase SQL Editor.
create table if not exists public.contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount integer not null check (amount between 1 and 365),
  transaction_ref text not null,
  proof_path text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- Rejected entries do not block resubmission.
create unique index if not exists contributions_active_amount on public.contributions (user_id, amount) where status <> 'rejected';
create unique index if not exists contributions_active_ref on public.contributions (transaction_ref) where status <> 'rejected';

create table if not exists public.login_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  login_date date not null,
  primary key(user_id, login_date)
);

alter table public.contributions enable row level security;
alter table public.login_days enable row level security;

create policy "read own contributions" on public.contributions for select using (auth.uid() = user_id);
create policy "submit own contributions" on public.contributions for insert with check (auth.uid() = user_id and status = 'pending' and split_part(proof_path,'/',1) = auth.uid()::text);
create policy "read own login days" on public.login_days for select using (auth.uid() = user_id);
create policy "record own login day" on public.login_days for insert with check (auth.uid() = user_id);

-- Private proof bucket. Run once; screenshots are not publicly accessible.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs','payment-proofs',false,5242880,array['image/jpeg','image/png','application/pdf'])
on conflict (id) do nothing;

create policy "upload own proof" on storage.objects for insert
with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read own proof" on storage.objects for select
using (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);

-- IMPORTANT ADMIN NOTE:
-- This starter deliberately does not let the browser approve payments.
-- Set up a trusted admin role / server-side review function before production.
-- Never expose the Supabase service-role key in frontend code.
