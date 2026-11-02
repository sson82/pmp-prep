// Render DB → 사내 DB(10.0.9.244) 로 PMP 표를 그대로 옮긴다 (행 단위 upsert, 여러 번 돌려도 같은 결과).
//   node scripts/migrate_db.mjs      (private/.env 의 DATABASE_URL → BPLAB_DATABASE_URL)
import fs from 'node:fs'
import pg from 'pg'

const env = Object.fromEntries(
  fs.readFileSync(new URL('../private/.env', import.meta.url), 'utf8')
    .split('\n').filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
)
const src = new pg.Client({ connectionString: env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
const dst = new pg.Client({ connectionString: env.BPLAB_DATABASE_URL })
await src.connect()
await dst.connect()

await dst.query(`
  create table if not exists pmp_questions (
    id text primary key,
    data jsonb not null,
    source text,
    updated_at timestamptz not null default now()
  );
  create table if not exists pmp_progress (
    id text primary key,
    data jsonb not null,
    version bigint not null default 1,
    updated_at timestamptz not null default now()
  );
`)

await dst.query('begin')
const q = (await src.query('select id, data, source, updated_at from pmp_questions')).rows
for (const r of q)
  await dst.query(
    `insert into pmp_questions (id, data, source, updated_at) values ($1, $2, $3, $4)
     on conflict (id) do update set data = $2, source = $3, updated_at = $4`,
    [r.id, r.data, r.source, r.updated_at],
  )
const p = (await src.query('select id, data, version, updated_at from pmp_progress')).rows
for (const r of p)
  await dst.query(
    `insert into pmp_progress (id, data, version, updated_at) values ($1, $2, $3, $4)
     on conflict (id) do update set data = $2, version = $3, updated_at = $4`,
    [r.id, r.data, r.version, r.updated_at],
  )
await dst.query('commit')

for (const t of ['pmp_questions', 'pmp_progress']) {
  const a = (await src.query(`select count(*)::int n, md5(string_agg(data::text, '' order by id)) h from ${t}`)).rows[0]
  const b = (await dst.query(`select count(*)::int n, md5(string_agg(data::text, '' order by id)) h from ${t}`)).rows[0]
  console.log(t, `Render ${a.n} → 사내 ${b.n}`, a.h === b.h ? '내용 일치' : '내용 불일치!')
}
const v = (await dst.query("select version from pmp_progress where id = 'me'")).rows[0]
console.log('progress version', v?.version)
await src.end()
await dst.end()
