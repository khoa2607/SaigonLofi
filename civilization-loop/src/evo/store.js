// Persistence of the evolutionary prototype (E0). It uses its OWN IndexedDB database, 'civilization-loop-evo', and never opens, reads, or writes the legacy
// database 'civilization-loop' or the legacy localStorage keys. Full schema-5 persistence (sections, history/observer stores, migration) belongs to a later milestone.
// Records: { schema, savedAt, seed, t, check, state, view } under the keys 'active' and 'backup' (the previous good record, rotated in the same transaction).
import { snapshot, restore, stateHash, EVO_SCHEMA } from './sim.js';

export const EVO_DB = 'civilization-loop-evo';
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = tx.onerror = () => no(tx.error || new Error('transaction aborted')); });

// `codec` selects what is stored: the natural world (default) or a world with a civilization, which uses its OWN record keys ('civ-active', 'civ-backup') in the same database,
// so a saved natural world is never overwritten by a civilization world or the other way round.
const NATURAL = { slot: '', snapshot, restore, hash: stateHash };
export async function openEvoStore(codec = NATURAL) {
  if (!('indexedDB' in globalThis)) throw new Error('IndexedDB is not available');
  const r = indexedDB.open(EVO_DB, 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('world')) r.result.createObjectStore('world'); };
  const db = await req(r); let busy = null, again = false;
  const st = {
    db,
    async save(S, view) {
      const rec = { schema: EVO_SCHEMA, savedAt: Date.now(), seed: S.seed, t: S.t, check: codec.hash(S), state: codec.snapshot(S), view: view || null };
      const tx = db.transaction('world', 'readwrite'), os = tx.objectStore('world'), cur = await req(os.get(codec.slot + 'active'));
      if (cur && cur.schema === EVO_SCHEMA) os.put(cur, codec.slot + 'backup');
      os.put(rec, codec.slot + 'active'); await done(tx); return rec;
    },
    queue(getS, getView) { if (busy) { again = true; return busy; } busy = (async () => { try { do { again = false; await st.save(getS(), getView()); } while (again); } finally { busy = null; } })(); return busy; },
    async load() {
      const out = { S: null, view: null, from: null, problems: [] };
      for (const key of [codec.slot + 'active', codec.slot + 'backup']) {
        let rec; try { rec = await req(db.transaction('world', 'readonly').objectStore('world').get(key)); } catch (e) { out.problems.push(`${key}: ${e.message}`); continue; }
        if (!rec) continue;
        try { const S = codec.restore(rec.state); if (codec.hash(S) !== rec.check) throw new Error('checksum mismatch'); out.S = S; out.view = rec.view; out.from = key.replace(codec.slot, ''); break; } catch (e) { out.problems.push(`${key}: ${e.message}`); }
      }
      return out;
    },
  };
  return st;
}
