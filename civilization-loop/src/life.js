// Daily life (Visual Simulation rules, DOM-free, deterministic): what the people of each era are doing at each hour of the day.
// The civilization simulation decides how many people live here and what exists (homes, fields, workshops, factories, offices,
// markets, stations, parks); these schedules decide how many of them are outdoors, and doing what, at a given time of day.
// The renderer spawns representative visible people from these numbers (people.js); no per-citizen AI is needed.
//
// The day is the renderer's visual clock (dayT 0..1, hour = dayT * 24): 6:00 sunrise, 12:00 noon, 18:00 sunset, 21:00 night.

// hour buckets: night, dawn, morning commute, morning, afternoon, evening commute, evening, late night
export const BUCKETS = [[0, 5], [5, 7], [7, 9], [9, 12], [12, 17], [17, 19], [19, 23], [23, 24]];
export const BUCKET_NAMES = ['night', 'dawn', 'morning commute', 'morning', 'afternoon', 'evening commute', 'evening', 'late night'];
export const bucketOf = h => { h = ((h % 24) + 24) % 24; for (let i = 0; i < BUCKETS.length; i++) if (h < BUCKETS[i][1]) return i; return 7; };

// Activities (what a visible person does). Each has a place (where the renderer finds a spot) and a pose.
//   fire: sit around a campfire        hunt: walk to the forest and back carrying game     gather: pick in the woods
//   farm: work a field                  carry: carry goods between fields, stores, docks     market: trade at stalls
//   craft: work at a workshop door      build: work on a construction site                   temple: gather in a temple courtyard
//   fish: fish from the bank or a jetty walk: walk the streets                                talk: stand and talk in small groups
//   commute: walk home <-> work         factory: work in an industrial yard                  station: wait on a platform
//   shop: go in and out of shops        office: go in and out of offices                     park: sit and stroll in a park
//   cafe: sit at a terrace              promenade: stroll on the waterfront                  robot: delivery robots (2088)
//   skywalk: walk on sky bridges        nightlife: neon streets after dark                    plaza: crowds under the holograms
export const ACTS = ['fire', 'hunt', 'gather', 'farm', 'carry', 'market', 'craft', 'build', 'temple', 'fish', 'walk', 'talk', 'commute', 'factory', 'station', 'shop', 'office', 'park', 'cafe', 'promenade', 'robot', 'skywalk', 'nightlife', 'plaza'];

