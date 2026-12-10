import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const pg=new PGlite();
const sql=await readFile(new URL('../supabase/migrations/20261210104200_departure_desk.sql',import.meta.url),'utf8');
await pg.exec(`
  create role anon; create role authenticated;
  create schema auth; create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
  grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
  create publication supabase_realtime;
  insert into auth.users values ('10000000-0000-4000-a000-000000000000'),('20000000-0000-4000-a000-000000000000');
`);
await pg.exec(sql);
await pg.exec("set role authenticated; select set_config('request.jwt.claim.sub','10000000-0000-4000-a000-000000000000',false)");
await pg.exec("insert into public.departure_journeys(preset,event_at,base_eta,buffer_minutes) values ('builder','2026-12-10T10:30:00Z',34,10)");
let at=(await pg.query("select depart_at from public.departure_journeys")).rows[0].depart_at.toISOString();
assert.equal(at,'2026-12-10T09:46:00.000Z');
await pg.exec("update public.departure_journeys set delay_minutes=13,stage='arrived'");
const a=(await pg.query("select depart_at,stage from public.departure_journeys")).rows[0];
assert.equal(a.depart_at.toISOString(),'2026-12-10T09:33:00.000Z');
assert.equal(a.stage,'arrived');
await pg.exec("select set_config('request.jwt.claim.sub','20000000-0000-4000-a000-000000000000',false)");
assert.equal((await pg.query("select * from public.departure_journeys")).rows.length,0);
assert.equal((await pg.query("update public.departure_journeys set delay_minutes=0")).affectedRows,0);
await assert.rejects(pg.exec("insert into public.departure_journeys(owner_id,preset,event_at,base_eta,buffer_minutes) values ('10000000-0000-4000-a000-000000000000','builder','2026-12-10T10:30:00Z',34,10)"),/row-level security/);
console.log("PostgreSQL trigger: 18:46 → 18:33 KST; arrival persists. RLS: cross-user reads/writes/inserts rejected.");
const previewSql=await readFile(new URL('../supabase/migrations/20261210115000_public_preview_calculation.sql',import.meta.url),'utf8');
await pg.exec('reset role');
await pg.exec(previewSql);
await pg.exec('set role anon');
const demo=(await pg.query(`select
  public.preview_departure('builder','2026-12-10T09:30:00Z',34,10,0) as before,
  public.preview_departure('builder','2026-12-10T09:30:00Z',34,10,13) as after,
  public.preview_departure('builder','2026-12-10T09:30:00Z',99,10,0) as invalid`)).rows[0];
assert.equal(demo.before.toISOString(),'2026-12-10T08:46:00.000Z');
assert.equal(demo.after.toISOString(),'2026-12-10T08:33:00.000Z');
assert.equal(demo.invalid,null);
await assert.rejects(pg.query('select stage from public.departure_journeys'),/permission denied/);
console.log("Public calculation returns the sample times without exposing the private table.");
await pg.close();
