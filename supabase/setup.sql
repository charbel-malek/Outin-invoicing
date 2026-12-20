-- OUTIN Invoicing — run once in Supabase → SQL Editor → New query → Run
create table if not exists public.docs (
  id         text primary key,
  kind       text not null,             -- 'client' | 'project' | 'invoice' | 'quote' | 'settings'
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists docs_kind_idx on public.docs (kind);

-- Explicit API access (works whether or not "Grant API access to new tables automatically" was ticked)
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.docs to authenticated;
grant all on public.docs to service_role;

-- Only signed-in users (your shared OUTIN login) can read or write anything.
alter table public.docs enable row level security;
drop policy if exists "team can read"   on public.docs;
drop policy if exists "team can insert" on public.docs;
drop policy if exists "team can update" on public.docs;
drop policy if exists "team can delete" on public.docs;
create policy "team can read"   on public.docs for select to authenticated using (true);
create policy "team can insert" on public.docs for insert to authenticated with check (true);
create policy "team can update" on public.docs for update to authenticated using (true) with check (true);
create policy "team can delete" on public.docs for delete to authenticated using (true);

-- Live updates: when Najib records a payment, your screen refreshes.
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- File storage for uploaded quotations / emails (private bucket, team-only access)
insert into storage.buckets (id, name, public) values ('files', 'files', false)
  on conflict (id) do nothing;
drop policy if exists "team files read"   on storage.objects;
drop policy if exists "team files upload" on storage.objects;
drop policy if exists "team files delete" on storage.objects;
create policy "team files read"   on storage.objects for select to authenticated using (bucket_id = 'files');
create policy "team files upload" on storage.objects for insert to authenticated with check (bucket_id = 'files');
create policy "team files delete" on storage.objects for delete to authenticated using (bucket_id = 'files');
