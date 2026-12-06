import { obstacleContains, obstacleOutline, type ArtilleryObstacleKind } from './artillery-obstacles';
export type { ArtilleryObstacleKind } from './artillery-obstacles';
export const ARTILLERY_WIDTH = 1000;
export const ARTILLERY_HEIGHT = 560;
export const ARTILLERY_START_HEALTH = 150;
export const TERRAIN_SAMPLES = 201;
export const ARTILLERY_DRONE_PASS_SECONDS = 8;
export const ARTILLERY_MIN_OBSTACLES = 6;
export const ARTILLERY_MAX_OBSTACLES = 16;
export type ArtilleryWeapon = 'shell' | 'burst' | 'quake' | 'heavy' | 'drill' | 'emp' | 'ricochet' | 'airstrike' | 'bunker' | 'shellshock' | 'hellfire';
export interface ArtilleryPoint { x: number; y: number }
export interface ArtilleryAim { angle: number; power: number; weapon: ArtilleryWeapon; target?: ArtilleryPoint; droneOrigin?: ArtilleryPoint }
export interface ArtilleryTank extends ArtilleryPoint {
  id: number; team: number; name: string; human: boolean; fuel: number; hp: number; shield: number;
  shieldCharges: number; ammo: Record<Exclude<ArtilleryWeapon, 'shell'>, number>; wins: number;
}
export interface ArtillerySceneOptions { seed: number; hillHeight: number; roughness: number; obstacles: number; wind: number }
export interface ArtilleryObstacle { kind: ArtilleryObstacleKind; id: number; x: number; y: number; width: number; height: number; hp: number; maxHp: number }
export const DEFAULT_ARTILLERY_SCENE: Readonly<ArtillerySceneOptions> = Object.freeze({ seed: 1, hillHeight: 70, roughness: 45, obstacles: ARTILLERY_MIN_OBSTACLES, wind: 15 });
export interface ArtilleryEMPTiming { now?: number; empWindowStartsAt?: number }
export const ARTILLERY_EMP_WINDOW_MS = 25000;
export interface ArtilleryRules { practice: boolean; bestOf: 0 | 3 | 5 | 7; turnSeconds: 0 | 15 | 30 | 60 }
export const ARTILLERY_MAX_MOVEMENT = 40;
export interface ArtilleryState {
  airstrike: { unlocked: boolean; used: boolean; healthThreshold: number; turnThreshold: number };
  rules: ArtilleryRules; matchOver: boolean; matchWinner: number | null;
  movementUsed: number; baselineTerrain: number[];
  empWindow?: { actor: number; disabledIds: number[]; deadline: number };
  teamMode: boolean; winningTeam: number | null; obstacles: ArtilleryObstacle[]; scene: ArtillerySceneOptions;
  terrain: number[]; tanks: ArtilleryTank[]; current: number; wind: number; windTick: number; windTurns: number; windHoldTurns: 2 | 3 | 4;
  round: number; revision: number; turn: number; phase: 'aim' | 'over'; winner: number | null;
}
export interface ArtilleryShot {
  droneOrigin?: ArtilleryPoint; target?: ArtilleryPoint; guidanceEndIndex?: number; splitPoint?: ArtilleryPoint; splitIndex?: number; burrowStart?: ArtilleryPoint; burrowStartIndex?: number;
  weapon?: ArtilleryWeapon; bounces?: ArtilleryPoint[]; shockwaves?: (ArtilleryPoint & { radius: number })[];
  path: ArtilleryPoint[]; paths?: ArtilleryPoint[][]; explosions: (ArtilleryPoint & { radius: number })[];
  message: string; damage: { playerId: number; amount: number }[];
}
export interface ArtilleryOptions { players: number; humanCount: number; names?: string[]; rng?: () => number; teamMode?: boolean; teams?: number[]; scene?: Partial<ArtillerySceneOptions>; rules?: Partial<ArtilleryRules> }
export const ARTILLERY_WEAPONS = {
  bunker: { name: 'Bunker Buster', description: 'Bores 130 units at a slight angle through soil or cover before an underground blast.', radius: 48, damage: 28 },
  shellshock: { name: 'Shell Shock', description: 'Splits overhead into five falling bomblets. Cover can intercept the parent.', radius: 17, damage: 14 },
  hellfire: { name: 'Hellfire', description: 'Drone missile lofts upward, briefly steers, then falls in a committed arc. It can miss.', radius: 30, damage: 46 },
  airstrike: { name: 'Airstrike', description: 'One shared late-round strike: three modest missiles across the battlefield.', radius: 24, damage: 24 },
  shell: { name: 'Standard', description: 'Reliable blast. Unlimited ammunition.', radius: 35, damage: 38 },
  burst: { name: 'Burst', description: 'Three shells spread across the target.', radius: 25, damage: 26 },
  quake: { name: 'Quake', description: 'Ground shock damages tanks and cover within 150 units; a smaller 45-unit crater stays at impact.', radius: 45, shockRadius: 150, damage: 47 },
  heavy: { name: 'Heavy', description: '64 damage on a direct hit; compact blast.', radius: 32, damage: 64 },
  drill: { name: 'Drill', description: 'Burrows 45 units into soil. Detonates on tanks or cover.', radius: 40, damage: 34 },
  ricochet: { name: 'Ricochet', description: 'Skips off terrain once or twice, losing speed. Direct hits detonate.', radius: 32, damage: 43 },
  emp: { name: 'EMP', description: 'Shields block EMP completely. Hit an unshielded enemy for one non-EMP bonus shot within 25 seconds.', radius: 90, damage: 17 },
} as const;
export const ARTILLERY_WEAPON_ORDER: readonly ArtilleryWeapon[] = ['shell', 'burst', 'quake', 'heavy', 'drill', 'emp', 'ricochet', 'bunker', 'shellshock', 'hellfire', 'airstrike'];
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
function random(rng: () => number): number {
  const n = rng();
  if (!Number.isFinite(n) || n < 0 || n >= 1) throw new Error('Random source must return a finite value in [0, 1).');
  return n;
}
export function terrainHeight(terrain: number[], x: number): number {
  const index = clamp(x / 5, 0, terrain.length - 1);
  const left = Math.floor(index), right = Math.min(left + 1, terrain.length - 1);
  return terrain[left] + (terrain[right] - terrain[left]) * (index - left);
}
/** Embed broad bases into slopes; narrow tree trunks settle independently of their canopy. */
export function settleArtilleryObstacle(obstacle: ArtilleryObstacle, terrain: number[]): ArtilleryObstacle {
  const base = obstacleOutline(obstacle.kind).filter(point => point.y >= 0.95);
  const left = obstacle.x - obstacle.width / 2 + Math.min(...base.map(point => point.x)) * obstacle.width;
  const right = obstacle.x - obstacle.width / 2 + Math.max(...base.map(point => point.x)) * obstacle.width;
  let ground = Math.max(terrainHeight(terrain, left), terrainHeight(terrain, right));
  for (let x = Math.ceil(left / 5) * 5; x <= right; x += 5) ground = Math.max(ground, terrainHeight(terrain, x));
  const height = obstacle.kind === 'building' ? Math.min(obstacle.height, Math.max(1, ground)) : obstacle.height;
  return { ...obstacle, height, y: ground - height };
}
export function normalizeArtilleryScene(input: Partial<ArtillerySceneOptions> = {}): ArtillerySceneOptions {
  const scene = { ...DEFAULT_ARTILLERY_SCENE };
  for (const key of ['seed', 'hillHeight', 'roughness', 'obstacles', 'wind'] as const) {
    const value = input[key] ?? scene[key];
    if (!Number.isFinite(value)) throw new Error('Scene settings must be finite numbers.');
    const max = key === 'seed' ? 999999 : key === 'obstacles' ? ARTILLERY_MAX_OBSTACLES : key === 'wind' ? 30 : 100;
    scene[key] = clamp(value, key === 'seed' ? 1 : 0, max);
    if (key === 'seed' || key === 'obstacles') scene[key] = Math.round(scene[key]);
  }
  return scene;
}
export function artillerySeededRandom(seed: number): () => number {
  if (!Number.isFinite(seed)) throw new Error('Seed must be finite.');
  let value = seed >>> 0;
  return () => { value = (Math.imul(value, 1664525) + 1013904223) >>> 0; return value / 4294967296; };
}
const BOT_NAME_POOL = ['Nova', 'Comet', 'Vega', 'Orion', 'Pulsar', 'Quasar', 'Nebula', 'Cosmo', 'Astro', 'Photon', 'Ion', 'Zenith', 'Orbit', 'Meteor', 'Eclipse', 'Sirius', 'Andromeda', 'Rocket', 'Vector', 'Flux', 'Titan', 'Echo', 'Blitz', 'Cobalt', 'Rivet', 'Ember', 'Kestrel', 'Solstice', 'Draco', 'Lyra'];
/** Independent seeded names leave terrain, cover and wind generation unchanged. */
export function generateArtilleryBotNames(seed: number, count: number): string[] {
  if (!Number.isFinite(seed) || !Number.isInteger(count) || count < 0 || count > BOT_NAME_POOL.length) throw new Error('Choose a finite seed and 0–30 bot names.');
  const rng = artillerySeededRandom((seed >>> 0) ^ 0x9e3779b9), names = [...BOT_NAME_POOL];
  for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  return names.slice(0, count);
}
export function normalizeArtilleryRules(input: Partial<ArtilleryRules> = {}): ArtilleryRules {
  const rules = { bestOf: input.bestOf ?? 0, turnSeconds: input.turnSeconds ?? 0, practice: input.practice ?? false };
  if (typeof rules.practice !== 'boolean') throw new Error('Practice mode must be a boolean.');
  if (![0, 3, 5, 7].includes(rules.bestOf) || ![0, 15, 30, 60].includes(rules.turnSeconds)) throw new Error('Choose best-of 3, 5, 7 or off, and a 15, 30, 60-second timer or off.');
  return rules;
}
export function createArtilleryGame(options: ArtilleryOptions): ArtilleryState {
  const { players, humanCount, names = [], rng = Math.random, teamMode = players > 2 } = options;
  if (!Number.isInteger(players) || players < 2 || players > 4 || !Number.isInteger(humanCount) || humanCount < 0 || humanCount > players) throw new Error('Choose 2–4 players and a valid human count.');
  if (typeof teamMode !== 'boolean') throw new Error('Invalid team mode.');
  const teams = teamMode ? options.teams ?? Array.from({ length: players }, (_, id) => id % 2) : Array.from({ length: players }, (_, id) => id);
  if (teamMode && (teams.length !== players || teams.some(team => team !== 0 && team !== 1) || !teams.includes(0) || !teams.includes(1))) throw new Error('Teams must assign every player to side 0 or 1, with both sides represented.');
  const rules = normalizeArtilleryRules(options.rules);
  const scene = normalizeArtilleryScene({ ...options.scene, seed: options.scene?.seed ?? 1 + Math.floor(random(rng) * 999999) });
  const sceneRandom = artillerySeededRandom(scene.seed);
  const phase = sceneRandom() * Math.PI * 2;
  const terrain = Array.from({ length: TERRAIN_SAMPLES }, (_, i) => clamp(365 + scene.hillHeight * 1.65 * Math.sin(i / 28 + phase) + scene.roughness * 0.8 * Math.sin(i / 9 + phase * 2), 130, 490));
  const positions = teams.map((team, id) => {
    if (!teamMode) return 100 + id * 800 / (players - 1);
    const count = teams.filter(t => t === team).length;
    const rank = teams.slice(0, id).filter(t => t === team).length;
    return team === 0 ? 90 + rank * 140 / Math.max(1, count - 1) : 770 + rank * 140 / Math.max(1, count - 1);
  });
  // Flat launch pads keep the hull grounded and leave clear space around every barrel.
  positions.forEach(x => { const y = terrainHeight(terrain, x); terrain.forEach((_, i) => { if (Math.abs(i * 5 - x) <= 25) terrain[i] = y; }); });
  const botNames = generateArtilleryBotNames(scene.seed, BOT_NAME_POOL.length).filter(name => !names.slice(0, players).some(explicit => explicit?.trim().toLowerCase() === name.toLowerCase()));
  let botNameIndex = 0;
  const tanks = Array.from({ length: players }, (_, id): ArtilleryTank => {
    const x = positions[id];
    return { id, team: teams[id], name: names[id]?.trim() || (id < humanCount ? `Player ${id + 1}` : botNames[botNameIndex++]), human: id < humanCount, fuel: 100, x, y: terrainHeight(terrain, x) - 9, hp: ARTILLERY_START_HEALTH, shield: 0, shieldCharges: 1, ammo: { burst: 3, quake: 2, heavy: 2, drill: 2, emp: 2, ricochet: 2, bunker: 2, shellshock: 2, hellfire: 1, airstrike: 1 }, wins: 0 };
  });
  const kinds: Exclude<ArtilleryObstacleKind, 'rubble'>[] = ['tree', 'mountain', 'building', 'boulder', 'rock'];
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(sceneRandom() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const dimensions: Record<Exclude<ArtilleryObstacleKind, 'rubble'>, [number, number]> = {
    boulder: [54, 45], rock: [40, 60], tree: [50, 80], mountain: [65, 68], building: [50, 120],
  };
  const sizeClasses = [0, 1, 2];
  for (let i = sizeClasses.length - 1; i > 0; i--) { const j = Math.floor(sceneRandom() * (i + 1)); [sizeClasses[i], sizeClasses[j]] = [sizeClasses[j], sizeClasses[i]]; }
  const specs = Array.from({ length: scene.obstacles }, (_, id) => {
    const kind = kinds[id % kinds.length], [baseWidth, baseHeight] = dimensions[kind];
    const sizeClass = sizeClasses[id % sizeClasses.length];
    const factor = sizeClass === 0 ? 0.45 + sceneRandom() * 0.25 : sizeClass === 1 ? 0.85 + sceneRandom() * 0.25 : 1.3 + sceneRandom() * 0.3;
    return { id, kind, width: Math.max(18, Math.round(baseWidth * factor * (0.95 + sceneRandom() * 0.1))), height: Math.round(clamp(baseHeight * factor * (0.9 + sceneRandom() * 0.2), kind === 'boulder' ? 25 : 35, kind === 'boulder' ? 90 : kind === 'building' ? 240 : 140)), edge: sceneRandom(), hp: 60, maxHp: 60 };
  });
  // Reserve physical launch corridors, not just obstacle-center distances.
  let freeIntervals: { left: number; right: number }[] = [{ left: 8, right: 992 }];
  for (const x of positions) freeIntervals = freeIntervals.flatMap(interval => {
    const left = x - 45, right = x + 45;
    if (right <= interval.left || left >= interval.right) return [interval];
    return [
      ...(interval.left < left ? [{ left: interval.left, right: left }] : []),
      ...(interval.right > right ? [{ left: right, right: interval.right }] : []),
    ];
  });
  const gap = scene.obstacles > 6 ? 4 : 8;
  const pack = (scale: number): ArtilleryObstacle[] | null => {
    const intervals = freeIntervals.map(interval => ({ ...interval }));
    const sized = specs.map(spec => ({ ...spec, width: Math.max(18, Math.round(spec.width * scale)), height: Math.max(18, Math.round(spec.height * scale)) })).sort((a, b) => b.width - a.width || a.id - b.id);
    const placed: ArtilleryObstacle[] = [];
    for (const spec of sized) {
      // Best-fit allocation keeps long lanes intact for the wider pieces.
      const candidates = intervals.filter(interval => interval.right - interval.left >= spec.width).sort((a, b) => (a.right - a.left) - (b.right - b.left));
      const interval = candidates[0];
      if (!interval) return null;
      const x = spec.edge < 0.5 ? interval.left + spec.width / 2 : interval.right - spec.width / 2;
      if (spec.edge < 0.5) interval.left += spec.width + gap; else interval.right -= spec.width + gap;
      const { edge: _edge, ...obstacle } = spec;
      placed.push(settleArtilleryObstacle({ ...obstacle, x, y: 0 }, terrain));
    }
    return placed.sort((a, b) => a.id - b.id);
  };
  // Shrink all pieces together only when needed; preserve their size relationships.
  // At the 18-unit floor every supported layout has ample room for sixteen pieces.
  let obstacles: ArtilleryObstacle[] | null = null;
  for (let attempt = 0; attempt < 40 && obstacles === null; attempt++) obstacles = pack(0.9 ** attempt);
  if (obstacles === null) throw new Error('Unable to place the requested cover density.');

  const supportRandom = artillerySeededRandom(scene.seed ^ 0x5bd1e995);
  const airstrike = { unlocked: false, used: false, healthThreshold: 0.35 + supportRandom() * 0.15, turnThreshold: 18 + Math.floor(supportRandom() * 9) };
  return { airstrike, rules, matchOver: false, matchWinner: null, movementUsed: 0, baselineTerrain: [...terrain], terrain, tanks, obstacles, scene, teamMode, winningTeam: null, current: 0, wind: clamp(Math.round((sceneRandom() * 2 - 1) * scene.wind), -scene.wind, scene.wind) || 0, windTick: 0, windTurns: 0, windHoldTurns: windHoldFor(scene.seed, 1, 0), round: 1, revision: 0, turn: 0, phase: 'aim', winner: null };
}

function turnOrder(state: ArtilleryState): number[] {
  if (!state.teamMode) return state.tanks.map((_, index) => index);
  const sides = [0, 1].map(team => state.tanks.flatMap((tank, index) => tank.team === team ? [index] : []));
  const order: number[] = [];
  for (let i = 0; i < Math.max(sides[0].length, sides[1].length); i++) {
    for (const side of sides) if (side[i] !== undefined) order.push(side[i]);
  }
  return order;
}
function validate(state: ArtilleryState, aim?: ArtilleryAim, revision?: number): void {
  if (state.phase !== 'aim' || state.matchOver) throw new Error('The round is over.');
  if (revision !== undefined && (!Number.isInteger(revision) || revision !== state.revision)) throw new Error('This turn has already changed.');
  if (!Number.isFinite(state.movementUsed) || state.movementUsed < 0 || state.movementUsed > ARTILLERY_MAX_MOVEMENT || state.baselineTerrain.length !== TERRAIN_SAMPLES || state.baselineTerrain.some(v => !Number.isFinite(v)) || !Number.isInteger(state.windTurns) || state.windTurns < 0 || ![2,3,4].includes(state.windHoldTurns) || state.windTurns >= state.windHoldTurns || !Number.isFinite(state.wind) || !Number.isInteger(state.windTick) || state.windTick < 0 || !Number.isFinite(state.scene.wind) || state.scene.wind < 0 || state.scene.wind > 30 || state.terrain.length !== TERRAIN_SAMPLES || state.terrain.some(v => !Number.isFinite(v)) || state.tanks.some(t => ![t.x,t.y,t.fuel,t.hp,t.shield,t.shieldCharges,...ARTILLERY_WEAPON_ORDER.filter(w => w !== 'shell').map(w => t.ammo[w as Exclude<ArtilleryWeapon, 'shell'>])].every(Number.isFinite)) || !state.tanks[state.current] || state.tanks[state.current].hp <= 0) throw new Error('Invalid battlefield.');
  if (state.empWindow) {
    const window = state.empWindow;
    if (!Number.isFinite(window.deadline) || window.actor !== state.tanks[state.current].id || !Array.isArray(window.disabledIds) || window.disabledIds.length === 0 || new Set(window.disabledIds).size !== window.disabledIds.length || window.disabledIds.some(id => !state.tanks.some(tank => tank.id === id && tank.hp > 0 && tank.id !== window.actor && (!state.teamMode || tank.team !== state.tanks[state.current].team)))) throw new Error('Invalid EMP window.');
  }
  if (aim?.weapon === 'hellfire') {
    const target = aim.target, origin = aim.droneOrigin;
    if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y) || target.x < 0 || target.x > ARTILLERY_WIDTH || target.y < 0 || target.y > ARTILLERY_HEIGHT) throw new Error('Mark a finite target inside the battlefield.');
    if (origin && (!Number.isFinite(origin.x) || !Number.isFinite(origin.y) || origin.x < -50 || origin.x > 1050 || origin.y < 30 || origin.y > 100)) throw new Error('Invalid drone launch position.');
  }
  if (aim && (!Number.isFinite(aim.angle) || !Number.isFinite(aim.power) || aim.angle < 5 || aim.angle > 175 || aim.power < 10 || aim.power > 100 || !Object.prototype.hasOwnProperty.call(ARTILLERY_WEAPONS, aim.weapon))) throw new Error('Use angle 5–175, power 10–100 and a valid weapon.');
}
function projectile(state: ArtilleryState, angle: number, power: number, ricochet = false, split = false): { splitVelocity?: ArtilleryPoint; path: ArtilleryPoint[]; bounces: ArtilleryPoint[]; impact: ArtilleryPoint | null; hitKind: 'terrain' | 'tank' | 'obstacle' | null } {
  const tank = state.tanks[state.current], radians = angle * Math.PI / 180;
  let x = tank.x + Math.cos(radians) * 20, y = tank.y - 6 - Math.sin(radians) * 20;
  const bounces: ArtilleryPoint[] = [], bounceLimit = ricochet ? 1 + ((state.scene.seed + state.round + state.turn + tank.id) % 2) : 0;
  let vx = Math.cos(radians) * power * 8, vy = -Math.sin(radians) * power * 8;
  const path: ArtilleryPoint[] = [{ x, y }], dt = 1 / 120;
  for (let step = 0; step < 2400; step++) {
    vx += state.wind * 3 * dt; vy += 220 * dt; x += vx * dt; y += vy * dt;
    if (step % 4 === 0) path.push({ x, y });
    if (y > ARTILLERY_HEIGHT) return { path: [...path, { x, y }], bounces, impact: null, hitKind: null };
    // The frame is a viewport, not a wall. Wind can carry a shot back in.
    // Outside the world there is no clamped edge terrain or target collision.
    if (x < 0 || x > ARTILLERY_WIDTH) continue;
    const hitTank = state.tanks.some(t => t.hp > 0 && (t.id !== tank.id || step > 18) && Math.hypot(x - t.x, y - t.y) <= 13);
    const hitObstacle = state.obstacles.some(o => o.hp > 0 && obstacleContains(o, x, y));
    if (hitTank || hitObstacle || y >= terrainHeight(state.terrain, x)) {
      const impact = { x, y: hitTank || hitObstacle ? y : terrainHeight(state.terrain, x) };
      if (!hitTank && !hitObstacle && bounces.length < bounceLimit) {
        const slope = (terrainHeight(state.terrain, Math.min(1000, x + 2)) - terrainHeight(state.terrain, Math.max(0, x - 2))) / Math.max(0.001, Math.min(1000, x + 2) - Math.max(0, x - 2));
        const length = Math.hypot(slope, 1), nx = slope / length, ny = -1 / length, dot = vx * nx + vy * ny;
        if (dot < -1 && Math.hypot(vx, vy) > 30) {
          bounces.push(impact); path.push(impact);
          vx = (vx - 2 * dot * nx) * 0.65; vy = (vy - 2 * dot * ny) * 0.65;
          x = impact.x + nx * 2; y = impact.y + ny * 2;
          path.push({ x, y }); continue;
        }
      }
      return { path: [...path, impact], bounces, impact, hitKind: hitTank ? 'tank' : hitObstacle ? 'obstacle' : 'terrain' };
    }
    if (split && vy >= 0 && y >= terrainHeight(state.terrain, x) - 80) return { path: [...path, {x,y}], bounces, impact: null, hitKind: null, splitVelocity: { x: vx, y: vy } };
  }
  return { path, bounces, impact: null, hitKind: null };
}
export function hasArtilleryWeapon(state: ArtilleryState, weapon: ArtilleryWeapon): boolean {
  if (state.phase !== 'aim' || state.matchOver || !state.tanks[state.current] || state.tanks[state.current].hp <= 0 || !Object.prototype.hasOwnProperty.call(ARTILLERY_WEAPONS, weapon)) return false;
  if (weapon === 'shell') return true;
  if (weapon === 'emp' && state.empWindow) return false;
  if (state.rules.practice) return true;
  if (weapon === 'airstrike' && (!state.airstrike.unlocked || state.airstrike.used)) return false;
  return state.tanks[state.current].ammo[weapon] > 0;
}
function traceAirstrike(state: ArtilleryState): ArtilleryShot {
  const rng = artillerySeededRandom((state.scene.seed + state.round * 997 + state.turn * 7919 + state.tanks[state.current].id * 65537) ^ 0x27d4eb2d);
  const paths: ArtilleryPoint[][] = [], explosions: (ArtilleryPoint & { radius: number })[] = [];
  for (let missile = 0; missile < 3; missile++) {
    const x = missile * ARTILLERY_WIDTH / 3 + 25 + rng() * (ARTILLERY_WIDTH / 3 - 50), path = [{ x, y: -30 }];
    for (let y = -28; y <= ARTILLERY_HEIGHT; y += 2) {
      if ((y + 28) % 8 === 0) path.push({ x, y });
      const hitTank = state.tanks.some(tank => tank.hp > 0 && Math.hypot(x - tank.x, y - tank.y) <= 13);
      const hitCover = state.obstacles.some(obstacle => obstacle.hp > 0 && obstacleContains(obstacle, x, y));
      if (hitTank || hitCover || y >= terrainHeight(state.terrain, x)) {
        const impact = { x, y: hitTank || hitCover ? y : terrainHeight(state.terrain, x) };
        path.push(impact); explosions.push({ ...impact, radius: ARTILLERY_WEAPONS.airstrike.radius }); break;
      }
    }
    paths.push(path);
  }
  return { weapon: 'airstrike', path: paths[1], paths, explosions, shockwaves: [], bounces: [], damage: [], message: 'Airstrike: three missiles inbound!' };
}
function updateAirstrike(state: ArtilleryState): void {
  if (state.phase !== 'aim' || state.airstrike.unlocked || state.airstrike.used) return;
  const healthRatio = state.tanks.reduce((sum, tank) => sum + Math.max(0, tank.hp), 0) / (state.tanks.length * ARTILLERY_START_HEALTH);
  if (healthRatio <= state.airstrike.healthThreshold || state.turn >= state.airstrike.turnThreshold) state.airstrike.unlocked = true;
}