// Share of the visible population that is outdoors in each bucket, by era.
const OUT = [
  [0.30, 0.55, 0.85, 0.95, 0.95, 0.90, 0.80, 0.35],   // 0 prehistoric: the band is together around the fire at night
  [0.06, 0.45, 0.85, 1.00, 0.95, 0.80, 0.45, 0.08],   // 1 settlement: up at dawn for the fields, home after dark
  [0.06, 0.40, 0.85, 1.00, 0.95, 0.85, 0.55, 0.10],   // 2 medieval: market days, lantern-lit evenings
  [0.10, 0.55, 1.00, 0.80, 0.80, 1.00, 0.50, 0.15],   // 3 industrial: shift changes at dawn and dusk
  [0.08, 0.35, 1.00, 0.75, 0.85, 1.00, 0.65, 0.22],   // 4 1980s: commuter peaks, busy shopping streets in the evening
  [0.10, 0.35, 1.00, 0.75, 0.85, 1.00, 0.70, 0.30],   // 5 modern: commuters, lunch crowds, restaurants
  [0.40, 0.40, 0.90, 0.70, 0.80, 0.95, 1.00, 0.85],   // 6 cyberpunk: the city never sleeps; nightlife peaks after dark
];
// Activity mix per era: { activity: [weight per bucket] }.
const MIX = [
  { fire: [8, 2, 0, 0, 1, 3, 9, 8], hunt: [0, 3, 5, 4, 3, 2, 0, 0], gather: [0, 2, 4, 5, 5, 2, 0, 0], carry: [0, 1, 2, 2, 3, 4, 1, 0], talk: [1, 2, 1, 1, 2, 2, 2, 1], craft: [0, 1, 1, 2, 3, 1, 0, 0] },
  { farm: [0, 4, 6, 6, 5, 2, 0, 0], carry: [0, 2, 3, 3, 3, 3, 1, 0], walk: [1, 2, 2, 2, 2, 3, 3, 1], market: [0, 0, 1, 3, 3, 1, 0, 0], fish: [0, 3, 2, 1, 1, 2, 0, 0], talk: [0, 1, 1, 1, 2, 2, 4, 1], build: [0, 1, 2, 2, 2, 1, 0, 0], craft: [0, 0, 1, 1, 2, 1, 0, 0], fire: [1, 0, 0, 0, 0, 0, 2, 1] },
  { market: [0, 1, 3, 6, 6, 3, 2, 0], farm: [0, 3, 4, 4, 3, 1, 0, 0], carry: [0, 2, 3, 3, 3, 2, 1, 0], craft: [0, 1, 2, 3, 3, 1, 0, 0], build: [0, 1, 2, 3, 3, 1, 0, 0], temple: [1, 3, 1, 1, 2, 2, 4, 1], walk: [1, 2, 3, 3, 3, 3, 3, 1], talk: [0, 1, 1, 2, 2, 2, 4, 1], fish: [0, 2, 1, 1, 1, 1, 0, 0] },
  { commute: [1, 6, 9, 1, 1, 9, 2, 1], factory: [1, 2, 3, 6, 6, 3, 1, 1], carry: [0, 1, 2, 4, 4, 2, 0, 0], station: [0, 2, 3, 2, 2, 3, 1, 0], market: [0, 0, 1, 3, 3, 2, 2, 0], walk: [1, 1, 2, 3, 3, 3, 3, 1], talk: [0, 0, 1, 1, 2, 2, 3, 1], park: [0, 0, 0, 1, 2, 1, 1, 0], build: [0, 0, 1, 2, 2, 1, 0, 0] },
  { commute: [1, 5, 9, 1, 1, 9, 2, 1], walk: [2, 2, 3, 4, 4, 4, 4, 2], shop: [0, 0, 1, 4, 5, 4, 5, 1], office: [0, 1, 4, 3, 3, 3, 0, 0], talk: [1, 0, 1, 2, 2, 2, 3, 2], park: [0, 1, 0, 1, 2, 1, 1, 0], factory: [0, 1, 2, 2, 2, 2, 0, 0], station: [0, 1, 3, 1, 1, 3, 1, 0], build: [0, 0, 1, 2, 2, 1, 0, 0], promenade: [0, 1, 0, 1, 2, 2, 2, 0] },
  { commute: [1, 5, 9, 1, 1, 9, 2, 1], walk: [2, 2, 3, 4, 4, 4, 4, 2], office: [0, 1, 6, 4, 4, 4, 0, 0], shop: [0, 0, 1, 3, 4, 4, 4, 1], cafe: [0, 1, 1, 2, 5, 2, 4, 1], park: [0, 2, 0, 1, 3, 2, 1, 0], station: [0, 1, 4, 1, 1, 4, 1, 0], promenade: [1, 1, 0, 1, 3, 3, 3, 1], talk: [1, 0, 1, 1, 2, 2, 3, 2] },
  { walk: [3, 2, 3, 4, 4, 4, 5, 4], commute: [1, 4, 7, 1, 1, 7, 2, 1], robot: [3, 2, 3, 3, 3, 3, 3, 3], skywalk: [1, 1, 3, 2, 2, 3, 2, 1], office: [0, 1, 4, 3, 3, 3, 0, 0], shop: [1, 0, 1, 2, 3, 3, 4, 2], nightlife: [6, 0, 0, 0, 0, 1, 7, 8], plaza: [3, 0, 1, 1, 2, 3, 6, 5], promenade: [2, 1, 0, 1, 2, 3, 4, 3], cafe: [1, 0, 1, 1, 3, 2, 3, 2], talk: [1, 0, 1, 1, 2, 2, 3, 2] },
];
// Road traffic, rail and air rhythm (multipliers on the era's vehicle counts).
const TRAFFIC = [
  [0.05, 0.3, 0.8, 0.6, 0.6, 0.7, 0.3, 0.05], [0.05, 0.3, 0.8, 0.6, 0.6, 0.7, 0.3, 0.05], [0.05, 0.3, 0.8, 0.7, 0.7, 0.7, 0.3, 0.05],
  [0.15, 0.5, 1.00, 0.7, 0.7, 1.0, 0.4, 0.15], [0.20, 0.5, 1.00, 0.65, 0.7, 1.0, 0.6, 0.30], [0.25, 0.5, 1.00, 0.65, 0.7, 1.0, 0.65, 0.35],
  [0.55, 0.5, 0.95, 0.7, 0.75, 1.0, 0.95, 0.80],
];

export const outdoorShare = (era, hour) => OUT[Math.max(0, Math.min(6, era))][bucketOf(hour)];
export const trafficShare = (era, hour) => TRAFFIC[Math.max(0, Math.min(6, era))][bucketOf(hour)];
// Visible people the city can show: everyone in a small band; a representative share of a big city (rendering budget).
const SHARE = [1.0, 0.65, 0.48, 0.3, 0.17, 0.085, 0.05], CAP = [40, 90, 150, 230, 330, 420, 480];
export const visibleBase = (era, pop) => Math.round(Math.min(CAP[Math.max(0, Math.min(6, era))], Math.max(0, pop) * SHARE[Math.max(0, Math.min(6, era))]));
export const visibleCount = (era, pop, hour) => Math.round(visibleBase(era, pop) * outdoorShare(era, hour));
// The activity mix for an era and hour, normalised; `avail` (optional) removes activities whose places do not exist yet.
export function activityMix(era, hour, avail) {
  const m = MIX[Math.max(0, Math.min(6, era))], b = bucketOf(hour), out = {}; let sum = 0;
  for (const k in m) { if (avail && !avail[k]) continue; const w = m[k][b]; if (w > 0) { out[k] = w; sum += w; } }
  if (!sum) return { walk: 1 };
  for (const k in out) out[k] /= sum; return out;
}
// Deterministic pick from a mix with a number r in [0, 1).
export function pickActivity(mix, r) { let a = 0, last = 'walk'; for (const k in mix) { a += mix[k]; last = k; if (r < a) return k; } return last; }
