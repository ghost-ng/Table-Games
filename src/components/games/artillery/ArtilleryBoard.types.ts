export type BoardTank = {
  id: string | number;
  name: string;
  human: boolean;
  x: number;
  y: number;
  hp: number;
  shield: number;
  team?: number;
};

export type BoardObstacle = { id: string | number; kind?: 'tree' | 'mountain' | 'building' | 'boulder' | 'rock' | 'rubble'; x: number; y: number; width: number; height: number; hp: number; maxHp: number };
export type BoardShot = { weapon?: 'shell' | 'burst' | 'quake' | 'heavy' | 'drill' | 'emp' | 'ricochet' | 'airstrike' | 'bunker' | 'shellshock' | 'hellfire'; droneOrigin?: { x: number; y: number }; target?: { x: number; y: number }; guidanceEndIndex?: number; splitPoint?: { x: number; y: number }; splitIndex?: number; burrowStartIndex?: number; burrowStart?: { x: number; y: number }; path: { x: number; y: number }[]; paths?: { x: number; y: number }[][]; explosions: { x: number; y: number; radius: number }[]; shockwaves?: { x: number; y: number; radius: number }[]; bounces?: { x: number; y: number }[]; message?: string };

export type ArtilleryBoardProps = {
  state: { terrain: number[]; tanks: BoardTank[]; current: number; wind: number; round: number; revision: number; turn: number; phase: 'aim' | 'over'; winner: unknown; teamMode?: boolean; obstacles?: BoardObstacle[]; scene?: { seed: number } };
  selectedWeapon?: NonNullable<BoardShot['weapon']>;
  extendedGuide?: boolean;
  drone?: { x: number; y: number };
  target?: { x: number; y: number };
  countdown?: number;
  empStatus?: { disabledIds: (string | number)[]; remainingSeconds: number };
  onTarget?: (point: { x: number; y: number }) => void;
  angle: number;
  power: number;
  shot?: BoardShot | null;
  practiceShot?: BoardShot | null;
  progress: number;
  styleMode: 'cosmic' | 'neon' | 'retro' | 'realistic';
  scenery: 'aurora' | 'sunset' | 'crystal' | 'synthwave' | 'forest' | 'coast' | 'alpine' | 'lunar' | 'gasgiant' | 'volcanic';
  onAim?: (angle: number, power: number) => void;
  onTankDoubleTap?: () => void;
  disabled?: boolean;
  reducedMotion?: boolean;
  backdropUrl?: string;
};