/** Presentation clock only: one eight-second rightward flyover, remaining offscreen when complete. */
export function getArtilleryDronePosition(_state: ArtilleryState, elapsedSeconds: number): ArtilleryPoint {
  if (!Number.isFinite(elapsedSeconds)) throw new Error('Drone clock must be finite.');
  return { x: -40 + clamp(elapsedSeconds / ARTILLERY_DRONE_PASS_SECONDS, 0, 1) * 1080, y: 60 };
}
function payloadImpact(state: ArtilleryState, point: ArtilleryPoint): ArtilleryPoint | null {
  if (point.x < 0 || point.x > ARTILLERY_WIDTH) return null;
  if (state.tanks.some(t => t.hp > 0 && Math.hypot(point.x-t.x,point.y-t.y)<=13) || state.obstacles.some(o=>o.hp>0 && obstacleContains(o,point.x,point.y))) return {...point};
  const ground = terrainHeight(state.terrain, point.x);
  return point.y >= ground ? {x:point.x,y:ground} : null;
}
function traceHellfire(state: ArtilleryState, aim: ArtilleryAim): ArtilleryShot {
  const target = {...aim.target!}, droneOrigin = {...(aim.droneOrigin ?? getArtilleryDronePosition(state,0))};
  const path = [{...droneOrigin}], dt = 1/120, speed = 300;
  let x=droneOrigin.x,y=droneOrigin.y,heading=65*Math.PI/180, budget=55*Math.PI/180, vx=Math.cos(heading)*speed,vy=Math.sin(heading)*speed;
  let guidanceEndIndex: number | undefined, impact: ArtilleryPoint | null = payloadImpact(state,droneOrigin);
  for(let step=0;step<2400 && !impact;step++) {
    const time=step*dt;
    if(time>=0.12 && time<1.4 && budget>0) {
      const desired=Math.atan2(target.y-y,target.x-x), delta=Math.atan2(Math.sin(desired-heading),Math.cos(desired-heading));
      const correction=clamp(delta,-Math.min(90*Math.PI/180*dt,budget),Math.min(90*Math.PI/180*dt,budget));
      heading+=correction; budget-=Math.abs(correction); vx=Math.cos(heading)*speed;vy=Math.sin(heading)*speed;
    }
    if(time>=1.4 && guidanceEndIndex===undefined) {path.push({x,y});guidanceEndIndex=path.length-1;}
    x+=vx*dt;y+=vy*dt;
    if(step%4===0) path.push({x,y});
    if(y>ARTILLERY_HEIGHT || x < -100 || x > ARTILLERY_WIDTH+100) break;
    impact=payloadImpact(state,{x,y});
  }
  path.push(impact ?? {x,y});
  return {weapon:'hellfire',target,droneOrigin,guidanceEndIndex,path,paths:[path],explosions:impact?[{...impact,radius:30}]:[],damage:[],message:impact?'Hellfire impact!':'Hellfire missed the battlefield.'};
}
function traceShellShock(state: ArtilleryState, aim: ArtilleryAim): ArtilleryShot {
  const parent=projectile(state,aim.angle,aim.power,false,true), explosions: ArtilleryShot['explosions']=[];
  if(!parent.splitVelocity) return {weapon:'shellshock',path:parent.path,paths:[parent.path],explosions:parent.impact?[{...parent.impact,radius:17}]:[],damage:[],message:parent.impact?'Shell Shock intercepted before splitting.':'Shell Shock missed the battlefield.'};
  const splitPoint={...parent.path[parent.path.length-1]}, splitIndex=parent.path.length-1;
  const paths=[-2,-1,0,1,2].map(spread=>{
    const path=[...parent.path];let x=splitPoint.x,y=splitPoint.y,vx=parent.splitVelocity!.x*0.28+spread*55,vy=Math.max(35,parent.splitVelocity!.y*0.25);
    for(let step=0;step<2400;step++){
      vx+=state.wind*3/120;vy+=220/120;x+=vx/120;y+=vy/120;
      if(step%4===0) path.push({x,y});
      if(y>ARTILLERY_HEIGHT) {path.push({x,y});break;}
      const impact=payloadImpact(state,{x,y});if(impact){path.push(impact);explosions.push({...impact,radius:17});break;}
    }
    return path;
  });
  return {weapon:'shellshock',path:paths[2],paths,splitPoint,splitIndex,explosions,damage:[],message:'Shell Shock: five bomblets away!'};
}

