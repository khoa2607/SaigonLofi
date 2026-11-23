// World persistence (Living World, DECISIONS.md D-020): the civilization lives only while the page is open; it is saved to IndexedDB
// and resumes from exactly the saved state when the page is opened again. Nothing is simulated while the page is closed.
//
// One database, two object stores:
//   worlds      'active'  the current world        'backup'  the previous good save (moved there in the same transaction)
//   quarantine  damaged records that failed validation, kept (never deleted) so they can be exported and inspected
// A record: { schema, savedAt, seq, seed, N, check, state, view }. `state` is the simulation as plain data (typed arrays are stored
// natively by the structured clone, no JSON on the main thread); `check` is the simulation's state hash, recomputed on load.
// Browser-only (IndexedDB); the simulation itself stays DOM-free.
import { snapshot, restore, stateHash, SAVE_SCHEMA } from './sim.js';
import { N } from './world.js';

const DB = 'civilization-loop', VER = 1;
export const LEGACY_KEYS = ['civilization-loop-save-v2', 'civilization-loop-save'];   // localStorage saves of earlier prototypes (kept untouched)

function req(r) { return new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
function done(tx) { return new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = tx.onerror = () => no(tx.error || new Error('transaction aborted')); }); }

export async function openStore() {
  if (!('indexedDB' in globalThis)) throw new Error('IndexedDB is not available in this browser');
  const r = indexedDB.open(DB, VER);
  r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('worlds')) db.createObjectStore('worlds'); if (!db.objectStoreNames.contains('quarantine')) db.createObjectStore('quarantine'); };
  const db = await req(r);
  let seq = 0, busy = null, again = null;
  const st = {
    db, activeOk: false,   // true once 'active' is known to be good (loaded and validated, or written by this page)
    // Build the record synchronously (the structured clone happens inside put(), so the snapshot is consistent with this frame).
    record(S, view) { return { schema: SAVE_SCHEMA, savedAt: Date.now(), seq: ++seq, seed: S.seed, N, check: stateHash(S), state: snapshot(S), view: view || null }; },
    // Atomic save: the old 'active' becomes 'backup' and the new record becomes 'active' in one transaction (all or nothing).
    async save(S, view) {
      const rec = st.record(S, view);
      const tx = db.transaction('worlds', 'readwrite'), os = tx.objectStore('worlds');
      const cur = await req(os.get('active'));
      if (cur && st.activeOk && (cur.schema === SAVE_SCHEMA || cur.schema === 3) && cur.N === N) os.put(cur, 'backup');   // a damaged 'active' never replaces a good backup
      os.put(rec, 'active');
      await done(tx);
      st.activeOk = true;
      return rec;
    },
    // Serialise saves: a save requested while one is running is coalesced into one more save afterwards.
    queue(getS, getView) {
      if (busy) { again = true; return busy; }
      busy = (async () => { try { do { again = false; await st.save(getS(), getView()); } while (again); } finally { busy = null; } })();
      return busy;
    },
    async get(key) { const tx = db.transaction('worlds', 'readonly'); return req(tx.objectStore('worlds').get(key)); },
    async quarantine(rec, why) { const tx = db.transaction('quarantine', 'readwrite'); tx.objectStore('quarantine').put({ rec, why: String(why), at: Date.now() }, `damaged-${Date.now()}`); await done(tx); },
    async listQuarantine() { const tx = db.transaction('quarantine', 'readonly'), os = tx.objectStore('quarantine'); const keys = await req(os.getAllKeys()); return keys; },
    async getQuarantine(key) { const tx = db.transaction('quarantine', 'readonly'); return req(tx.objectStore('quarantine').get(key)); },
    // Load: validate 'active'; if it is damaged, keep it in quarantine and fall back to 'backup'. Never deletes a record.
    async load() {
      const out = { S: null, view: null, from: null, problems: [] };
      for (const key of ['active', 'backup']) {
        let rec; try { rec = await st.get(key); } catch (e) { out.problems.push(`${key}: unreadable (${e.message})`); continue; }
        if (!rec) continue;
        try { const S = validate(rec); out.S = S; out.view = rec.view; out.from = key; out.savedAt = rec.savedAt; seq = Math.max(seq, rec.seq || 0); st.activeOk = key === 'active'; break; }
        catch (e) { out.problems.push(`${key}: ${e.message}`); try { await st.quarantine(rec, e.message); } catch (_) { } }
      }
      return out;
    },
  };
  return st;
}
// Validation: the schema, the map size, the shape of every array and the state hash must all agree.
export function validate(rec) {
  if (!rec || typeof rec !== 'object') throw new Error('not a saved world');
  if (rec.schema !== SAVE_SCHEMA && rec.schema !== 3) throw new Error(`save schema ${rec.schema} is not supported (expected ${SAVE_SCHEMA}; schema 3 is migrated)`);
  if (rec.N !== N) throw new Error(`the saved map is ${rec.N}x${rec.N}; this version has a ${N}x${N} map`);
  const S = restore(rec.state);
  for (const k of ['pop', 'year', 't', 'K']) if (!Number.isFinite(S[k])) throw new Error(`the saved ${k} is not a number`);
  const h = stateHash(S); if (h !== rec.check) throw new Error(`checksum mismatch (${h} != ${rec.check})`);
  return S;
}
// Earlier prototypes saved to localStorage (64x64 valley). They cannot continue on the coastal map, but they are never deleted.
export function legacySaves() {
  const out = []; try { for (const k of LEGACY_KEYS) { const v = localStorage.getItem(k); if (v) out.push({ key: k, size: v.length, text: v }); } } catch (e) { }
  return out;
}
export function download(name, text) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
