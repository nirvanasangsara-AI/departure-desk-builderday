-- Public demo only: calculate a timestamp without reading or writing any records.
begin;
create or replace function public.preview_departure(p_preset text, p_event_at timestamptz, p_base_eta integer, p_buffer_minutes integer, p_delay_minutes integer)
returns timestamptz language sql stable strict security invoker set search_path = '' as $$
 select case when p_event_at >= '2000-01-01T00:00:00Z'::timestamptz and p_event_at < '2100-01-01T00:00:00Z'::timestamptz
   and p_delay_minutes in (0,13) and case p_preset
    when 'builder' then p_base_eta in (34,37) and p_buffer_minutes=10
    when 'meetup' then p_base_eta in (27,30) and p_buffer_minutes=8
    when 'tour' then p_base_eta in (18,21) and p_buffer_minutes=12
    else false end
 then p_event_at - pg_catalog.make_interval(mins => p_base_eta+p_buffer_minutes+p_delay_minutes) else null end;
$$;
revoke all on function public.preview_departure(text,timestamptz,integer,integer,integer) from public, anon, authenticated;
grant execute on function public.preview_departure(text,timestamptz,integer,integer,integer) to anon, authenticated;
commit;
