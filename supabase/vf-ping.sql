-- ---------- Városi felfedező: automatikus ébrentartás (ping) ----------
-- Az ingyenes Supabase-projekt kb. egy hét kevés forgalom után szünetel. A Netlify ütemezett függvénye
-- (netlify/functions/keepalive.mjs) naponta egyszer meghívja ezt a függvényt, amely egy heartbeat sor
-- időbélyegét frissíti. A játékadatokhoz nem nyúl. Újrafuttatható.

create table if not exists heartbeat (
  id int primary key default 1 check (id = 1),
  last_ping timestamptz not null default now(),
  pings bigint not null default 0
);
alter table heartbeat enable row level security;
revoke all on heartbeat from anon, authenticated;

create or replace function ping()
returns jsonb language plpgsql security definer set search_path = public as $$
declare r heartbeat;
begin
  insert into heartbeat (id, last_ping, pings) values (1, now(), 1)
  on conflict (id) do update set last_ping = now(), pings = heartbeat.pings + 1
  returning * into r;
  return jsonb_build_object('ok', true, 'at', r.last_ping, 'pings', r.pings);
end $$;

revoke execute on function ping() from public;
grant execute on function ping() to anon, authenticated;
