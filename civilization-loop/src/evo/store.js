// Persistence of the evolutionary prototype (E0). It uses its OWN IndexedDB database, 'civilization-loop-evo', and never opens, reads, or writes the legacy
// database 'civilization-loop' or the legacy localStorage keys. Full schema-5 persistence (sections, history/observer stores, migration) belongs to a later milestone.
// Records: { schema, savedAt, seed, t, check, state, view } under the keys 'active' and 'backup' (the previous good record, rotated in the same transaction).
import { snapshot, restore, stateHash, EVO_SCHEMA } from './sim.js';

export const EVO_DB = 'civilization-loop-evo';
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = tx.onerror = () => no(tx.error || new Error('transaction aborted')); });

export async function openEvoStore() {
  if (!('indexedDB' in globalThis)) throw new Error('IndexedDB is not available');
  const r = indexedDB.open(EVO_DB, 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('world')) r.result.createObjectStore('world'); };
  const db = await req(r); let busy = null, again = false;
  const st = {
    db,
    async save(S, view) {
      const rec = { schema: EVO_SCHEMA, savedAt: Date.now(), seed: S.seed, t: S.t, check: stateHash(S), state: snapshot(S), view: view || null };
      const tx = db.transaction('world', 'readwrite'), os = tx.objectStore('world'), cur = await req(os.get('active'));
      if (cur && cur.schema === EVO_SCHEMA) os.put(cur, 'backup');
      os.put(rec, 'active'); await done(tx); return rec;
    },
    queue(getS, getView) { if (busy) { again = true; return busy; } busy = (async () => { try { do { again = false; await st.save(getS(), getView()); } while (again); } finally { busy = null; } })(); return busy; },
    async load() {
      const out = { S: null, view: null, from: null, problems: [] };
      for (const key of ['active', 'backup']) {
        let rec; try { rec = await req(db.transaction('world', 'readonly').objectStore('world').get(key)); } catch (e) { out.problems.push(`${key}: ${e.message}`); continue; }
        if (!rec) continue;
        try { const S = restore(rec.state); if (stateHash(S) !== rec.check) throw new Error('checksum mismatch'); out.S = S; out.view = rec.view; out.from = key; break; } catch (e) { out.problems.push(`${key}: ${e.message}`); }
      }
      return out;
    },
  };
  return st;
}
