import type { TankAppearanceId } from '../utils/artillery-tank-appearance';
import { materialForObstacle, MATERIAL_PROFILES, createStructureSupports, damageStructureSupports, type ArtilleryMaterial, type StructureSupport } from './artillery-materials';
import {createGuidedFlight,stepGuidedFlight,advanceGuidedInterceptor,GUIDED_STEP,GUIDED_MAX_STEPS,type GuidedFlight} from './artillery-guided';
import { obstacleContains, obstacleOutline, obstacleSegmentContact, type ArtilleryObstacleKind } from './artillery-obstacles';
export type { ArtilleryObstacleKind } from './artillery-obstacles';
export const ARTILLERY_WIDTH = 1000;
export const ARTILLERY_HEIGHT = 560;
export const ARTILLERY_START_HEALTH = 150;
export const TERRAIN_SAMPLES = 201;
export const ARTILLERY_DRONE_PASS_SECONDS = 8;
export const ARTILLERY_AIR_DEFENSE_INTERCEPT_MS = 2400;
export const ARTILLERY_AIR_DEFENSE_RADIUS = 240;
export const ARTILLERY_AIR_DEFENSE_WARNING_MS = 450;
export const ARTILLERY_GUIDED_INTERCEPTOR_READY_MS = 1600;
export const ARTILLERY_MIN_OBSTACLES = 8;
export const ARTILLERY_MAX_OBSTACLES = 16;
export type ArtilleryWeapon = 'guided' | 'grenade' | 'watermelon' | 'shell' | 'burst' | 'quake' | 'heavy' | 'drill' | 'emp' | 'ricochet' | 'airstrike' | 'bunker' | 'shellshock' | 'hellfire';
export interface ArtilleryPoint { x: number; y: number }
export interface ArtilleryAim { guidedTargets?: ArtilleryPoint[]; angle: number; power: number; weapon: ArtilleryWeapon; target?: ArtilleryPoint; droneOrigin?: ArtilleryPoint }
export interface ArtilleryTank extends ArtilleryPoint {
  appearance?: TankAppearanceId;
  id: number; team: number; name: string; human: boolean; fuel: number; hp: number; shield: number;
  crabWalkArmed: boolean; crabWalkCharges: number; shieldCharges: number; shieldTurns: number; airDefenseTurns: number; airDefenseCharges: number; airDefenseAmmo: number; empTurns: number; ammo: Record<Exclude<ArtilleryWeapon, 'shell'>, number>; wins: number; score: number; watermelonClaimed?: boolean;
}
export interface ArtillerySceneOptions { seed: number; hillHeight: number; roughness: number; obstacles: number; trees: number; alienFormations?: boolean; wind: number }
export interface ArtilleryObstacle { material?: ArtilleryMaterial; supports?: StructureSupport[]; shedLevel?: number; kind: ArtilleryObstacleKind; houseStyle?: number; id: number; x: number; y: number; width: number; height: number; hp: number; maxHp: number }
export const DEFAULT_ARTILLERY_SCENE: Readonly<ArtillerySceneOptions> = Object.freeze({ seed: 1, hillHeight: 70, roughness: 45, obstacles: ARTILLERY_MIN_OBSTACLES, trees: 2, alienFormations: false, wind: 15 });
export interface ArtilleryEMPTiming { now?: number; empWindowStartsAt?: number }
export const ARTILLERY_EMP_WINDOW_MS = 25000;
export interface ArtilleryRules { practice: boolean; bestOf: 0 | 3 | 5 | 7; turnSeconds: 0 | 15 | 30 | 60 }
export const ARTILLERY_MAX_MOVEMENT = 40;
export interface ArtilleryState {
  moonFallen?: boolean;
  airstrike: { unlocked: boolean; used: boolean; healthThreshold: number; turnThreshold: number };
  rules: ArtilleryRules; matchOver: boolean; matchWinner: number | null;
  roundEndReason?: string; lastTurnMessage?: string;
  movementUsed: number; baselineTerrain: number[];
  empWindow?: { actor: number; disabledIds: number[]; deadline: number };
  teamMode: boolean; winningTeam: number | null; obstacles: ArtilleryObstacle[]; scene: ArtillerySceneOptions;
  terrain: number[]; tanks: ArtilleryTank[]; current: number; wind: number; windTick: number; windTurns: number; windHoldTurns: 2 | 3 | 4;
  round: number; revision: number; turn: number; phase: 'aim' | 'over'; winner: number | null;
}
export interface ArtilleryEvasion { tankId: number; from: ArtilleryPoint; to: ArtilleryPoint; pathIndex: number; triggerIndex: number; triggerProgress: number }
export interface ArtilleryShot {
  aimDisruptions?: {playerId:number;strength:number;angleDelta:number;powerDelta:number}[];
  airDefenseTankId?: number;
  collapses?: number[];
  moon?: ArtilleryPoint;
  evasions?: ArtilleryEvasion[];
  /** Uniform path samples span this fuse; explosions resolve only after its final sample. */
  fuseDurationMs?: number;
  droneOrigin?: ArtilleryPoint; target?: ArtilleryPoint; guidanceEndIndex?: number; splitPoint?: ArtilleryPoint; splitIndex?: number; burrowStart?: ArtilleryPoint; burrowStartIndex?: number;
  weapon?: ArtilleryWeapon; bounces?: ArtilleryPoint[]; shockwaves?: (ArtilleryPoint & { radius: number })[];
  path: ArtilleryPoint[]; paths?: ArtilleryPoint[][]; explosions: (ArtilleryPoint & { radius: number })[];
  message: string; damage: { playerId: number; amount: number }[];
}
export interface ArtilleryOptions { players: number; humanCount: number; names?: string[]; rng?: () => number; teamMode?: boolean; teams?: number[]; scene?: Partial<ArtillerySceneOptions>; rules?: Partial<ArtilleryRules> }
export const ARTILLERY_WEAPONS = {
  guided: {name:'Guided Missile',description:'Rises from the tank after a local countdown. Steer with the pointer or drag; turns are limited. EMP disables guidance.',radius:30,damage:42},
  watermelon: { name: 'Watermelon', description: 'A secret one-use fruit shell. Splashes into a juicy pink blast with a compact radius.', radius: 35, damage: 30 },
  grenade: { name: 'Grenade', description: 'Lobs and rolls along the ground for a five-second fuse. Ricochets off cover with reduced speed before it explodes.', radius: 28, damage: 28 },
  bunker: { name: 'Bunker Buster', description: 'Bores 130 units at a slight angle through soil or cover before an underground blast.', radius: 48, damage: 28 },
  shellshock: { name: 'Shell Shock', description: 'Splits overhead into five falling bomblets. Cover can intercept the parent.', radius: 17, damage: 14 },
  hellfire: { name: 'Hellfire', description: 'Drone missile lofts upward, briefly steers, then falls in a committed arc. It can miss.', radius: 30, damage: 46 },
  airstrike: { name: 'Airstrike', description: 'One late-round strike per tank: two bursts of three missiles across the battlefield.', radius: 24, damage: 36 },
  shell: { name: 'Standard', description: 'Reliable blast. Unlimited ammunition.', radius: 35, damage: 38 },
  burst: { name: 'Burst', description: 'Three shells spread across the target.', radius: 25, damage: 26 },
  quake: { name: 'Quake', description: 'Ground shock damage fades from full strength at the epicenter to zero at 150 units, disrupting nearby aim in proportion to the shock. A smaller 45-unit crater stays at impact.', radius: 45, shockRadius: 150, damage: 47 },
  heavy: { name: 'Heavy', description: '64 damage on a direct hit; compact blast.', radius: 32, damage: 64 },
  drill: { name: 'Drill', description: 'Burrows 45 units into soil. Detonates on tanks or cover.', radius: 40, damage: 34 },
  ricochet: { name: 'Ricochet', description: 'Bounces off terrain and obstacle surfaces once or twice, losing speed. Tank and shield hits detonate.', radius: 32, damage: 43 },
  emp: { name: 'EMP', description: 'Damages unshielded enemies and disables their Airstrike, Hellfire and Guided Missile for their next two turns. Shields block EMP completely.', radius: 45, damage: 24 },
} as const;
export const ARTILLERY_WEAPON_ORDER: readonly ArtilleryWeapon[] = ['shell', 'grenade', 'watermelon', 'burst', 'quake', 'heavy', 'emp', 'ricochet', 'bunker', 'shellshock', 'hellfire', 'guided', 'airstrike'];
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
/** Keep structures above the highest ground under their footprint; natural cover can nest into slopes. */
export function settleArtilleryObstacle(obstacle: ArtilleryObstacle, terrain: number[]): ArtilleryObstacle {
  const base = obstacleOutline(obstacle.kind).filter(point => point.y >= 0.95);
  const left = obstacle.x - obstacle.width / 2 + Math.min(...base.map(point => point.x)) * obstacle.width;
  const right = obstacle.x - obstacle.width / 2 + Math.max(...base.map(point => point.x)) * obstacle.width;
  const structure = obstacle.kind === 'building' || obstacle.kind === 'house' || obstacle.kind === 'tower' || obstacle.kind === 'bridge';
  let ground = structure
    ? Math.min(terrainHeight(terrain, left), terrainHeight(terrain, right))
    : Math.max(terrainHeight(terrain, left), terrainHeight(terrain, right));
  for (let x = Math.ceil(left / 5) * 5; x <= right; x += 5) {
    // A valley beneath an open span does not pull its intact feet down.
    if ((obstacle.kind === 'bridge' || obstacle.kind === 'tower') && !obstacleContains(obstacle, x, obstacle.y + obstacle.height)) continue;
    ground = structure ? Math.min(ground, terrainHeight(terrain, x)) : Math.max(ground, terrainHeight(terrain, x));
  }
  const height = obstacle.kind === 'building' ? Math.min(obstacle.height, Math.max(1, ground)) : obstacle.height;
  return { ...obstacle, height, y: ground - height };
}
export function normalizeArtilleryScene(input: Partial<ArtillerySceneOptions> = {}): ArtillerySceneOptions {
  const scene = { ...DEFAULT_ARTILLERY_SCENE };
  for (const key of ['seed', 'hillHeight', 'roughness', 'obstacles', 'trees', 'wind'] as const) {
    const value = input[key] ?? scene[key];
    if (!Number.isFinite(value)) throw new Error('Scene settings must be finite numbers.');
    const max = key === 'seed' ? 999999 : key === 'obstacles' ? ARTILLERY_MAX_OBSTACLES : key === 'trees' ? scene.obstacles : key === 'wind' ? 30 : 100;
    scene[key] = clamp(value, key === 'seed' ? 1 : 0, max);
    if (key === 'seed' || key === 'obstacles' || key === 'trees') scene[key] = Math.round(scene[key]);
  }
  if(input.alienFormations!==undefined && typeof input.alienFormations!=='boolean') throw new Error('Alien formations must be a boolean.');
  scene.alienFormations=input.alienFormations??false;
  return scene;
}
/** Convert existing cover when switching worlds without resetting the match or its terrain. */
export function adaptArtilleryWorld(state:ArtilleryState,alien:boolean):ArtilleryState {
 if(typeof alien!=='boolean')throw new Error('Choose an Earth or alien world.');
 const changes:Partial<Record<ArtilleryObstacleKind,ArtilleryObstacleKind>>=alien?{tree:'crystal',building:'basalt',house:'basalt',bridge:'spire',tower:'spire'}:{crystal:'tree',spire:'mountain',basalt:'boulder'};
 if(state.scene.alienFormations===alien && !state.obstacles.some(o=>changes[o.kind]))return state;
 const next=clone(state);next.scene.alienFormations=alien;
 next.obstacles=next.obstacles.map(obstacle=>{
  const kind=changes[obstacle.kind];if(!kind)return obstacle;
  const converted={...obstacle,kind};delete converted.supports;delete converted.houseStyle;delete converted.material;
  converted.material=materialForObstacle(converted);return converted;
 });
 next.revision++;return next;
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
  const spawnRandom = artillerySeededRandom(Math.imul(scene.seed, 0x9e3779b9) ^ 0x51f15e);
  // Shuffle slots independently of terrain generation; allies retain their side.
  const positions:number[]=Array(players).fill(0);
  const groups=teamMode?[teams.map((t,i)=>t===0?i:-1).filter(i=>i>=0),teams.map((t,i)=>t===1?i:-1).filter(i=>i>=0)]:[teams.map((_,i)=>i)];
  groups.forEach((ids,side)=>{
    for(let i=ids.length-1;i>0;i--){const j=Math.floor(spawnRandom()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];}
    ids.forEach((id,slot)=>{
      const cell=(teamMode?300:920)/ids.length,start=teamMode?(side===0?60:640):40;
      const inset=teamMode?Math.max(30,cell*.2):40;
      positions[id]=start+slot*cell+inset+spawnRandom()*(cell-2*inset);
    });
  });
  // Flat launch pads keep the hull grounded and leave clear space around every barrel.
  positions.forEach(x => { const y = terrainHeight(terrain, x); terrain.forEach((_, i) => { if (Math.abs(i * 5 - x) <= 25) terrain[i] = y; }); });
  const botNames = generateArtilleryBotNames(scene.seed, BOT_NAME_POOL.length).filter(name => !names.slice(0, players).some(explicit => explicit?.trim().toLowerCase() === name.toLowerCase()));
  let botNameIndex = 0;
  const tanks = Array.from({ length: players }, (_, id): ArtilleryTank => {
    const x = positions[id];
    return { id, team: teams[id], name: names[id]?.trim() || (id < humanCount ? `Player ${id + 1}` : botNames[botNameIndex++]), human: id < humanCount, fuel: 100, x, y: terrainHeight(terrain, x) - 9, hp: ARTILLERY_START_HEALTH, shield: 0, crabWalkArmed: false, crabWalkCharges: 1, shieldCharges: 1, shieldTurns: 0, airDefenseTurns: 0, airDefenseCharges: 1, airDefenseAmmo: 0, empTurns: 0, ammo: { guided: 2, grenade: 3, watermelon: 0, burst: 3, quake: 2, heavy: 2, drill: 2, emp: 2, ricochet: 2, bunker: 2, shellshock: 2, hellfire: 1, airstrike: 1 }, wins: 0, score: 0 };
  });
  const kinds: Exclude<ArtilleryObstacleKind, 'rubble' | 'wreckage'>[] = scene.alienFormations?['crystal','spire','basalt','mountain','boulder','rock']:['tree', 'mountain', 'building', 'boulder', 'rock', 'house', 'bridge', 'tower'];
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(sceneRandom() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const dimensions: Record<Exclude<ArtilleryObstacleKind, 'rubble' | 'wreckage'>, [number, number]> = {
    crystal: [62,85], spire: [40,125], basalt: [72,65], bridge: [65, 70], tower: [48, 120], house: [34, 40], boulder: [54, 45], rock: [40, 60], tree: [50, 80], mountain: [65, 68], building: [50, 120],
  };
  const sizeClasses = [0, 1, 2];
  for (let i = sizeClasses.length - 1; i > 0; i--) { const j = Math.floor(sceneRandom() * (i + 1)); [sizeClasses[i], sizeClasses[j]] = [sizeClasses[j], sizeClasses[i]]; }
  const specs = Array.from({ length: scene.obstacles }, (_, id) => {
    const reservedKind=scene.alienFormations?'crystal':'tree';
    const nonTrees=kinds.filter(kind=>kind!==reservedKind);
    const kind: Exclude<ArtilleryObstacleKind, 'rubble' | 'wreckage'> = id<scene.trees?reservedKind:nonTrees[(id-scene.trees) % nonTrees.length], [baseWidth, baseHeight] = dimensions[kind];
    const sizeClass = sizeClasses[id % sizeClasses.length];
    const factor = sizeClass === 0 ? 0.45 + sceneRandom() * 0.25 : sizeClass === 1 ? 0.85 + sceneRandom() * 0.25 : 1.3 + sceneRandom() * 0.3;
    const width = Math.max(18, Math.round(baseWidth * factor * (0.95 + sceneRandom() * 0.1)));
    const height = Math.round(clamp(baseHeight * factor * (0.9 + sceneRandom() * 0.2), kind === 'boulder' ? 25 : 35, kind === 'boulder' ? 90 : kind === 'building' ? 240 : 140));
    return { id, kind, width: kind === 'house' ? clamp(width,24,46) : kind === 'bridge' ? clamp(width,18,110) : width, height: kind === 'house' ? clamp(height,24,56) : height,
      ...(kind === 'house' ? {houseStyle:Math.floor(artillerySeededRandom(Math.imul(scene.seed,0x9e3779b9) ^ Math.imul(id+1,0x45d9f3b))()*8)} : {}), edge: sceneRandom(), hp: 60, maxHp: 60 };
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

  obstacles = obstacles.map(o => ({ ...o, material: materialForObstacle(o), supports: createStructureSupports(o) }));
  obstacles = obstacles.map(o => o.kind === 'mountain' ? {...o,hp:Math.round(clamp(100+o.width*o.height/60,120,360)),maxHp:Math.round(clamp(100+o.width*o.height/60,120,360))} : o);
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
  if (!Number.isFinite(state.movementUsed) || state.movementUsed < 0 || state.movementUsed > ARTILLERY_MAX_MOVEMENT || state.baselineTerrain.length !== TERRAIN_SAMPLES || state.baselineTerrain.some(v => !Number.isFinite(v)) || !Number.isInteger(state.windTurns) || state.windTurns < 0 || ![2,3,4].includes(state.windHoldTurns) || state.windTurns >= state.windHoldTurns || !Number.isFinite(state.wind) || !Number.isInteger(state.windTick) || state.windTick < 0 || !Number.isFinite(state.scene.wind) || state.scene.wind < 0 || state.scene.wind > 30 || state.terrain.length !== TERRAIN_SAMPLES || state.terrain.some(v => !Number.isFinite(v)) || state.tanks.some(t => ![t.x,t.y,t.fuel,t.hp,t.shield,t.score,t.shieldCharges,...ARTILLERY_WEAPON_ORDER.filter(w => w !== 'shell').map(w => t.ammo[w as Exclude<ArtilleryWeapon, 'shell'>])].every(Number.isFinite)) || !state.tanks[state.current] || state.tanks[state.current].hp <= 0) throw new Error('Invalid battlefield.');
  if (state.tanks.some(tank => typeof tank.crabWalkArmed !== 'boolean' || !Number.isInteger(tank.crabWalkCharges) || tank.crabWalkCharges < 0 || tank.crabWalkCharges > 1)) throw new Error('Invalid Crab Walk state.');
  if (state.tanks.some(tank => !Number.isInteger(tank.shieldTurns) || tank.shieldTurns < 0 || tank.shieldTurns > 5)) throw new Error('Invalid shield turn count.');
  if (state.tanks.some(tank => !Number.isInteger(tank.airDefenseTurns) || tank.airDefenseTurns < 0 || tank.airDefenseTurns > 4 || !Number.isInteger(tank.airDefenseCharges) || tank.airDefenseCharges < 0 || tank.airDefenseCharges > 1 || !Number.isInteger(tank.airDefenseAmmo) || tank.airDefenseAmmo < 0 || tank.airDefenseAmmo > 2)) throw new Error('Invalid air defense state.');
  if (state.tanks.some(tank => !Number.isInteger(tank.empTurns) || tank.empTurns < 0 || tank.empTurns > 2)) throw new Error('Invalid EMP turn count.');
  if(aim?.guidedTargets && (aim.weapon!=='guided'||aim.guidedTargets.length>GUIDED_MAX_STEPS||aim.guidedTargets.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x< -600||p.x>1600||p.y< -1400||p.y>700)))throw Error('Invalid guidance history.');
  if (aim?.weapon === 'hellfire' || aim?.weapon === 'guided') {
    const target = aim.target, origin = aim.droneOrigin;
    if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y) || target.x < 0 || target.x > ARTILLERY_WIDTH || target.y < 0 || target.y > ARTILLERY_HEIGHT) throw new Error('Mark a finite target inside the battlefield.');
    if (origin && (!Number.isFinite(origin.x) || !Number.isFinite(origin.y) || origin.x < -50 || origin.x > 1050 || origin.y < 30 || origin.y > 100)) throw new Error('Invalid drone launch position.');
  }
  if (aim && (!Number.isFinite(aim.angle) || !Number.isFinite(aim.power) || aim.angle < 5 || aim.angle > 175 || aim.power < 10 || aim.power > 100 || !Object.prototype.hasOwnProperty.call(ARTILLERY_WEAPONS, aim.weapon))) throw new Error('Use angle 5–175, power 10–100 and a valid weapon.');
}
/** Earliest contact with a filled convex polygon, including segments starting inside it. */
function polygonContact(a: ArtilleryPoint, b: ArtilleryPoint, polygon: ArtilleryPoint[]): number | null {
  let first = 0, last = 1;
  const area = polygon.reduce((sum, p, i) => { const q = polygon[(i + 1) % polygon.length]; return sum + p.x * q.y - q.x * p.y; }, 0);
  const sign = Math.sign(area);
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i], q = polygon[(i + 1) % polygon.length], dx = q.x - p.x, dy = q.y - p.y;
    const initial = sign * (dx * (a.y - p.y) - dy * (a.x - p.x));
    const delta = sign * (dx * (b.y - a.y) - dy * (b.x - a.x));
    if (Math.abs(delta) < 1e-10) { if (initial < -1e-8) return null; continue; }
    const t = -initial / delta;
    if (delta > 0) first = Math.max(first, t); else last = Math.min(last, t);
    if (first > last) return null;
  }
  return first;
}
function circleContact(a: ArtilleryPoint, b: ArtilleryPoint, center: ArtilleryPoint, radius: number): number | null {
  const ox = a.x - center.x, oy = a.y - center.y, dx = b.x - a.x, dy = b.y - a.y;
  const c = ox * ox + oy * oy - radius * radius;
  if (c <= 1e-8) return 0;
  const length = dx * dx + dy * dy, dot = ox * dx + oy * dy, discriminant = dot * dot - length * c;
  if (length === 0 || discriminant < 0) return null;
  const t = (-dot - Math.sqrt(discriminant)) / length;
  return t >= 0 && t <= 1 ? t : null;
}
/** Swept contact with the active upper shield dome, matching its rendered 32-unit radius. */
export function artilleryShieldContact(tank: ArtilleryTank, from: ArtilleryPoint, to: ArtilleryPoint): ArtilleryPoint | null {
  if (tank.hp <= 0 || tank.shield <= 0) return null;
  const center = {x:tank.x,y:tank.y-8};
  const t = circleContact(from,to,center,32);
  if (t === null) return null;
  const point = {x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t};
  return point.y <= center.y + 1e-8 ? point : null;
}
/** Swept contact with the rendered hull, turret dome and 26-unit, 8-unit-wide barrel. */
export function artilleryTankContact(tank: ArtilleryTank, from: ArtilleryPoint, to: ArtilleryPoint, angle = tank.x < ARTILLERY_WIDTH / 2 ? 48 : 132): ArtilleryPoint | null {
  if (tank.hp <= 0) return null;
  const radians = angle * Math.PI / 180, ux = Math.cos(radians), uy = -Math.sin(radians);
  const pivot = { x: tank.x, y: tank.y - 11 }, muzzle = { x: pivot.x + ux * 26, y: pivot.y + uy * 26 };
  const local = (points: number[][]) => points.map(([x,y]) => ({x:tank.x+x,y:tank.y+y}));
  const shield = artilleryShieldContact(tank,from,to);
  const shieldT = shield ? Math.hypot(shield.x-from.x,shield.y-from.y) / (Math.hypot(to.x-from.x,to.y-from.y) || 1) : null;
  const contacts = [
    shieldT,
    polygonContact(from,to,local([[-20,-3],[20,-3],[20,10],[-20,10]])),
    polygonContact(from,to,local([[-19,-4],[-12,-13],[11,-13],[20,-4]])),
    circleContact(from,to,pivot,8),
    circleContact(from,to,muzzle,4),
    polygonContact(from,to,[{x:pivot.x-uy*4,y:pivot.y+ux*4},{x:muzzle.x-uy*4,y:muzzle.y+ux*4},{x:muzzle.x+uy*4,y:muzzle.y-ux*4},{x:pivot.x+uy*4,y:pivot.y-ux*4}]),
  ].filter((t): t is number => t !== null);
  if (!contacts.length) return null;
  const t = Math.min(...contacts); return {x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t};
}
function tankContact(state: ArtilleryState, from: ArtilleryPoint, to: ArtilleryPoint, excludeId?: number, actorAngle?: number): ArtilleryPoint | null {
  let nearest: ArtilleryPoint | null = null, distance = Infinity;
  for (const tank of state.tanks) {
    if (tank.id === excludeId) continue;
    const hit = artilleryTankContact(tank,from,to,tank.id === state.tanks[state.current].id ? actorAngle : undefined);
    if (hit) { const d = Math.hypot(hit.x-from.x,hit.y-from.y); if (d < distance) { nearest=hit;distance=d; } }
  }
  return nearest;
}
function projectileSolidContact(state:ArtilleryState,a: ArtilleryPoint, b: ArtilleryPoint, excludeId?:number, actorAngle?:number): { point: ArtilleryPoint; normal?: ArtilleryPoint } | null {
    const tank = tankContact(state,a,b,excludeId,actorAngle);
    let contact: { point: ArtilleryPoint; normal?: ArtilleryPoint } | null = tank ? { point: tank } : null;
    let nearest = tank ? Math.hypot(tank.x-a.x,tank.y-a.y) : Infinity;
    for (const obstacle of state.obstacles) {
      if (obstacle.hp <= 0) continue;
      const polygon = obstacleOutline(obstacle.kind).map(p => ({x:obstacle.x-obstacle.width/2+p.x*obstacle.width,y:obstacle.y+p.y*obstacle.height}));
      const inside = obstacleContains(obstacle,a.x,a.y), dx=b.x-a.x,dy=b.y-a.y;
      let fraction = Infinity, insideDistance = Infinity;
      let point: ArtilleryPoint | undefined, normal: ArtilleryPoint | undefined;
      for(let i=0;i<polygon.length;i++) {
        const p=polygon[i],q=polygon[(i+1)%polygon.length],ex=q.x-p.x,ey=q.y-p.y,length=Math.hypot(ex,ey);
        if(length<1e-10) continue;
        const n={x:ey/length,y:-ex/length};
        if (inside) {
          const u=clamp(((a.x-p.x)*ex+(a.y-p.y)*ey)/(length*length),0,1);
          const edge={x:p.x+ex*u,y:p.y+ey*u},distance=Math.hypot(edge.x-a.x,edge.y-a.y);
          if(distance<insideDistance){insideDistance=distance;point=edge;normal=n;fraction=0;}
          continue;
        }
        const den=dx*ey-dy*ex;
        if(Math.abs(den)<1e-10) continue;
        const t=((p.x-a.x)*ey-(p.y-a.y)*ex)/den,u=((p.x-a.x)*dy-(p.y-a.y)*dx)/den;
        if(t>=0&&t<=1&&u>=0&&u<=1&&t<fraction){fraction=t;point={x:a.x+dx*t,y:a.y+dy*t};normal=n;}
      }
      if(!point || !normal) continue;
      const distance=inside?0:Math.hypot(point.x-a.x,point.y-a.y);
      if(distance<nearest){contact={point,normal};nearest=distance;}
    }
    return contact;
}

