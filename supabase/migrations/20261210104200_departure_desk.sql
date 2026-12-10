-- Dedicated, fictional Builder Day demo. Never run this against a production project.
create table public.departure_journeys (
  owner_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  preset text not null check (preset in ('builder', 'meetup', 'tour')),
  event_at timestamptz not null,
  base_eta smallint not null check (base_eta between 1 and 120),
  buffer_minutes smallint not null check (buffer_minutes between 3 and 45),
  delay_minutes smallint not null default 0 check (delay_minutes in (0, 13)),
  stage text not null default 'planned' check (stage in ('planned', 'en_route', 'arrived', 'attended')),
  depart_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create function public.departure_journey_compute()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.depart_at := new.event_at - pg_catalog.make_interval(mins => (new.base_eta + new.buffer_minutes + new.delay_minutes)::integer);
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;
create trigger compute_departure before insert or update on public.departure_journeys
  for each row execute function public.departure_journey_compute();

alter table public.departure_journeys enable row level security;
revoke all on table public.departure_journeys from anon, authenticated;
grant select, insert, update on table public.departure_journeys to authenticated;
create policy "Read only my journey" on public.departure_journeys for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Create only my journey" on public.departure_journeys for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Update only my journey" on public.departure_journeys for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
alter publication supabase_realtime add table public.departure_journeys;
