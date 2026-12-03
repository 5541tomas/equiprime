-- Equi Prime — contador de visitas próprio (anónimo, sem cookies nem IP)
-- Colar no Supabase: SQL Editor → New query → colar tudo → Run

create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  day date not null default (now() at time zone 'Europe/Lisbon')::date,
  visitor text not null,          -- identificador aleatório guardado no navegador (não identifica a pessoa)
  path text not null,
  referrer text,                  -- só o domínio de onde veio (ex.: google.com, instagram.com)
  device text,                    -- telemovel | computador
  created_at timestamptz not null default now()
);
create index if not exists page_views_day on public.page_views(day);
alter table public.page_views enable row level security;
create policy "admin vê visitas" on public.page_views for select using (public.is_admin());

-- Registar uma página vista (chamado pelo site; administradores não contam)
create or replace function public.track_view(p_visitor text, p_path text, p_referrer text default null, p_device text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return; end if;
  if p_visitor is null or length(p_visitor) not between 8 and 64 or p_path is null or left(p_path, 1) <> '/' then return; end if;
  if p_path like '/admin%' then return; end if;
  insert into page_views (visitor, path, referrer, device)
  values (p_visitor, left(p_path, 300), left(nullif(lower(p_referrer), ''), 120),
          case when p_device in ('telemovel', 'computador') then p_device end);
  -- limpeza: guarda ~13 meses
  if random() < 0.001 then delete from page_views where day < current_date - 400; end if;
end $$;
grant execute on function public.track_view(text, text, text, text) to anon, authenticated;

-- Estatísticas para o painel (só administradores)
create or replace function public.visit_stats(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_from date := (now() at time zone 'Europe/Lisbon')::date - greatest(least(p_days, 400), 1) + 1;
begin
  if not public.is_admin() then raise exception 'Sem acesso'; end if;
  return jsonb_build_object(
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('day', d::date, 'visitors', coalesce(v.visitors, 0), 'views', coalesce(v.views, 0)) order by d)
      from generate_series(v_from, (now() at time zone 'Europe/Lisbon')::date, interval '1 day') d
      left join (select day, count(distinct visitor) visitors, count(*) views from page_views where day >= v_from group by day) v on v.day = d::date
    ), '[]'::jsonb),
    'total_visitors', (select count(distinct visitor) from page_views where day >= v_from),
    'total_views', (select count(*) from page_views where day >= v_from),
    'pages', coalesce((select jsonb_agg(x) from (
      select jsonb_build_object('path', path, 'views', count(*), 'visitors', count(distinct visitor)) x
      from page_views where day >= v_from group by path order by count(*) desc limit 15) t), '[]'::jsonb),
    'referrers', coalesce((select jsonb_agg(x) from (
      select jsonb_build_object('referrer', referrer, 'visitors', count(distinct visitor)) x
      from page_views where day >= v_from and referrer is not null group by referrer order by count(distinct visitor) desc limit 10) t), '[]'::jsonb),
    'devices', coalesce((select jsonb_object_agg(coalesce(device, 'outro'), n) from (
      select device, count(distinct visitor) n from page_views where day >= v_from group by device) t), '{}'::jsonb)
  );
end $$;
grant execute on function public.visit_stats(int) to authenticated;
