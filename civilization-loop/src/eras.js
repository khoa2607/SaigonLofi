// The seven civilization stages (docs/CIVILIZATION_SIMULATION.md §2). An era is a label over the civilization's state:
// it is entered when conditions hold (population, knowledge, food, stability, infrastructure), never by a timer.
// Every number that changes with the era lives here so the simulation and the art read the same table.

export const ERAS = [
  { key: 'prehistoric', name: 'Prehistoric', sub: 'Cave Age', short: 'Cave Age' },
  { key: 'settlement', name: 'Early Settlement', sub: 'Thatch, bamboo and rice', short: 'Settlement' },
  { key: 'medieval', name: 'Ancient / Medieval', sub: 'Brick, stone and temples', short: 'Medieval' },
  { key: 'industrial', name: 'Industrial Revolution', sub: 'Factories and steam', short: 'Industrial' },
  { key: 'eighties', name: '1980s Modernization', sub: 'Concrete and traffic', short: '1980s' },
  { key: 'modern', name: 'Modern Metropolis', sub: 'Glass towers and metro', short: 'Metropolis' },
  { key: 'cyber', name: 'Cyberpunk', sub: 'Megatowers, neon and flying traffic', short: 'Cyberpunk' },
];
export const NERA = ERAS.length;

// Knowledge needed to enter each era (accumulated by the population; see sim.js `knowledge`).
export const K_NEED = [0, 0, 60, 520, 2400, 8000, 22000];
// Minimum population (people) to enter / to keep each era (hysteresis: falling well below the keep level for two years regresses).
export const POP_NEED = [0, 14, 35, 110, 340, 1100, 3600];
export const POP_KEEP = [0, 8, 20, 60, 170, 520, 1700];

// Economy multipliers by era.
export const FARM_MUL = [1, 1, 1.25, 1.9, 3.2, 4.6, 6.5];          // tools, irrigation, fertiliser, machines, vertical farms
export const TRADE = [0, 0, 6, 40, 140, 300, 600];                   // food per month that trade can bring in without transport infrastructure
// Food each piece of transport infrastructure can bring in per month (railway tile, station, highway tile, airport tile, skyport, quay).
export const IMPORT = { rail: 3, station: 160, hwy: 14, apt: 7, port: 1600, dock: 8 };   // dock: per harbour quay tile (industrial and later)
export const BUILDERS = [3, 3, 4, 6, 9, 14, 20];                     // workers per construction project
export const LOG_CAP = [99, 99, 99, 10, 6, 4, 2];                    // max loggers (machines and new materials replace timber)
export const QUARRY_CAP = [99, 99, 99, 14, 10, 6, 4];
export const HEAT_WOOD = [1, 1, 1, 0, 0, 0, 0];                      // from the industrial era, heat comes from coal and electricity
export const FACTORY_OUT = [0, 0, 0, 16, 34, 60, 110];               // building materials per working factory per month

// Typical populations for the developer showcase (dev era selector) — the planner then builds what that many people need.
export const SHOW_POP = [16, 70, 190, 560, 1700, 5200, 11000];
export const SHOW_YEAR = [10, 26, 62, 105, 150, 205, 270];   // civilization age shown in the developer view (typical organic timings, not a calendar)

export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