export function traceShot(state: ArtilleryState, aim: ArtilleryAim): ArtilleryShot {
  validate(state, aim);
  if (aim.weapon === 'airstrike') { if (!hasArtilleryWeapon(state, 'airstrike')) throw new Error('The shared airstrike is locked or already used.'); return traceAirstrike(state); }
  if (aim.weapon === 'hellfire') return traceHellfire(state, aim);
  if (aim.weapon === 'shellshock') return traceShellShock(state, aim);
  const main = projectile(state, aim.angle, aim.power, aim.weapon === 'ricochet');
  const angles = aim.weapon === 'burst' ? [-4, 0, 4] : [0];
  const flights = angles.map(offset => {
    const flight = offset === 0 ? main : projectile(state, clamp(aim.angle + offset, 5, 175), aim.power);
    if (!flight.impact || (aim.weapon === 'bunker' ? flight.hitKind === 'tank' : aim.weapon !== 'drill' || flight.hitKind !== 'terrain')) return flight;
    const start = flight.impact, depth = Math.max(0, Math.min(aim.weapon === 'bunker' ? 130 : 45, 550 - start.y));
    const path = [...flight.path];
    const previous = [...flight.path].reverse().find(point => Math.abs(point.x - start.x) > 1e-8);
    const direction = Math.sign(previous ? start.x - previous.x : Math.cos(aim.angle * Math.PI / 180)) || 1;
    const slope = aim.weapon === 'bunker' ? direction * Math.tan(14 * Math.PI / 180) : 0;
    let impact: ArtilleryPoint | null = { x: start.x + slope * depth, y: start.y + depth };
    for (let travelled = Math.min(5, depth); travelled <= depth; travelled = Math.min(travelled + 5, depth)) {
      const point = { x: start.x + slope * travelled, y: start.y + travelled };
      path.push(point);
      if (point.x < 0 || point.x > ARTILLERY_WIDTH) { impact = null; break; }
      if (aim.weapon === 'bunker' && state.tanks.some(tank => tank.hp > 0 && Math.hypot(point.x - tank.x, point.y - tank.y) <= 13)) { impact = point; break; }
      if (travelled === depth) break;
    }
    return { ...flight, path, impact };
  });
  const explosions = flights.flatMap(flight => {
    const impact = flight.impact;
    return impact ? [{ ...impact, radius: ARTILLERY_WEAPONS[aim.weapon].radius }] : [];
  });
  const shockwaves = aim.weapon === 'quake' ? explosions.map(explosion => ({ x: explosion.x, y: terrainHeight(state.terrain, explosion.x), radius: ARTILLERY_WEAPONS.quake.shockRadius })) : [];
  return { ...(aim.weapon === 'bunker' && main.impact && main.hitKind !== 'tank' ? { burrowStart: { ...main.impact }, burrowStartIndex: main.path.findIndex(point => point.x === main.impact!.x && point.y === main.impact!.y) } : {}), shockwaves, weapon: aim.weapon, bounces: flights.flatMap(flight => flight.bounces), path: flights[aim.weapon === 'burst' ? 1 : 0].path, paths: flights.map(flight => flight.path), explosions, damage: [], message: explosions.length ? aim.weapon === 'emp' ? 'EMP pulse! Shielded tanks are immune.' : aim.weapon === 'drill' && main.hitKind === 'terrain' ? 'Drill burrowed into the soil!' : 'Impact!' : 'Shot missed the battlefield.' };
}
export function getTrajectory(state: ArtilleryState, aim: ArtilleryAim): ArtilleryPoint[] { return traceShot(state, aim).path; }
function clone(state: ArtilleryState): ArtilleryState { return { ...state, airstrike: { ...state.airstrike }, rules: { ...state.rules }, baselineTerrain: [...state.baselineTerrain], ...(state.empWindow ? { empWindow: { ...state.empWindow, disabledIds: [...state.empWindow.disabledIds] } } : {}), scene: { ...state.scene }, obstacles: state.obstacles.map(o => ({ ...o })), terrain: [...state.terrain], tanks: state.tanks.map(t => ({ ...t, ammo: { ...t.ammo } })) }; }
function windHoldFor(seed: number, round: number, tick: number): 2 | 3 | 4 {
  const rng = artillerySeededRandom((seed + round * 997 + tick * 7919) ^ 0x45d9f3b);
  return (2 + Math.floor(rng() * 3)) as 2 | 3 | 4;
}
function completeWindTurn(state: ArtilleryState): void {
  state.windTurns++;
  if (state.windTurns < state.windHoldTurns) return;
  state.windTurns = 0; state.windTick++;
  const rng = artillerySeededRandom((state.scene.seed + state.round * 65537 + state.windTick * 7919) ^ 0x9e3779b9);
  let wind = clamp(Math.round((rng() * 2 - 1) * state.scene.wind), -state.scene.wind, state.scene.wind) || 0;
  if (state.scene.wind > 0 && wind === state.wind) wind = wind === 0 ? state.scene.wind : -wind;
  state.wind = wind; state.windHoldTurns = windHoldFor(state.scene.seed, state.round, state.windTick);
}
/** Compatibility entry point: weather advances only when an ordinary turn completes. */
export function advanceArtilleryWind(state: ArtilleryState, expectedRevision?: number): ArtilleryState {
  validate(state, undefined, expectedRevision);
  return state;
}
export function activateShield(state: ArtilleryState, expectedRevision?: number): ArtilleryState {
  validate(state, undefined, expectedRevision);
  if (state.tanks[state.current].shieldCharges <= 0) throw new Error('Shield already used this round.');
  const next = clone(state), tank = next.tanks[next.current];
  tank.shield = 50; tank.shieldCharges--; next.revision++;
  return next;
}
function resolveRound(state: ArtilleryState): boolean {
  const alive = state.tanks.filter(t => t.hp > 0);
  const survivingSides = [...new Set(alive.map(t => state.teamMode ? t.team : t.id))];
  if (survivingSides.length <= 1 || state.turn >= 80) {
    state.phase = 'over';
    const scores = survivingSides.map(side => ({ side, hp: alive.filter(t => (state.teamMode ? t.team : t.id) === side).reduce((sum, tank) => sum + tank.hp, 0) })).sort((a, b) => b.hp - a.hp);
    const winningSide = scores.length === 1 || (scores.length > 1 && scores[0].hp > scores[1].hp) ? scores[0].side : null;
    const winner = winningSide === null ? null : alive.find(t => (state.teamMode ? t.team : t.id) === winningSide)!;
    state.winningTeam = state.teamMode ? winningSide : null;
    state.winner = winner?.id ?? null;
    if (winner) state.tanks.forEach(t => { if (state.teamMode ? t.team === winningSide : t.id === winner.id) t.wins++; });
    if (winner && state.rules.bestOf > 0 && winner.wins >= Math.ceil(state.rules.bestOf / 2)) {
      state.matchOver = true; state.matchWinner = winningSide;
    }
    return true;

  }
  return false;
}
function advanceCurrent(state: ArtilleryState): void {
  state.movementUsed = 0; completeWindTurn(state);
  const order = turnOrder(state);
  do { state.current = order[(order.indexOf(state.current) + 1) % order.length]; } while (state.tanks[state.current].hp <= 0);
}
export function expireArtilleryEMPWindow(state: ArtilleryState, now: number = Date.now()): ArtilleryState {
  if (!Number.isFinite(now)) throw new Error('EMP clock must be finite.');
  if (!state.empWindow) return state;
  if (state.phase === 'over') { const next = clone(state); delete next.empWindow; next.revision++; return next; }
  validate(state);
  if (now < state.empWindow.deadline) return state;
  const next = clone(state); delete next.empWindow; advanceCurrent(next); next.revision++;
  return next;
}
export function fireArtilleryShot(state: ArtilleryState, aim: ArtilleryAim, expectedRevision?: number, timing: ArtilleryEMPTiming = {}): { state: ArtilleryState; shot: ArtilleryShot } {
  validate(state, aim, expectedRevision);
  const now = timing.now ?? Date.now(), startsAt = timing.empWindowStartsAt ?? now;
  if (!Number.isFinite(now) || !Number.isFinite(startsAt) || !Number.isFinite(startsAt + ARTILLERY_EMP_WINDOW_MS)) throw new Error('EMP clock must be finite.');
  if (state.empWindow && now >= state.empWindow.deadline) throw new Error('The EMP bonus window expired. Advance to the next turn.');
  if (state.empWindow && aim.weapon === 'emp') throw new Error('EMP cannot be used for an EMP bonus shot.');
  if (!hasArtilleryWeapon(state, aim.weapon)) throw new Error('That weapon is empty.');
  const shot = traceShot(state, aim), next = clone(state), actor = next.tanks[next.current];
  delete next.empWindow;
  const disabledIds = new Set<number>();
  if (!state.rules.practice) {
    if (aim.weapon === 'airstrike') { next.airstrike.used = true; next.tanks.forEach(tank => tank.ammo.airstrike = 0); }
    else if (aim.weapon !== 'shell') actor.ammo[aim.weapon]--;
  }
  const deal = (tank: ArtilleryTank, amount: number, bypassShield = false, environmental = false) => {
    if (!environmental && next.teamMode && tank.id !== actor.id && tank.team === actor.team) return;
    if (tank.hp <= 0 || amount <= 0) return;
    const absorbed = bypassShield ? 0 : Math.min(tank.shield, amount);
    tank.shield -= absorbed; tank.hp = Math.max(0, tank.hp - (amount - absorbed));
  };
  const quakeDamage = (distance: number) => distance <= ARTILLERY_WEAPONS.quake.shockRadius ? Math.round(ARTILLERY_WEAPONS.quake.damage * (1 - 0.65 * distance / ARTILLERY_WEAPONS.quake.shockRadius)) : 0;
  for (const explosion of shot.explosions) {
    const shockY = terrainHeight(state.terrain, explosion.x);
    for (const tank of next.tanks) {
      const distance = Math.hypot(tank.x - explosion.x, tank.y - (aim.weapon === 'quake' ? shockY : explosion.y));
      const damage = aim.weapon === 'quake' ? quakeDamage(distance) : Math.round(ARTILLERY_WEAPONS[aim.weapon].damage * clamp(1 - Math.max(0, distance - 13) / explosion.radius, 0, 1));
      const beforeHP = tank.hp, beforeShield = tank.shield;
      if (aim.weapon === 'emp' && tank.shield > 0) continue;
      deal(tank, damage);
      if (aim.weapon === 'emp' && tank.hp > 0 && tank.id !== actor.id && (!next.teamMode || tank.team !== actor.team) && (tank.hp < beforeHP || tank.shield < beforeShield)) disabledIds.add(tank.id);
    }
    if (aim.weapon === 'emp') continue;
    for (const obstacle of next.obstacles) {
      const dx = Math.max(0, Math.abs(explosion.x - obstacle.x) - obstacle.width / 2);
      const damageY = aim.weapon === 'quake' ? shockY : explosion.y;
      const dy = Math.max(obstacle.y - damageY, 0, damageY - (obstacle.y + obstacle.height));
      const damage = aim.weapon === 'quake' ? quakeDamage(Math.hypot(dx, dy)) : Math.round(ARTILLERY_WEAPONS[aim.weapon].damage * clamp(1 - Math.hypot(dx, dy) / explosion.radius, 0, 1));
      obstacle.hp = Math.max(0, obstacle.hp - damage);
    }
    next.terrain = next.terrain.map((height, i) => {
      const dx = i * 5 - explosion.x;
      return Math.abs(dx) < explosion.radius ? Math.min(540, Math.max(height, explosion.y + Math.sqrt(explosion.radius ** 2 - dx ** 2))) : height;
    });
  }
  if (aim.weapon !== 'emp') for (const tank of next.tanks) {
    const y = terrainHeight(next.terrain, tank.x) - 9;
    const fallDamage = Math.floor(Math.max(0, y - tank.y - 20) * 0.6);
    deal(tank, aim.weapon === 'bunker' ? Math.min(12, fallDamage) : fallDamage, true); tank.y = y;
  }
  if (aim.weapon !== 'emp') for (const obstacle of next.obstacles) {
    const y = settleArtilleryObstacle(obstacle, next.terrain).y;
    obstacle.hp = Math.max(0, obstacle.hp - Math.floor(Math.max(0, y - obstacle.y - 20) * 0.6));
    obstacle.y = y;
  }
  // Collapse only after every blast and terrain-settling effect has resolved.
  // Fresh rubble therefore survives the shot that destroys its building.
  next.obstacles = next.obstacles.map(obstacle => obstacle.kind === 'building' && obstacle.hp <= 0 && state.obstacles.some(original => original.id === obstacle.id && original.kind === 'building' && original.hp > 0)
    ? settleArtilleryObstacle({ ...obstacle, kind: 'rubble', height: clamp(Math.round(obstacle.height * 0.25), 8, 24), hp: 30, maxHp: 30 }, next.terrain)
    : obstacle);
  next.turn++; next.revision++;
  if (next.turn > 40) {
    const storm = 3 + Math.floor((next.turn - 40) / 4);
    next.tanks.forEach(tank => deal(tank, storm, true, true));
    shot.message += ` Storm deals ${storm} damage to all tanks.`;
  }
  shot.damage = next.tanks.flatMap((tank, i) => state.tanks[i].hp > tank.hp ? [{ playerId: tank.id, amount: state.tanks[i].hp - tank.hp }] : []);
  if (shot.damage.length) shot.message += ` ${shot.damage.map(d => `${next.tanks.find(t => t.id === d.playerId)!.name}: −${d.amount} HP`).join('; ')}.`;
  if (resolveRound(next)) {
    shot.message += next.turn >= 80 ? ' Turn limit reached.' : '';
    const winner = next.tanks.find(tank => tank.id === next.winner);
    shot.message += winner ? (next.teamMode ? ' Team ' + (next.winningTeam! + 1) + ' wins the round!' : ' ' + winner.name + ' wins the round!') : ' The round is a draw.';
    if (next.matchOver) shot.message += ' Match complete!';
  } else {
    const disabled = [...disabledIds].filter(id => next.tanks.some(tank => tank.id === id && tank.hp > 0));
    if (aim.weapon === 'emp' && actor.hp > 0 && disabled.length > 0) {
      next.empWindow = { actor: actor.id, disabledIds: disabled, deadline: startsAt + ARTILLERY_EMP_WINDOW_MS };
      shot.message += ' Enemies disabled: fire one non-EMP bonus shot within 25 seconds!';
    } else advanceCurrent(next);
  }
  updateAirstrike(next);
  return { state: next, shot };
}
export function nextArtilleryRound(state: ArtilleryState, _rng?: () => number): ArtilleryState {
  if (state.matchOver) throw new Error('The match is complete. Start a new match.');
  if (state.phase !== 'over') throw new Error('Finish this round first.');
  const next = createArtilleryGame({ players: state.tanks.length, humanCount: state.tanks.filter(t => t.human).length, names: state.tanks.map(t => t.name), rules: state.rules, teamMode: state.teamMode, teams: state.tanks.map(t => t.team), scene: { ...state.scene, seed: (state.scene.seed + 7918) % 999999 + 1 } });
  next.round = state.round + 1; next.windHoldTurns = windHoldFor(next.scene.seed, next.round, 0); next.revision = state.revision + 1; next.current = turnOrder(next)[(next.round - 1) % next.tanks.length];
  next.tanks.forEach((tank, i) => { tank.wins = state.tanks[i].wins; tank.human = state.tanks[i].human; });
  return next;
}
export const fire = fireArtilleryShot;
export const nextRound = nextArtilleryRound;








