// The simulation clock of the evolutionary world. One tick = one month. World Year is derived from the tick counter and never resets (within a world);
// it has nothing to do with the real-world clock. Playback speed (ticks per real second) is a property of the page, not of the world: the same ticks give
// the same world at any speed. The evolutionary tempo is a fixed world constant (stored in the world, unused until species evolution exists).

export const CFG_DEFAULT = Object.freeze({
  tempo: 1,              // fixed evolutionary tempo (independent of playback speed); reserved for E3
  warmStartYears: 60,    // silent ecological history before the first frame (negative ticks)
  subSteps: 4,
  rainMul: 1,            // rainfall multiplier: a TEST input (causal drought experiments); there is no player control of weather           // ecological sub-steps per month (numerical stability, not a different rule at other speeds)
});
export const MONTHS_PER_SECOND = 2;      // normal observation speed: one World Year per 6 real seconds
export const DEV_MULTIPLIER = 11;        // developer-only acceleration (Shift+T): more ticks per real second, identical rules

export const yearOf = t => Math.floor(t / 12) + 1;
export const monthOf = t => ((t % 12) + 12) % 12;           // 0 = early spring
export const seasonOf = t => Math.floor(monthOf(t) / 3);    // 0 spring, 1 summer, 2 autumn, 3 winter
export const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];
