import type { TankAppearanceId } from '../../../utils/artillery-tank-appearance';
import type { ArtilleryMaterial, StructureSupport } from '../../../engines/artillery-materials';
import { createShotPlayback } from '../../../utils/artillery-animation';
export type BoardTank = {
  appearance?: TankAppearanceId;
  id: string | number;
  name: string;
  human: boolean;
  x: number;
  y: number;
  hp: number;
  shield: number;
  empTurns?: number;
  team?: number;
};

export type BoardObstacle = { id: string | number; material?: ArtilleryMaterial; supports?: StructureSupport[]; shedLevel?: number; kind?: 'crystal' | 'spire' | 'basalt' | 'bridge' | 'tower' | 'tree' | 'mountain' | 'building' | 'boulder' | 'rock' | 'rubble' | 'house' | 'wreckage'; houseStyle?: number; x: number; y: number; width: number; height: number; hp: number; maxHp: number };
export type BoardShot = { collapses?: (string | number)[]; moon?: {x:number;y:number}; evasions?: { tankId: number; from: { x: number; y: number }; to: { x: number; y: number }; pathIndex: number; triggerIndex: number; triggerProgress: number }[]; weapon?: 'guided' | 'shell' | 'burst' | 'quake' | 'heavy' | 'drill' | 'emp' | 'ricochet' | 'airstrike' | 'bunker' | 'shellshock' | 'hellfire' | 'grenade' | 'watermelon'; fuseDurationMs?: number; droneOrigin?: { x: number; y: number }; target?: { x: number; y: number }; guidanceEndIndex?: number; splitPoint?: { x: number; y: number }; splitIndex?: number; burrowStartIndex?: number; burrowStart?: { x: number; y: number }; path: { x: number; y: number }[]; paths?: { x: number; y: number }[][]; explosions: { x: number; y: number; radius: number }[]; shockwaves?: { x: number; y: number; radius: number }[]; bounces?: { x: number; y: number }[]; message?: string };

export type ArtilleryBoardProps = {
  state: { terrain: number[]; baselineTerrain?: number[]; tanks: BoardTank[]; current: number; wind: number; round: number; revision: number; turn: number; phase: 'aim' | 'over'; winner: unknown; teamMode?: boolean; obstacles?: BoardObstacle[]; scene?: { seed: number } };
  guided?: {interceptor?:{x:number;y:number};interceptProgress?:number;x:number;y:number;heading:number;phase:'ready'|'countdown'|'flight';countdown?:number};
  onGuidance?: (point:{x:number;y:number})=>void;
  selectedWeapon?: NonNullable<BoardShot['weapon']>;
  extendedGuide?: boolean;
  droneDirection?: 1 | -1;
  drone?: { x: number; y: number };
  airDefenseIntercept?: { drone: { x: number; y: number }; missile?: { x: number; y: number }; progress: number; phase: 'incoming' | 'falling' };
  target?: { x: number; y: number };
  targeting?: boolean;
  shieldFailure?: { ids: (string | number)[]; progress: number };
  countdown?: number;
  empStatus?: { disabledIds: (string | number)[]; remainingTurns: number };
  onTarget?: (point: { x: number; y: number }) => void;
  angle: number;
  power: number;
  shot?: BoardShot | null;
  practiceShot?: BoardShot | null;
  progress: number;
  styleMode: 'cosmic' | 'neon' | 'retro' | 'realistic' | 'digital';
  scenery: 'aurora' | 'sunset' | 'crystal' | 'synthwave' | 'forest' | 'coast' | 'alpine' | 'lunar' | 'gasgiant' | 'volcanic';
  onAim?: (angle: number, power: number) => void;
  onTankDoubleTap?: () => void;
  disabled?: boolean;
  reducedMotion?: boolean;
  backdropUrl?: string;
  viewControlsOffset?: { top: number; left: number };
};