/** Passing consumes a real turn, so repeated timeouts still trigger the storm and round limit. */
export function skipArtilleryTurn(state: ArtilleryState, expectedRevision?: number): ArtilleryState {
  validate(state, undefined, expectedRevision);
  if (state.empWindow) throw new Error('Use EMP expiry to end the bonus window.');
  const next = clone(state); next.turn++; next.revision++;
  if (next.turn > 40) {
    const storm = 3 + Math.floor((next.turn - 40) / 4);
    next.tanks.forEach(tank => { tank.hp = Math.max(0, tank.hp - storm); });
  }
  if (!resolveRound(next)) { advanceCurrent(next); }
  updateAirstrike(next);
  return next;
}
function segmentHitsHull(a: ArtilleryPoint, b: ArtilleryPoint, left: number, right: number, top: number, bottom: number): boolean {
  let first = 0, last = 1;
  for (const [origin, delta, low, high] of [[a.x, b.x - a.x, left, right], [a.y, b.y - a.y, top, bottom]]) {
    if (Math.abs(delta) < 1e-10) { if (origin < low || origin > high) return false; continue; }
    const t1 = (low - origin) / delta, t2 = (high - origin) / delta;
    first = Math.max(first, Math.min(t1, t2)); last = Math.min(last, Math.max(t1, t2));
    if (first > last) return false;
  }
  return true;
}
function coverBlocksHull(obstacle: ArtilleryObstacle, x: number, y: number): boolean {
  if (obstacle.hp <= 0 || obstacle.x + obstacle.width / 2 < x - 14 || obstacle.x - obstacle.width / 2 > x + 14 || obstacle.y + obstacle.height < y - 8 || obstacle.y > y + 8) return false;
  if ([[-14,-8],[-14,8],[14,-8],[14,8]].some(([dx,dy]) => obstacleContains(obstacle, x + dx, y + dy))) return true;
  const points = obstacleOutline(obstacle.kind).map(point => ({ x: obstacle.x - obstacle.width / 2 + point.x * obstacle.width, y: obstacle.y + point.y * obstacle.height }));
  return points.some((point, i) => segmentHitsHull(point, points[(i + 1) % points.length], x - 14, x + 14, y - 8, y + 8));
}
/** One fuel per unit; forty units per turn. No climbing out of a crater deeper than eighteen units. */
export function moveArtilleryTank(state: ArtilleryState, direction: -1 | 1, distance = 20, expectedRevision?: number, now = Date.now()): ArtilleryState {
  validate(state, undefined, expectedRevision);
  if ((direction !== -1 && direction !== 1) || !Number.isFinite(distance) || distance < 0 || !Number.isFinite(now)) throw new Error('Choose left or right and a finite nonnegative distance.');
  if (state.empWindow && now >= state.empWindow.deadline) throw new Error('The EMP bonus window expired. Advance to the next turn.');
  const tank = state.tanks[state.current];
  let x = tank.x, y = tank.y, travelled = 0;
  const budget = Math.min(distance, tank.fuel, ARTILLERY_MAX_MOVEMENT - state.movementUsed);
  const depth = (at: number) => terrainHeight(state.terrain, at) - terrainHeight(state.baselineTerrain, at);
  let trapped = depth(x) > 18;
  while (travelled < budget - 1e-9) {
    const step = Math.min(1, budget - travelled), candidateX = x + direction * step;
    if (candidateX < 14 || candidateX > ARTILLERY_WIDTH - 14) break;
    const candidateY = terrainHeight(state.terrain, candidateX) - 9, rise = y - candidateY, drop = candidateY - y;
    if (rise > 1.5 * step + 1e-8 || drop > 3 * step + 1e-8 || (trapped && depth(candidateX) <= 18)) break;
    if (state.tanks.some(other => other.id !== tank.id && other.hp > 0 && Math.abs(other.x - candidateX) < 40)) break;
    if (state.obstacles.some(obstacle => coverBlocksHull(obstacle, candidateX, candidateY))) break;
    x = candidateX; y = candidateY; travelled += step; trapped ||= depth(x) > 18;
  }
  if (travelled <= 0) return state;
  const next = clone(state), moved = next.tanks[next.current];
  moved.x = x; moved.y = y; moved.fuel = Math.max(0, moved.fuel - travelled);
  next.movementUsed += travelled; next.revision++;
  return next;
}
