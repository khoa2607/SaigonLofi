// Registry of civilization profiles (data). A profile is chosen by id when a civilization is founded and when a saved one is restored.
import { HUMAN_REF } from './human-ref.js';
import { ARBOREAL } from './arboreal.js';
export const PROFILES = { [HUMAN_REF.id]: HUMAN_REF, [ARBOREAL.id]: ARBOREAL };
export const profileOf = id => { const p = PROFILES[id]; if (!p) throw new Error('unknown civilization profile ' + id); return p; };
