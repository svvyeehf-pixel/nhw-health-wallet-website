// Optional PostgreSQL storage. Used only when DATABASE_URL is set; otherwise the JSON file is used.
// Tables: nhw_records (one row per patient/doctor/log/prescription, JSONB) and nhw_state (other keys).
'use strict';
let pool = null;
const ARRAYS = ['patients', 'doctors', 'sms_logs', 'examination_logs', 'issued_prescriptions', 'epidemiological_alerts', 'facilities'];
let pending = null, running = false, again = false;

async function init(seed) {
  const { Pool } = require('pg');
  const url = process.env.DATABASE_URL;
  pool = new Pool({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false }, max: 3 });
  await pool.query(`CREATE TABLE IF NOT EXISTS nhw_records (collection text NOT NULL, pos int NOT NULL, doc jsonb NOT NULL, PRIMARY KEY (collection, pos))`);
  await pool.query(`CREATE TABLE IF NOT EXISTS nhw_state (key text PRIMARY KEY, doc jsonb NOT NULL)`);
  return load(seed);
}

async function load(seed) {
  const n = (await pool.query('SELECT count(*)::int AS n FROM nhw_records')).rows[0].n + (await pool.query('SELECT count(*)::int AS n FROM nhw_state')).rows[0].n;
  if (n === 0) { await write(seed); console.log('DB seeded with mock data'); return seed; }
  const store = {};
  for (const r of (await pool.query('SELECT key, doc FROM nhw_state')).rows) store[r.key] = r.doc;
  for (const k of ARRAYS) store[k] = [];
  for (const r of (await pool.query('SELECT collection, doc FROM nhw_records ORDER BY collection, pos')).rows) (store[r.collection] = store[r.collection] || []).push(r.doc);
  return store;
}

async function write(store) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('DELETE FROM nhw_records'); await c.query('DELETE FROM nhw_state');
    for (const [k, v] of Object.entries(store)) {
      if (v === undefined) continue;
      if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) await c.query('INSERT INTO nhw_records (collection, pos, doc) VALUES ($1,$2,$3)', [k, i, JSON.stringify(v[i])]); }
      else await c.query('INSERT INTO nhw_state (key, doc) VALUES ($1,$2)', [k, JSON.stringify(v)]);
    }
    await c.query('COMMIT');
  } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
}

// Write-through, coalesced: the newest snapshot always wins.
function save(store) {
  if (!pool) return;
  pending = JSON.stringify(store);
  if (running) { again = true; return; }
  running = true;
  (async () => {
    do { again = false; try { await write(JSON.parse(pending)); } catch (e) { console.error('db save failed', e.message); } } while (again);
    running = false;
  })();
}
async function idle() { while (running) await new Promise((r) => setTimeout(r, 25)); }
module.exports = { init, load, save, idle, enabled: () => !!process.env.DATABASE_URL };