// Use recorded endpoints rather than offsets: committed state may already contain the dodge.
export function boardEvasionFrame(state: ArtilleryBoardProps['state'], shot: BoardShot | null | undefined, progress: number, reducedMotion?: boolean) {
  if (!shot?.evasions?.length) return { state, description: '' };
  const flightEnd = shot.weapon === 'airstrike' ? 1 : shot.weapon === 'emp' ? .55 : shot.weapon === 'bunker' ? .73 : .78;
  const dodging: string[] = [];
  const tanks = state.tanks.map(tank => {
    const dodge = shot.evasions!.find(event => event.tankId === tank.id);
    if (!dodge) return tank;
    let start = dodge.triggerProgress * flightEnd;
    if(shot.weapon==='airstrike' && (shot.paths?.length??0)>=6){
      const firstPaths=shot.paths!.slice(0,3),first=createShotPlayback({...shot,path:firstPaths[1],paths:firstPaths,explosions:shot.explosions.slice(0,3)});
      start=((dodge.pathIndex>=3?first.durationMs+250:0)+dodge.triggerIndex*14)/createShotPlayback(shot).durationMs;
    }
    if (shot.weapon === 'bunker' && shot.burrowStart && shot.burrowStartIndex !== undefined) {
      const entry = shot.burrowStartIndex;
      start = dodge.triggerIndex <= entry
        ? dodge.triggerIndex / Math.max(1, entry) * .42
        : .42 + (dodge.triggerIndex - entry) / Math.max(1, shot.path.length - 1 - entry) * (.73 - .42);
    }
    start = Math.max(0, Math.min(flightEnd, start));
    const duration = Math.max(.001, Math.min(.078, flightEnd - start));
    const fraction = progress >= flightEnd ? 1 : Math.max(0, Math.min(1, (progress - start) / duration));
    const t = reducedMotion ? progress >= start ? 1 : 0 : fraction * fraction * (3 - 2 * fraction);
    if (progress >= start && progress <= start + duration && progress < flightEnd) dodging.push(tank.name);
    return { ...tank, x: dodge.from.x + (dodge.to.x - dodge.from.x) * t, y: dodge.from.y + (dodge.to.y - dodge.from.y) * t };
  });
  return { state: { ...state, tanks }, description: dodging.length ? `Dodge: ${dodging.join(', ')}.` : '' };
}

export const SHIELD_POWER_OFF_MS = 1400;
// Hold the dome through two flickers, then collapse its height toward the tank.
export function shieldFailureFrame(progress: number, reducedMotion?: boolean) {
  const t = Math.max(0, Math.min(1, progress));
  if (reducedMotion) return { opacity: .8 * (1 - t), height: 1 };
  const collapse = Math.max(0, (t - .6) / .4);
  return {
    opacity: t < .6 ? (t < .16 || t >= .3 && t < .46 ? .95 : .16) : .9 * (1 - collapse),
    height: 1 - collapse * collapse,
  };
}

// Deterministic branching currents shared by canvas and native renderers.
export function empCurrents(radius: number, progress: number, reducedMotion?: boolean) {
  const phase = reducedMotion ? .5 : progress;
  return Array.from({ length: 14 }, (_, strand) => {
    const angle = strand * Math.PI * 2 / 14;
    const reach = radius * (.65 + .3 * Math.sin(strand * 4.1) ** 2);
    const points = Array.from({ length: 9 }, (_, step) => {
      const r = reach * step / 8;
      const bend = Math.sin(step * 2.7 + strand * 3 + phase * 17) * .14 + Math.sin(phase * 6 + strand) * step / 35;
      return { x: Math.cos(angle + bend) * r, y: Math.sin(angle + bend) * r };
    });
    const root = points[5], tip = points[6];
    return [points, [root, { x: tip.x + Math.cos(angle + 1) * radius * .12, y: tip.y + Math.sin(angle + 1) * radius * .12 }]];
  }).flat();
}
