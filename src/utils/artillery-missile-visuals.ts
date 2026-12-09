import type { ArtilleryBoardProps, BoardShot } from '../components/games/artillery/ArtilleryBoard.types';
import { createShotPlayback } from './artillery-animation';

export type MissileStyle = ArtilleryBoardProps['styleMode'];
export const missileFlamePalette = (style: MissileStyle) => ({
  cosmic: { outer: '#ff8d4d', inner: '#ffe5a0', core: '#fffbed' },
  neon: { outer: '#ff65c8', inner: '#ffcf57', core: '#fffbd1' },
  retro: { outer: '#ff5500', inner: '#ffff55', core: '#ffffff' },
  realistic: { outer: '#df793b', inner: '#ffc978', core: '#fff0cb' },
  digital: { outer: '#4faaa6', inner: '#a4e0cf', core: '#e8f6cc' },
}[style]);

/** Heading uses the next segment at launch so downward drops never face sideways. */
export function missileHeading(path: {x:number;y:number}[], index:number) {
  const before = path[Math.max(0,index-1)], after = path[index === 0 ? Math.min(1,path.length-1) : index];
  return before && after ? Math.atan2(after.y-before.y,after.x-before.x) : 0;
}

/** Local burst progress comes from shotDisplayFrame, never the aiming preview. */
export function airstrikeWarningFrame(shot:BoardShot|null|undefined,progress:number) {
  if(shot?.weapon !== 'airstrike' || progress >= .8 || progress < 0) return [];
  const flightMs=createShotPlayback(shot).flightMs;
  const remaining=progress < .78 ? flightMs*(1-progress/.78)+29 : 29*(.8-progress)/.02;
  if(remaining>700)return [];
  return shot.explosions.map(blast=>({x:blast.x,y:blast.y,radius:Math.max(16,Math.min(32,blast.radius*.65))}));
}
