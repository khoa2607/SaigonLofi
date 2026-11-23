// Application-level persistence (C1c): which species the current world has (so a saved world is never re-rolled) and the saves of core-engine worlds (the Crested Teal).
// Everything lives in the evolutionary database 'civilization-loop-evo' (keys 'app', 'civ-active', 'civ-backup'). The legacy database 'civilization-loop' (Human worlds) is only
// READ here, to find out whether a Human world already exists; it is never written.
const DB = 'civilization-loop-evo';
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = tx.onerror = () => no(tx.error || new Error('transaction aborted')); });
export async function openAppDb() {
  if (!('indexedDB' in globalThis)) throw new Error('IndexedDB is not available');
  const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('world')) r.result.createObjectStore('world'); }; return req(r);
}
export async function readPointer(db) { try { return (await req(db.transaction('world', 'readonly').objectStore('world').get('app'))) || null; } catch (e) { return null; } }
export async function writePointer(db, p) { const tx = db.transaction('world', 'readwrite'); tx.objectStore('world').put({ species: p.species, seed: p.seed, fresh: !!p.fresh, at: Date.now() }, 'app'); await done(tx); }
export async function hasKey(db, key) { try { return !!(await req(db.transaction('world', 'readonly').objectStore('world').get(key))); } catch (e) { return false; } }
// is there already a saved Human (legacy) world? Looks, never writes (and never creates the legacy database).
export async function legacyWorldExists() {
  try {
    if (!indexedDB.databases) return false; const dbs = await indexedDB.databases(); if (!dbs.some(d => d.name === 'civilization-loop')) return false;
    const db = await req(indexedDB.open('civilization-loop')); try { if (!db.objectStoreNames.contains('worlds')) return false; return !!(await req(db.transaction('worlds', 'readonly').objectStore('worlds').get('active'))); } finally { db.close(); }
  } catch (e) { return false; }
}
// saves of a world run by the shared core: the same active/backup rotation and checksum as the other stores
export function openCivStore(db, codec) {
  let busy = null, again = false;
  const st = {
    async save(S, view) {
      const rec = { schema: 2, savedAt: Date.now(), seed: S.seed, t: S.t, check: codec.hash(S), state: codec.snapshot(S), view: view || null };
      const tx = db.transaction('world', 'readwrite'), os = tx.objectStore('world'), cur = await req(os.get('civ-active'));
      if (cur && cur.schema === 2) os.put(cur, 'civ-backup'); os.put(rec, 'civ-active'); await done(tx); return rec;
    },
    queue(getS, getView) { if (busy) { again = true; return busy; } busy = (async () => { try { do { again = false; await st.save(getS(), getView()); } while (again); } finally { busy = null; } })(); return busy; },
    async load() {
      const out = { S: null, view: null, from: null, problems: [] };
      for (const key of ['civ-active', 'civ-backup']) {
        let rec; try { rec = await req(db.transaction('world', 'readonly').objectStore('world').get(key)); } catch (e) { out.problems.push(`${key}: ${e.message}`); continue; }
        if (!rec) continue;
        try { const S = codec.restore(rec.state); if (codec.hash(S) !== rec.check) throw new Error('checksum mismatch'); out.S = S; out.view = rec.view; out.from = key === 'civ-active' ? 'active' : 'backup'; break; } catch (e) { out.problems.push(`${key}: ${e.message}`); }
      }
      return out;
    },
  };
  return st;
}