function projectile(state: ArtilleryState, angle: number, power: number, ricochet = false, split = false): { splitVelocity?: ArtilleryPoint; path: ArtilleryPoint[]; bounces: ArtilleryPoint[]; impact: ArtilleryPoint | null; hitKind: 'terrain' | 'tank' | 'obstacle' | null } {
  const tank = state.tanks[state.current], radians = angle * Math.PI / 180;
  let x = tank.x + Math.cos(radians) * 32, y = tank.y - 11 - Math.sin(radians) * 32;
  const bounces: ArtilleryPoint[] = [], bounceLimit = ricochet ? 1 + ((state.scene.seed + state.round + state.turn + tank.id) % 2) : 0;
  let vx = Math.cos(radians) * power * 8, vy = -Math.sin(radians) * power * 8;
  const path: ArtilleryPoint[] = [{ x, y }], dt = 1 / 120;
  for (let step = 0; step < 2400; step++) {
    const previous = { x, y };
    vx += state.wind * 3 * dt; vy += 220 * dt; x += vx * dt; y += vy * dt;
    if (step % 4 === 0) path.push({ x, y });
    if (y > ARTILLERY_HEIGHT) return { path: [...path, { x, y }], bounces, impact: null, hitKind: null };
    // The frame is a viewport, not a wall. Wind can carry a shot back in.
    // Outside the world there is no clamped edge terrain or target collision.
    if (x < 0 || x > ARTILLERY_WIDTH) continue;
    const contact=projectileSolidContact(state,previous,{x,y},step>18?undefined:tank.id,angle);
    const hitTank=contact && !contact.normal, hitObstacle=contact?.normal;
    if (contact || y >= terrainHeight(state.terrain, x)) {
      if (step % 4 === 0) path.pop(); // Keep all samples on the incident side of a swept surface.
      const impact = contact?.point ?? { x, y: terrainHeight(state.terrain, x) };
      if (!hitTank && bounces.length < bounceLimit) {
        const slope = (terrainHeight(state.terrain, Math.min(1000, impact.x + 2)) - terrainHeight(state.terrain, Math.max(0, impact.x - 2))) / Math.max(0.001, Math.min(1000, impact.x + 2) - Math.max(0, impact.x - 2));
        const length = Math.hypot(slope, 1), nx = contact?.normal?.x ?? slope / length, ny = contact?.normal?.y ?? -1 / length, dot = vx * nx + vy * ny;
        if (dot < -1 && Math.hypot(vx, vy) > 30) {
          bounces.push(impact); path.push(impact);
          vx = (vx - 2 * dot * nx) * 0.65; vy = (vy - 2 * dot * ny) * 0.65;
          const clearance=hitObstacle?.25:2;
          x = impact.x + nx * clearance; y = impact.y + ny * clearance;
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
  if (weapon === 'drill') return false;
  if (weapon === 'shell') return true;
  if (weapon === 'watermelon') return !!state.tanks[state.current].watermelonClaimed && state.tanks[state.current].ammo.watermelon>0;
  if ((weapon === 'airstrike' || weapon === 'hellfire' || weapon === 'guided') && state.tanks[state.current].empTurns > 0) return false;
  if (state.rules.practice) return true;
  if (weapon === 'airstrike' && !state.airstrike.unlocked) return false;
  return state.tanks[state.current].ammo[weapon] > 0;
}
function traceAirstrike(state: ArtilleryState): ArtilleryShot {
  const rng = artillerySeededRandom((state.scene.seed + state.round * 997 + state.turn * 7919 + state.tanks[state.current].id * 65537) ^ 0x27d4eb2d);
  const paths: ArtilleryPoint[][] = [], explosions: (ArtilleryPoint & { radius: number })[] = [];
  const secondCenter = 200 + rng() * 600;
  const secondSpacing = 95 + rng() * 50;
  const secondXs = [secondCenter - secondSpacing, secondCenter + (rng() - .5) * 38, secondCenter + secondSpacing];
  for (let missile = 0; missile < 6; missile++) {
    const x = missile < 3
      ? missile * ARTILLERY_WIDTH / 3 + 25 + rng() * (ARTILLERY_WIDTH / 3 - 50)
      : secondXs[missile - 3];
    const path = [{ x, y: -30 }];
    for (let y = -28; y <= ARTILLERY_HEIGHT; y += 2) {
      if ((y + 28) % 8 === 0) path.push({ x, y });
      const hitTank = tankContact(state, {x,y:y-2}, {x,y});
      const hitCover = state.obstacles.some(obstacle => obstacle.hp > 0 && obstacleContains(obstacle, x, y));
      if (hitTank || hitCover || y >= terrainHeight(state.terrain, x)) {
        const impact = hitTank ?? { x, y: hitCover ? y : terrainHeight(state.terrain, x) };
        path.push(impact); explosions.push({ ...impact, radius: ARTILLERY_WEAPONS.airstrike.radius }); break;
      }
    }
    paths.push(path);
  }
  return { weapon: 'airstrike', path: paths[1], paths, explosions, shockwaves: [], bounces: [], damage: [], message: 'Airstrike: a wide sweep, then a focused second burst!' };
}
function updateAirstrike(state: ArtilleryState): void {
  if (state.phase !== 'aim' || state.airstrike.unlocked || state.airstrike.used) return;
  const healthRatio = state.tanks.reduce((sum, tank) => sum + Math.max(0, tank.hp), 0) / (state.tanks.length * ARTILLERY_START_HEALTH);
  if (healthRatio <= state.airstrike.healthThreshold || state.turn >= state.airstrike.turnThreshold) state.airstrike.unlocked = true;
}

/** Presentation clock only: one flyover from the firing tank side, remaining offscreen when complete. */
export function getArtilleryDronePosition(state: ArtilleryState, elapsedSeconds: number): ArtilleryPoint {
  if (!Number.isFinite(elapsedSeconds)) throw new Error('Drone clock must be finite.');
  const direction = state.tanks[state.current].x < ARTILLERY_WIDTH / 2 ? 1 : -1;
  return { x: direction === 1 ? -40 + clamp(elapsedSeconds / ARTILLERY_DRONE_PASS_SECONDS, 0, 1) * 1080 : 1040 - clamp(elapsedSeconds / ARTILLERY_DRONE_PASS_SECONDS, 0, 1) * 1080, y: 60 };
}
function payloadImpact(state: ArtilleryState, point: ArtilleryPoint, previous = point): ArtilleryPoint | null {
  if (point.x < 0 || point.x > ARTILLERY_WIDTH) return null;
  let hit = tankContact(state, previous, point);
  // Sweep the entire flight segment so narrow branches and trunks cannot be skipped.
  for (const obstacle of state.obstacles) {
    if (obstacle.hp <= 0) continue;
    const candidate = obstacleSegmentContact(obstacle, previous, point);
    if (candidate && (!hit || Math.hypot(candidate.x-previous.x,candidate.y-previous.y) < Math.hypot(hit.x-previous.x,hit.y-previous.y))) hit = candidate;
  }
  if (hit) return hit;
  const ground = terrainHeight(state.terrain, point.x);
  return point.y >= ground ? {x:point.x,y:ground} : null;
}
export function launchArtilleryGuidedFlight(state:ArtilleryState):GuidedFlight {
 const tank=state.tanks[state.current];return createGuidedFlight({x:tank.x,y:tank.y-43});
}
export function advanceArtilleryGuidedFlight(state:ArtilleryState,flight:GuidedFlight,target:ArtilleryPoint):GuidedFlight {
 if(flight.done)return flight;
 let next=stepGuidedFlight(flight,target,(from,to)=>{
  if(to.x<0||to.x>ARTILLERY_WIDTH)return null;
  let hit=tankContact(state,from,to,flight.steps<36?state.tanks[state.current].id:undefined);
  for(const obstacle of state.obstacles){if(obstacle.hp<=0)continue;const candidate=obstacleSegmentContact(obstacle,from,to);if(candidate&&(!hit||Math.hypot(candidate.x-from.x,candidate.y-from.y)<Math.hypot(hit.x-from.x,hit.y-from.y)))hit=candidate;}
  if(hit)return hit;
  const ground=terrainHeight(state.terrain,to.x);return to.y>=ground?{x:to.x,y:ground}:null;
 });
 const defender=flight.defenseTankId===undefined?getArtilleryAirDefense(state,next):state.tanks.find(t=>t.id===flight.defenseTankId);
 if(defender && (!next.done || flight.defenseTankId!==undefined)){
  next.defenseTankId=flight.defenseTankId??defender.id;
  next.defenseDetectionStep=flight.defenseDetectionStep??next.steps;
  const detectedMs=next.defenseDetectionStep*GUIDED_STEP*1000;
  const elapsedMs=next.steps*GUIDED_STEP*1000;
  const launchMs=Math.max(ARTILLERY_GUIDED_INTERCEPTOR_READY_MS,detectedMs+ARTILLERY_AIR_DEFENSE_WARNING_MS);
  next.defenseWarningMs=Math.max(0,launchMs-elapsedMs);
  next.interceptorLaunched=flight.interceptorLaunched||elapsedMs>=launchMs;
  if(next.interceptorLaunched) next=advanceGuidedInterceptor(flight,next,{x:defender.x,y:defender.y-12});
 }

 return next;
}
function traceGuided(state:ArtilleryState,aim:ArtilleryAim):ArtilleryShot {
 let flight=launchArtilleryGuidedFlight(state);
 while(!flight.done)flight=advanceArtilleryGuidedFlight(state,flight,aim.guidedTargets?.[flight.steps]??aim.guidedTargets?.at(-1)??aim.target!);
 return {airDefenseTankId:flight.interceptorLaunched?flight.defenseTankId:undefined,weapon:'guided',path:flight.path,paths:[flight.path],explosions:flight.impact?[{...flight.impact,radius:30}]:[],damage:[],message:flight.intercepted?'Air defense intercepted the guided missile.':flight.impact?'Guided missile impact!':'Guided missile ran out of fuel.'};
}
/** One legal automatic dodge when a live guided missile enters a defender's detection radius. */
export function reactToArtilleryGuidedFlight(state:ArtilleryState,flight:GuidedFlight):ArtilleryState {
 let next=state;const actor=state.tanks[state.current];
 for(const tank of state.tanks){
  if(!tank.crabWalkArmed||tank.hp<=0||tank.id===actor.id||state.teamMode&&tank.team===actor.team||Math.hypot(tank.x-flight.x,tank.y-flight.y)>90)continue;
  const candidates=([-1,1] as const).map(direction=>moveArtilleryTank({...next,current:tank.id,movementUsed:0},direction,40).tanks[tank.id]).filter(candidate=>Math.abs(candidate.x-tank.x)>1&&!flight.path.slice(1).some((point,i)=>artilleryTankContact(candidate,flight.path[i],point)));
  candidates.sort((a,b)=>Math.hypot(b.x-flight.x,b.y-flight.y)-Math.hypot(a.x-flight.x,a.y-flight.y));
  if(candidates[0]){if(next===state)next=clone(state);next.tanks[tank.id]={...candidates[0],crabWalkArmed:false};}
 }
 return next;
}
function traceHellfire(state: ArtilleryState, aim: ArtilleryAim): ArtilleryShot {
  const target = {...aim.target!}, droneOrigin = {...(aim.droneOrigin ?? getArtilleryDronePosition(state,0))};
  const path = [{...droneOrigin}], dt = 1/120, speed = 300;
  let x=droneOrigin.x,y=droneOrigin.y,heading=(state.tanks[state.current].x < ARTILLERY_WIDTH / 2 ? 65 : 115)*Math.PI/180, budget=55*Math.PI/180, vx=Math.cos(heading)*speed,vy=Math.sin(heading)*speed;
  let guidanceEndIndex: number | undefined, impact: ArtilleryPoint | null = payloadImpact(state,droneOrigin);
  for(let step=0;step<2400 && !impact;step++) {
    const time=step*dt;
    if(time>=0.12 && time<1.4 && budget>0) {
      const desired=Math.atan2(target.y-y,target.x-x), delta=Math.atan2(Math.sin(desired-heading),Math.cos(desired-heading));
      const correction=clamp(delta,-Math.min(90*Math.PI/180*dt,budget),Math.min(90*Math.PI/180*dt,budget));
      heading+=correction; budget-=Math.abs(correction); vx=Math.cos(heading)*speed;vy=Math.sin(heading)*speed;
    }
    if(time>=1.4 && guidanceEndIndex===undefined) {path.push({x,y});guidanceEndIndex=path.length-1;}
    const previous = {x,y}; x+=vx*dt;y+=vy*dt;
    if(step%4===0) path.push({x,y});
    if(y>ARTILLERY_HEIGHT || x < -100 || x > ARTILLERY_WIDTH+100) break;
    impact=payloadImpact(state,{x,y},previous);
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
      const previous = {x,y}; vx+=state.wind*3/120;vy+=220/120;x+=vx/120;y+=vy/120;
      if(step%4===0) path.push({x,y});
      if(y>ARTILLERY_HEIGHT) {path.push({x,y});break;}
      const impact=payloadImpact(state,{x,y},previous);if(impact){path.push(impact);explosions.push({...impact,radius:17});break;}
    }
    return path;
  });
  return {weapon:'shellshock',path:paths[2],paths,splitPoint,splitIndex,explosions,damage:[],message:'Shell Shock: five bomblets away!'};
}

/** Five seconds at 60 Hz, including repeated stationary samples while the fuse burns. */
function traceGrenade(state: ArtilleryState, aim: ArtilleryAim): ArtilleryShot {
  const actor = state.tanks[state.current], radians = aim.angle * Math.PI / 180, dt = 1 / 60, ballRadius = 3;
  let x = actor.x + Math.cos(radians) * 32, y = actor.y - 11 - Math.sin(radians) * 32;
  let vx = Math.cos(radians) * aim.power * 4, vy = -Math.sin(radians) * aim.power * 4;
  let rolling = false, stopped = false, shieldDetonated = false;
  const path: ArtilleryPoint[] = [{x,y}], bounces: ArtilleryPoint[] = [];

  for (let step=0; step<300; step++) {
    if (!stopped) {
      if (rolling) {
        const slope=(terrainHeight(state.terrain,x+2)-terrainHeight(state.terrain,x-2))/4;
        // Height changes below exchange kinetic and potential energy. Gravity only
        // starts a stopped ball rolling downhill here, without applying it twice.
        if(Math.abs(vx)<.3)vx += 220*slope/Math.sqrt(1+slope*slope)*dt;
        const friction=18*dt, minimumSpeed=Math.abs(slope)<0.03 && vx!==0 ? 10 : 0; vx=Math.sign(vx)*Math.max(minimumSpeed,Math.abs(vx)-friction);
      } else { vx+=state.wind*3*dt;vy+=220*dt; }
      const dx=vx*dt, dy=rolling ? 0 : vy*dt, steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)));
      for(let sub=0;sub<steps;sub++) {
        const previous={x,y}, candidate={x:x+dx/steps,y:y+dy/steps};
        const inWorld=candidate.x>=0 && candidate.x<=ARTILLERY_WIDTH;
        if(rolling && inWorld){
          const ground=terrainHeight(state.terrain,candidate.x)-ballRadius,rise=y-ground;
          if(rise>1e-6){ // Once grounded, a grenade never climbs: it reverses at any uphill face.
            bounces.push({x,y});vx*=-.35;vy=0;break;
          }
          // Downhill height becomes speed; flat rolling retains its friction above.
          vx=Math.sign(vx)*Math.sqrt(Math.max(0,vx*vx-2*220*rise));candidate.y=ground;
        }
        const hit=projectileSolidContact(state,previous,candidate,step < 12 ? actor.id : undefined,aim.angle);
        if(hit) {
          if (!hit.normal) { shieldDetonated=state.tanks.some(t=>artilleryShieldContact(t,previous,candidate)!==null); x=hit.point.x; y=hit.point.y; vx=0; vy=0; stopped=true; break; }
          const n=hit.normal, incoming=vx*n.x+vy*n.y;
          if (incoming < 0) {
            // Keep some sideways motion, reverse the normal component, and lose energy.
            vx=.8*(vx-incoming*n.x)-.55*incoming*n.x;
            vy=.8*(vy-incoming*n.y)-.55*incoming*n.y;
          }
          x=hit.point.x+n.x*(ballRadius+.25); y=hit.point.y+n.y*(ballRadius+.25);
          rolling=false; bounces.push({...hit.point}); break;
        }
        x=candidate.x;y=candidate.y;
        if(!inWorld) {rolling=false;continue;}
        const ground=terrainHeight(state.terrain,x)-ballRadius;
        if(!rolling && y>=ground) {
          const oldGround=terrainHeight(state.terrain,previous.x)-ballRadius,travel=Math.abs(candidate.x-previous.x);
          if(oldGround-ground>travel*1.4+1e-8){
            // Side contact reflects before penetration; a projectile above the crest
            // never enters this branch and can still clear it normally.
            const slope=(ground-oldGround)/(candidate.x-previous.x),length=Math.hypot(slope,1),nx=slope/length,ny=-1/length,dot=vx*nx+vy*ny;
            vx=(vx-2*dot*nx)*.55;vy=(vy-2*dot*ny)*.55;x=previous.x;y=previous.y;bounces.push({x,y});break;
          }
          y=ground;rolling=true;vx*=0.65;vy=0;break;
        }
      }
    }
    path.push({x,y});
    if(shieldDetonated) break;
  }
  const explosions=x>=0 && x<=ARTILLERY_WIDTH && y<=ARTILLERY_HEIGHT ? [{x,y,radius:ARTILLERY_WEAPONS.grenade.radius}] : [];
  return {weapon:'grenade',fuseDurationMs:shieldDetonated ? (path.length-1)*1000/60 : 5000,path,paths:[path],bounces,explosions,damage:[],message:shieldDetonated?'Grenade detonated on a shield!':explosions.length?'Grenade fuse expired after five seconds!':'Grenade left the battlefield before its fuse expired.'};
}
export function traceShot(state: ArtilleryState, aim: ArtilleryAim): ArtilleryShot {
  validate(state, aim);
  if ((aim.weapon === 'airstrike' || aim.weapon === 'hellfire' || aim.weapon === 'guided') && state.tanks[state.current].empTurns > 0) throw new Error('EMP disables air support for the remaining disrupted turns.');
  if (aim.weapon === 'airstrike') { if (!hasArtilleryWeapon(state, 'airstrike')) throw new Error('This tank’s airstrike is locked or already used.'); return traceAirstrike(state); }
  if (aim.weapon === 'guided') return traceGuided(state,aim);
  if (aim.weapon === 'grenade') return traceGrenade(state, aim);
  if (aim.weapon === 'hellfire') return traceHellfire(state, aim);
  if (aim.weapon === 'shellshock') return traceShellShock(state, aim);
  const main = projectile(state, aim.angle, aim.power, aim.weapon === 'ricochet');
  const moonIndex = !state.moonFallen && state.tanks[state.current].human && aim.weapon !== 'emp' ? main.path.findIndex(p => p.y < -1050 && p.x >= 0 && p.x <= ARTILLERY_WIDTH) : -1;
  if(moonIndex >= 0){
    const x=clamp(main.path[moonIndex].x,60,940),moon={x,y:terrainHeight(state.terrain,x)};
    const path=main.path.slice(0,moonIndex+1);
    return {weapon:aim.weapon,moon,path,paths:[path],explosions:[{...moon,radius:85}],damage:[],message:'SHOOTING THE MOON! The falling moon struck the battlefield.'};
  }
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
      const tankHit = aim.weapon === 'bunker' ? tankContact(state,path[path.length-2] ?? start,point) : null;
      if (tankHit) { impact = tankHit; path[path.length-1] = tankHit; break; }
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
function clone(state: ArtilleryState): ArtilleryState { return { ...state, airstrike: { ...state.airstrike }, rules: { ...state.rules }, baselineTerrain: [...state.baselineTerrain], ...(state.empWindow ? { empWindow: { ...state.empWindow, disabledIds: [...state.empWindow.disabledIds] } } : {}), scene: { ...state.scene }, obstacles: state.obstacles.map(o => ({ ...o, ...(o.supports ? { supports: o.supports.map(support => ({ ...support })) } : {}) })), terrain: [...state.terrain], tanks: state.tanks.map(t => ({ ...t, ammo: { ...t.ammo } })) }; }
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
  tank.shield = 50; tank.shieldTurns = 5; tank.shieldCharges--; next.revision++;
  return next;
}
/** One reactive dodge, armed without consuming a firing turn. */
export function activateArtilleryCrabWalk(state: ArtilleryState, expectedRevision?: number): ArtilleryState {
  validate(state,undefined,expectedRevision);
  if(state.tanks[state.current].crabWalkArmed || state.tanks[state.current].crabWalkCharges<=0) throw new Error('Crab Walk already used this round.');
  const next=clone(state),tank=next.tanks[next.current];tank.crabWalkArmed=true;
  tank.crabWalkCharges--;next.revision++;
  return next;
}
/** Arms concealed defense without consuming the current turn. */
export function activateArtilleryAirDefense(state: ArtilleryState, expectedRevision?: number): ArtilleryState {
  validate(state, undefined, expectedRevision);
  const actor=state.tanks[state.current];
  if(!state.rules.practice && actor.airDefenseCharges<=0) throw new Error('Air defense already used this round.');
  const next=clone(state),tank=next.tanks[next.current];
  tank.airDefenseTurns=4; tank.airDefenseAmmo=2; if(!next.rules.practice) tank.airDefenseCharges--; next.revision++;
  return next;
}
/** Available hostile battery; a threat point restricts coverage to its nearby owner or teammate. */
export function getArtilleryAirDefense(state: ArtilleryState, threat?: ArtilleryPoint, kind: 'guided' | 'drone' = 'guided'): ArtilleryTank | undefined {
  const actor=state.tanks[state.current];
  if(!actor || actor.hp<=0 || state.phase!=='aim' || state.matchOver) return undefined;
  const distance=(tank:ArtilleryTank)=>threat?(kind==='drone'?Math.abs(tank.x-threat.x):Math.hypot(tank.x-threat.x,tank.y-threat.y)):0;
  const protectedTank=threat?[...state.tanks].filter(t=>t.hp>0).sort((a,b)=>distance(a)-distance(b))[0]:undefined;
  return state.tanks.find(tank=>tank.hp>0 && tank.airDefenseTurns>0 && tank.airDefenseAmmo>0 && tank.id!==actor.id && (!state.teamMode || tank.team!==actor.team) && (!threat || !!protectedTank && distance(protectedTank)<=ARTILLERY_AIR_DEFENSE_RADIUS && (protectedTank.id===tank.id || state.teamMode && protectedTank.team===tank.team && Math.hypot(protectedTank.x-tank.x,protectedTank.y-tank.y)<=ARTILLERY_AIR_DEFENSE_RADIUS)));
}
/** Reserve exactly one interceptor at launch, before the drone can release its missile. */
export function consumeArtilleryAirDefenseShot(state:ArtilleryState,defenderId:number):ArtilleryState {
 const defender=state.tanks.find(t=>t.id===defenderId);
 if(!defender || defender.hp<=0 || defender.airDefenseTurns<=0 || defender.airDefenseAmmo<=0) throw new Error('No interceptor ammunition remains.');
 const next=clone(state);next.tanks.find(t=>t.id===defenderId)!.airDefenseAmmo--;next.revision++;return next;
}
function completeDefenseTurn(state: ArtilleryState): void {
  state.tanks.forEach(tank=>{
    tank.airDefenseTurns=Math.max(0,tank.airDefenseTurns-1);
    tank.shieldTurns=Math.max(0,tank.shieldTurns-1);
    tank.shield=Math.max(0,tank.shield-10);
    if(tank.shieldTurns===0) tank.shield=0;
    if(tank.shield===0) tank.shieldTurns=0;
  });
}
/** Apply the drone crash after the UI's interceptor flight, optionally cancelling an unreleased missile. */
export function resolveArtilleryDroneInterception(state: ArtilleryState, origin: ArtilleryPoint, consumeHellfire=true, expectedRevision?: number, interceptorReserved=false): ArtilleryState {
  if(!Number.isFinite(origin.x)||!Number.isFinite(origin.y)) throw new Error('Drone position must be finite.');
  if(expectedRevision!==undefined && (!Number.isInteger(expectedRevision)||expectedRevision!==state.revision)) throw new Error('This turn has already changed.');
  if(consumeHellfire) {
    validate(state,undefined,expectedRevision);
    if(!hasArtilleryWeapon(state,'hellfire')) throw new Error('Hellfire is unavailable.');
    if(!interceptorReserved && !getArtilleryAirDefense(state,origin,'drone')) throw new Error('No enemy air defense is active.');
  }
  let next=clone(state);
  if(consumeHellfire && !interceptorReserved) next.tanks.find(t=>t.id===getArtilleryAirDefense(state,origin,'drone')!.id)!.airDefenseAmmo--;
  const obstacle: ArtilleryObstacle={id:Math.max(-1,...next.obstacles.map(o=>o.id))+1,kind:'wreckage',x:clamp(origin.x,15,ARTILLERY_WIDTH-15),y:0,width:30,height:14,hp:25,maxHp:25};
  next.obstacles.push(settleArtilleryObstacle(obstacle,next.terrain));
  if(consumeHellfire) {
    if(!next.rules.practice) next.tanks[next.current].ammo.hellfire--;
    next=skipArtilleryTurn(next);
    next.lastTurnMessage='Enemy air defense destroyed the drone before missile release. Hellfire was lost.';
    if(next.roundEndReason) next.lastTurnMessage+=` ${next.roundEndReason}`;
  } else next.revision++;
  return next;
}
function resolveRound(state: ArtilleryState, eliminations: string[] = []): boolean {
  const alive = state.tanks.filter(t => t.hp > 0);
  const survivingSides = [...new Set(alive.map(t => state.teamMode ? t.team : t.id))];
  if (survivingSides.length <= 1 || state.turn >= 80) {
    state.phase = 'over';
    const scores = survivingSides.map(side => ({ side, hp: alive.filter(t => (state.teamMode ? t.team : t.id) === side).reduce((sum, tank) => sum + tank.hp, 0) })).sort((a, b) => b.hp - a.hp);
    const winningSide = scores.length === 1 || (scores.length > 1 && scores[0].hp > scores[1].hp) ? scores[0].side : null;
    const winner = winningSide === null ? null : alive.find(t => (state.teamMode ? t.team : t.id) === winningSide)!;
    state.winningTeam = state.teamMode ? winningSide : null;
    state.winner = winner?.id ?? null;
    const sideName = (side: number) => state.teamMode ? `Team ${side + 1}` : state.tanks.find(tank => tank.id === side)!.name;
    const outcome = survivingSides.length > 1
      ? `Turn limit reached (80 turns). ${scores.map(score => `${sideName(score.side)}: ${score.hp} HP`).join('; ')}. ${winner ? `${sideName(winningSide!)} wins on remaining HP.` : 'Equal remaining HP: the round is a draw.'}`
      : winner ? `${sideName(winningSide!)} is the last surviving ${state.teamMode ? 'team' : 'tank'}.` : 'All tanks were eliminated: the round is a draw.';
    state.roundEndReason = [...eliminations, outcome].join(' ');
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
/** Legacy compatibility: EMP disruption now expires only when its victim finishes a turn. */
export function expireArtilleryEMPWindow(state: ArtilleryState, now: number = Date.now()): ArtilleryState {
  if (!Number.isFinite(now)) throw new Error('EMP clock must be finite.');
  if (!state.empWindow) return state;
  const next = clone(state); delete next.empWindow; next.revision++;
  return next;
}
/** React before impact, then retrace against the changed positions so damage matches the visible dodge. */
function resolveCrabWalk(state: ArtilleryState, aim: ArtilleryAim): { battlefield: ArtilleryState; shot: ArtilleryShot } {
  let battlefield=state, shot=traceShot(state,aim);
  const actor=state.tanks[state.current], considered=new Set<number>(), evasions:ArtilleryEvasion[]=[];
  const risk=(trace:ArtilleryShot,tank:ArtilleryTank):number=>trace.explosions.reduce((sum,blast)=>{
    const quake=aim.weapon==='quake',radius=quake?ARTILLERY_WEAPONS.quake.shockRadius:blast.radius;
    const distance=Math.hypot(tank.x-blast.x,tank.y-(quake?terrainHeight(state.terrain,blast.x):blast.y));
    const direct=!quake && artilleryTankContact(tank,blast,blast)!==null;
    return sum+(quake?(distance<=radius?ARTILLERY_WEAPONS.quake.damage*(1-distance/radius):0):ARTILLERY_WEAPONS[aim.weapon].damage*clamp(1-Math.max(0,(direct?0:distance)-13)/radius,0,1));
  },0);
  while(true) {
    const paths=shot.paths ?? [shot.path];
    let event:{tankIndex:number;pathIndex:number;triggerIndex:number;progress:number;point:ArtilleryPoint}|undefined;
    battlefield.tanks.forEach((tank,tankIndex)=>{
      if(!tank.crabWalkArmed || tank.hp<=0 || tank.id===actor.id || considered.has(tank.id) || (state.teamMode&&tank.team===actor.team)) return;
      paths.forEach((path,pathIndex)=>{
        for(let i=0;i<path.length;i++) {
          const previous=path[Math.max(0,i-1)],point=path[i];
          const contact=circleContact(previous,point,tank,90);
          if(contact===null) continue;
          const triggerIndex=i===0?0:i-1+contact,progress=(triggerIndex/Math.max(1,path.length-1)+(aim.weapon==='airstrike'&&pathIndex>=3?1:0))/(aim.weapon==='airstrike'?2:1);
          if(!event || progress<event.progress || progress===event.progress&&tank.id<battlefield.tanks[event.tankIndex].id) event={tankIndex,pathIndex,triggerIndex,progress,point:{x:previous.x+(point.x-previous.x)*contact,y:previous.y+(point.y-previous.y)*contact}};
          break;
        }
      });
    });
    if(!event) break;
    const trigger=event as {tankIndex:number;pathIndex:number;triggerIndex:number;progress:number;point:ArtilleryPoint};
    const tank=battlefield.tanks[trigger.tankIndex];considered.add(tank.id);
    const dangers=shot.explosions.length?shot.explosions:[trigger.point];
    const clearance=(candidate:ArtilleryTank)=>Math.min(...dangers.map(p=>Math.hypot(candidate.x-p.x,candidate.y-p.y)));
    let bestRisk=risk(shot,tank),bestClearance=clearance(tank),best:{battlefield:ArtilleryState;shot:ArtilleryShot;tank:ArtilleryTank}|undefined;
    for(const direction of [-1,1] as const) {
      // Reuse all ordinary movement constraints without changing the shooter's movement budget.
      const moved=moveArtilleryTank({...battlefield,current:trigger.tankIndex,movementUsed:0},direction,40);
      const candidate=moved.tanks[trigger.tankIndex];
      if(Math.abs(candidate.x-tank.x)<1e-8) continue;
      // Never place the tank in a flight segment that has already elapsed at the dodge trigger.
      const crossesPast=paths.some((path,pathIndex)=>{
        const localProgress=aim.weapon==='airstrike'?trigger.progress*2-(pathIndex>=3?1:0):trigger.progress;
        const end=Math.min(1,localProgress)*Math.max(1,path.length-1);
        for(let i=0;i<path.length && i<=Math.ceil(end);i++) {
          const from=path[Math.max(0,i-1)],point=path[i],fraction=i>end?end-Math.floor(end):1;
          const to={x:from.x+(point.x-from.x)*fraction,y:from.y+(point.y-from.y)*fraction};
          if(artilleryTankContact(candidate,from,to)) return true;
        }
        return false;
      });
      if(crossesPast) continue;
      const future=clone(battlefield);Object.assign(future.tanks[trigger.tankIndex],{x:candidate.x,y:candidate.y,fuel:candidate.fuel,crabWalkArmed:false});
      const retraced=traceShot(future,aim),candidateRisk=risk(retraced,candidate),candidateClearance=clearance(candidate);
      if(candidateRisk<bestRisk-1e-8 || Math.abs(candidateRisk-bestRisk)<1e-8&&candidateClearance>bestClearance+1e-8) {
        best={battlefield:future,shot:retraced,tank:candidate};bestRisk=candidateRisk;bestClearance=candidateClearance;
      }
    }
    if(!best) continue;
    evasions.push({tankId:tank.id,from:{x:tank.x,y:tank.y},to:{x:best.tank.x,y:best.tank.y},pathIndex:trigger.pathIndex,triggerIndex:trigger.triggerIndex,triggerProgress:0});
    battlefield=best.battlefield;shot=best.shot;
  }
  if(evasions.length) {
    const paths=shot.paths ?? [shot.path];
    shot.evasions=evasions.map(event=>({...event,triggerProgress:clamp(event.triggerIndex/Math.max(1,(paths[event.pathIndex]??shot.path).length-1),0,1)}));
  }
  return {battlefield,shot};
}
export function fireArtilleryShot(state: ArtilleryState, aim: ArtilleryAim, expectedRevision?: number, _timing: ArtilleryEMPTiming = {}): { state: ArtilleryState; shot: ArtilleryShot } {
  validate(state, aim, expectedRevision);
  if (!hasArtilleryWeapon(state, aim.weapon)) throw new Error('That weapon is unavailable or disabled by EMP.');
  const {shot,battlefield}=resolveCrabWalk(state,aim), next=clone(battlefield), actor=next.tanks[next.current];
  delete next.empWindow;
  if(shot.airDefenseTankId!==undefined) next.tanks.find(t=>t.id===shot.airDefenseTankId)!.airDefenseAmmo--;
  const disabledIds = new Set<number>(), eliminations: string[] = [];
  if(shot.moon) next.moonFallen=true;
  if(aim.weapon==='grenade' && !actor.watermelonClaimed && shot.bounces?.some(point=>state.obstacles.some(obstacle=>obstacle.kind==='tree'&&obstacle.hp>0&&obstacleContains(obstacle,point.x,point.y)))){actor.watermelonClaimed=true;actor.ammo.watermelon=1;shot.message+=' WATERMELON UNLOCKED!';}
  const quakeReactions=new Map<number,{proximity:number;damage:number}>();
  const impactDamage=shot.moon?65:ARTILLERY_WEAPONS[aim.weapon].damage;
  if (aim.weapon === 'watermelon' && state.rules.practice) actor.ammo.watermelon--;
  if (!state.rules.practice) {
    if (aim.weapon === 'airstrike') { next.airstrike.used = true; actor.ammo.airstrike--; }
    else if (aim.weapon !== 'shell') actor.ammo[aim.weapon]--;
  }
  const deal = (tank: ArtilleryTank, amount: number, bypassShield = false, environmental = false, cause: string = shot.moon ? 'falling moon' : `${ARTILLERY_WEAPONS[aim.weapon].name} impact`) => {
    if (!environmental && next.teamMode && tank.id !== actor.id && tank.team === actor.team) return;
    if (tank.hp <= 0 || amount <= 0) return;
    const beforeHP = tank.hp;
    const absorbed = bypassShield ? 0 : Math.min(tank.shield, amount);
    tank.shield -= absorbed; if(tank.shield===0) tank.shieldTurns=0; tank.hp = Math.max(0, tank.hp - (amount - absorbed));
    if (tank.hp === 0) eliminations.push(`${tank.name} was eliminated by ${cause} (${beforeHP} HP lost).`);
  };
  const quakeDamage = (distance: number) => distance <= ARTILLERY_WEAPONS.quake.shockRadius ? Math.round(ARTILLERY_WEAPONS.quake.damage * (1 - distance / ARTILLERY_WEAPONS.quake.shockRadius)) : 0;
  for (const explosion of shot.explosions) {
    const shockY = terrainHeight(state.terrain, explosion.x);
    for (const tank of next.tanks) {
      const missileShieldHit = ['guided','hellfire','airstrike'].includes(aim.weapon) && battlefield.tanks.find(t=>t.id===tank.id)!.shield>0 && explosion.y<=tank.y-8+1e-6 && Math.abs(Math.hypot(explosion.x-tank.x,explosion.y-(tank.y-8))-32)<1e-5;
      const directHit = missileShieldHit || aim.weapon !== 'quake' && artilleryTankContact(tank, explosion, explosion, tank.id === actor.id ? aim.angle : undefined);
      const distance = directHit ? 0 : Math.hypot(tank.x - explosion.x, tank.y - ((aim.weapon === 'quake' && !shot.moon) ? shockY : explosion.y));
      const damage = (aim.weapon === 'quake' && !shot.moon) ? quakeDamage(distance) : Math.round(impactDamage * clamp(1 - Math.max(0, distance - 13) / explosion.radius, 0, 1));
      const beforeHP = tank.hp, beforeShield = tank.shield;
      if (aim.weapon === 'emp' && tank.shield > 0) continue;
      deal(tank, damage);
      if(aim.weapon==='quake' && !shot.moon && distance<ARTILLERY_WEAPONS.quake.shockRadius){
        const previous=quakeReactions.get(tank.id);
        quakeReactions.set(tank.id,{proximity:Math.max(previous?.proximity??0,1-distance/ARTILLERY_WEAPONS.quake.shockRadius),damage:(previous?.damage??0)+beforeHP-tank.hp+beforeShield-tank.shield});
      }
      if (aim.weapon === 'emp' && tank.hp > 0 && tank.id !== actor.id && (!next.teamMode || tank.team !== actor.team) && (tank.hp < beforeHP || tank.shield < beforeShield)) { tank.empTurns = 2; disabledIds.add(tank.id); }
    }
    if (aim.weapon === 'emp') continue;
    for (const obstacle of next.obstacles) {
      const dx = Math.max(0, Math.abs(explosion.x - obstacle.x) - obstacle.width / 2);
      const damageY = (aim.weapon === 'quake' && !shot.moon) ? shockY : explosion.y;
      const dy = Math.max(obstacle.y - damageY, 0, damageY - (obstacle.y + obstacle.height));
      const damage = (aim.weapon === 'quake' && !shot.moon) ? quakeDamage(Math.hypot(dx, dy)) : Math.round(impactDamage * clamp(1 - Math.hypot(dx, dy) / explosion.radius, 0, 1));
      const material = materialForObstacle(obstacle);
      obstacle.material = material;
      obstacle.hp = Math.max(0, obstacle.hp - Math.round(damage * MATERIAL_PROFILES[material].damageMultiplier * (obstacle.kind === 'mountain' && aim.weapon === 'hellfire' ? .45 : 1)));
      if (obstacle.kind === 'bridge' || obstacle.kind === 'tower') {
        const structural = damageStructureSupports(obstacle, obstacle.supports ?? createStructureSupports(obstacle), { x: explosion.x, y: damageY }, explosion.radius, impactDamage);
        obstacle.supports = structural.supports;
        if (structural.collapsed) obstacle.hp = 0;
      }
    }
    next.terrain = next.terrain.map((height, i) => {
      const dx = i * 5 - explosion.x;
      return Math.abs(dx) < explosion.radius ? Math.min(540, Math.max(height, explosion.y + Math.sqrt(explosion.radius ** 2 - dx ** 2))) : height;
    });
  }
  if (aim.weapon !== 'emp') for (const obstacle of next.obstacles) {
    const y = settleArtilleryObstacle(obstacle, next.terrain).y;
    obstacle.hp = Math.max(0, obstacle.hp - Math.floor(Math.max(0, y - obstacle.y - 20) * (obstacle.kind === 'mountain' ? .2 : .6)));
    obstacle.y = y;
  }
  // Damaged mountain faces shed persistent stone chunks before total collapse.
  const shedChunks: ArtilleryObstacle[] = [];
  let nextChunkId = Math.max(-1, ...next.obstacles.map(obstacle => obstacle.id)) + 1;
  for (const obstacle of next.obstacles) if (obstacle.kind === 'mountain' && obstacle.hp > 0) {
    const level = Math.min(3, Math.floor((1 - obstacle.hp / obstacle.maxHp) * 4));
    const previousLevel = obstacle.shedLevel ?? 0;
    for (let chunk = previousLevel; chunk < level; chunk++) {
      const size = clamp(obstacle.width * .16, 7, 18);
      shedChunks.push(settleArtilleryObstacle({ id: nextChunkId++, kind: 'rubble', material: 'stone', x: clamp(obstacle.x + (chunk % 2 ? 1 : -1) * (obstacle.width * .4 + size * .3), size, ARTILLERY_WIDTH - size), y: 0, width: size * 1.3, height: size, hp: 16, maxHp: 16 }, next.terrain));
    }
    obstacle.shedLevel = level;
  }
  next.obstacles.push(...shedChunks);
  // Collapse only after every blast and terrain-settling effect has resolved.
  // Fresh rubble therefore survives the shot that destroys its obstacle.
  next.obstacles = next.obstacles.map(obstacle => obstacle.kind !== 'rubble' && obstacle.hp <= 0 && state.obstacles.some(original => original.id === obstacle.id && original.kind !== 'rubble' && original.hp > 0)
    ? settleArtilleryObstacle({ ...obstacle, material: materialForObstacle(obstacle), supports: undefined, kind: 'rubble', height: clamp(Math.round(obstacle.height * 35 / 100), 8, 84), hp: 30, maxHp: 30 }, next.terrain)
    : obstacle);
  shot.collapses = state.obstacles.filter(original => (original.kind === 'bridge' || original.kind === 'tower') && original.hp > 0 && next.obstacles.some(obstacle => obstacle.id === original.id && obstacle.kind === 'rubble')).map(obstacle => obstacle.id);
  if(shot.moon) next.obstacles.push(settleArtilleryObstacle({id:Math.max(-1,...next.obstacles.map(o=>o.id))+1,kind:'rubble',x:shot.moon.x,y:0,width:105,height:42,hp:60,maxHp:60},next.terrain));
  if (aim.weapon !== 'emp') for (const tank of next.tanks) {
    const y = artilleryTankFooting(next, tank.x, tank.y);
    const fallDamage = Math.floor(Math.max(0, y - tank.y - 20) * 0.6);
    deal(tank, aim.weapon === 'bunker' || shot.moon ? Math.min(12, fallDamage) : fallDamage, true, false, 'fall damage'); tank.y = y;
  }
  if(shot.explosions.length){
    const distanceBonusEligible=!shot.moon && !['airstrike','hellfire','guided'].includes(aim.weapon);
    const launchX=state.tanks[state.current].x;
    const enemyDamage=state.tanks.reduce((sum,tank)=>{
      if(tank.id===actor.id || state.teamMode && tank.team===actor.team)return sum;
      const damage=Math.max(0,tank.hp-next.tanks.find(t=>t.id===tank.id)!.hp);
      // Use pre-shot horizontal separation, never flight length or post-blast movement.
      const bonus=distanceBonusEligible?Math.round(damage*Math.min(.5,Math.abs(tank.x-launchX)/2000)):0;
      return sum+damage+bonus;
    },0);
    const houseDamage=state.obstacles.reduce((sum,original)=>{
      if(original.kind!=='house' || original.hp<=0)return sum;
      const remaining=next.obstacles.find(obstacle=>obstacle.id===original.id);
      return sum+Math.max(0,original.hp-(remaining?.kind===original.kind?remaining.hp:0));
    },0);
    actor.score+=enemyDamage-houseDamage;
  }
  if(aim.weapon==='quake' && !shot.moon){
    shot.aimDisruptions=next.tanks.flatMap(tank=>{
      const reaction=quakeReactions.get(tank.id);if(!reaction || tank.hp<=0)return [];
      const strength=clamp(reaction.proximity*.65+Math.min(1,reaction.damage/ARTILLERY_WEAPONS.quake.damage)*.35,0,1);
      if(strength<=0)return [];
      const rng=artillerySeededRandom(Math.imul(state.scene.seed,0x9e3779b9)^Math.imul(state.round,7919)^Math.imul(state.turn+1,65537)^Math.imul(tank.id+1,0x45d9f3b));
      return [{playerId:tank.id,strength,angleDelta:(rng()<.5?-1:1)*Math.max(1,Math.round(strength*12)),powerDelta:(rng()<.5?-1:1)*Math.max(1,Math.round(strength*8))}];
    });
  }
  actor.empTurns = Math.max(0, actor.empTurns - 1); completeDefenseTurn(next);
  next.turn++; next.revision++;

  shot.damage = next.tanks.flatMap((tank, i) => state.tanks[i].hp > tank.hp ? [{ playerId: tank.id, amount: state.tanks[i].hp - tank.hp }] : []);
  if (shot.damage.length) shot.message += ` ${shot.damage.map(d => `${next.tanks.find(t => t.id === d.playerId)!.name}: −${d.amount} HP`).join('; ')}.`;
  if (resolveRound(next, eliminations)) {
    shot.message += ` ${next.roundEndReason}`;
    const winner = next.tanks.find(tank => tank.id === next.winner);
    shot.message += winner ? (next.teamMode ? ' Team ' + (next.winningTeam! + 1) + ' wins the round!' : ' ' + winner.name + ' wins the round!') : ' The round is a draw.';
    if (next.matchOver) shot.message += ' Match complete!';
  } else advanceCurrent(next);
  if (disabledIds.size > 0) shot.message += ' Airstrike, Hellfire and Guided Missile disabled until each affected enemy finishes two turns.';
  next.lastTurnMessage = shot.message;
  updateAirstrike(next);
  return { state: next, shot };
}
export function nextArtilleryRound(state: ArtilleryState, _rng?: () => number): ArtilleryState {
  if (state.matchOver) throw new Error('The match is complete. Start a new match.');
  if (state.phase !== 'over') throw new Error('Finish this round first.');
  const next = createArtilleryGame({ players: state.tanks.length, humanCount: state.tanks.filter(t => t.human).length, names: state.tanks.map(t => t.name), rules: state.rules, teamMode: state.teamMode, teams: state.tanks.map(t => t.team), scene: { ...state.scene, seed: (state.scene.seed + 7918) % 999999 + 1 } });
  next.moonFallen = state.moonFallen; // Match-wide: only a new game resets the Easter egg.
  next.round = state.round + 1; next.windHoldTurns = windHoldFor(next.scene.seed, next.round, 0); next.revision = state.revision + 1; next.current = turnOrder(next)[(next.round - 1) % next.tanks.length];
  next.tanks.forEach((tank, i) => { tank.appearance = state.tanks[i].appearance; tank.watermelonClaimed=state.tanks[i].watermelonClaimed; tank.ammo.watermelon=state.tanks[i].ammo.watermelon; tank.wins = state.tanks[i].wins; tank.score = state.tanks[i].score; tank.human = state.tanks[i].human; });
  return next;
}
export const fire = fireArtilleryShot;
export const nextRound = nextArtilleryRound;








/** Passing consumes a real turn, so repeated timeouts still reach the round limit. */
export function skipArtilleryTurn(state: ArtilleryState, expectedRevision?: number): ArtilleryState {
  validate(state, undefined, expectedRevision);
  const next = clone(state); completeDefenseTurn(next); next.tanks[next.current].empTurns = Math.max(0, next.tanks[next.current].empTurns - 1); delete next.empWindow; next.turn++; next.revision++;
  const eliminations: string[] = [];
  next.lastTurnMessage = `${state.tanks[state.current].name}'s turn ended without firing.`;

  if (!resolveRound(next, eliminations)) { advanceCurrent(next); }
  else next.lastTurnMessage += ` ${next.roundEndReason}`;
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
/** Reachable deck tops are footing; a tank beneath a span remains beneath it. */
function artilleryTankFooting(state: ArtilleryState, x: number, previousY: number, maxRise = 0): number {
  let footing = terrainHeight(state.terrain, x) - 9;
  for (const obstacle of state.obstacles) {
    if (obstacle.kind !== 'bridge' || obstacle.hp <= 0 || obstacle.supports?.some(support => support.hp <= 0)) continue;
    if (x < obstacle.x - obstacle.width / 2 || x > obstacle.x + obstacle.width / 2) continue;
    const deck = obstacle.y + obstacle.height * .1 - 9;
    if (deck >= previousY - maxRise - 1e-8 && deck < footing) footing = deck;
  }
  return footing;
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
  const tank = state.tanks[state.current];
  let x = tank.x, y = tank.y, travelled = 0;
  const budget = Math.min(distance, tank.fuel, ARTILLERY_MAX_MOVEMENT - state.movementUsed);
  const depth = (at: number, footing: number) => footing + 9 - terrainHeight(state.baselineTerrain, at);
  let trapped = depth(x, y) > 18;
  while (travelled < budget - 1e-9) {
    const step = Math.min(1, budget - travelled), candidateX = x + direction * step;
    if (candidateX < 14 || candidateX > ARTILLERY_WIDTH - 14) break;
    const candidateY = artilleryTankFooting(state, candidateX, y, 1.5 * step), rise = y - candidateY, drop = candidateY - y;
    if (rise > 1.5 * step + 1e-8 || drop > 3 * step + 1e-8 || (trapped && depth(candidateX, candidateY) <= 18)) break;
    if (state.tanks.some(other => other.id !== tank.id && other.hp > 0 && Math.abs(other.x - candidateX) < 40)) break;
    if (state.obstacles.some(obstacle => coverBlocksHull(obstacle, candidateX, candidateY))) break;
    x = candidateX; y = candidateY; travelled += step; trapped ||= depth(x, y) > 18;
  }
  if (travelled <= 0) return state;
  const next = clone(state), moved = next.tanks[next.current];
  moved.x = x; moved.y = y; moved.fuel = Math.max(0, moved.fuel - travelled);
  next.movementUsed += travelled; next.revision++;
  return next;
}
