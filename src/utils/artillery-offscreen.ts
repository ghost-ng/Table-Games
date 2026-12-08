import type { BoardShot } from '../components/games/artillery/ArtilleryBoard.types';
import { ARTILLERY_WEAPONS } from '../engines/artillery';
import { shotDisplayFrame } from './artillery-animation';

export type ProjectileIndicatorPoint = { id: string; x: number; y: number; label: string; color?: string };
export type ProjectileViewBounds = { x: number; y: number; width: number; height: number };
export type OffscreenIndicator = ProjectileIndicatorPoint & { left: number; top: number; arrow: string; direction: string };
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** Percent coordinates at the actual visible viewport edge, independent of camera zoom/pan. */
export function getOffscreenIndicators(points: readonly ProjectileIndicatorPoint[], bounds: ProjectileViewBounds): OffscreenIndicator[] {
 if (![bounds.x,bounds.y,bounds.width,bounds.height].every(Number.isFinite) || bounds.width<=0 || bounds.height<=0) return [];
 return points.flatMap(point => {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return [];
  const x=(point.x-bounds.x)/bounds.width, y=(point.y-bounds.y)/bounds.height;
  if (x>=0 && x<=1 && y>=0 && y<=1) return [];
  const dx=x-.5,dy=y-.5,scale=.5/Math.max(Math.abs(dx),Math.abs(dy));
  const angle=Math.atan2(dy*bounds.height,dx*bounds.width);
  const index=(Math.round(angle/(Math.PI/4))+8)%8;
  return [{...point,left:clamp((.5+dx*scale)*100,0,100),top:clamp((.5+dy*scale)*100,0,100),
   arrow:['→','↘','↓','↙','←','↖','↑','↗'][index],direction:['right','below right','below','below left','left','above left','above','above right'][index]}];
 });
}

/** Mirrors the renderers' local burst and fuse clocks. Moon events have their own overlay. */
export function shotIndicatorPoints(input: BoardShot | null | undefined, progress: number): ProjectileIndicatorPoint[] {
 if (!input || input.moon || !Number.isFinite(progress)) return [];
 const frame=shotDisplayFrame(input,progress), shot=frame.shot!;
 const weapon=shot.weapon??'shell', p=clamp(frame.progress,0,1);
 const end=weapon==='bunker'?.73:weapon==='emp'?.55:weapon==='grenade'?.78:.8;
 if (p>=end) return [];
 const flightEnd=weapon==='bunker'?.73:weapon==='emp'?.55:.78;
 const allPaths=shot.paths?.length?shot.paths:[shot.path];
 const length=Math.max(1,...allPaths.map(path=>path.length));
 const hasBurrow=weapon==='bunker' && !!shot.burrowStart && shot.burrowStartIndex!==undefined;
 const entry=clamp(shot.burrowStartIndex??shot.path.length-1,0,Math.max(0,shot.path.length-1));
 const bunkerAt=hasBurrow?(p<.42?p/.42*entry:entry+clamp((p-.42)/.31,0,1)*(shot.path.length-1-entry)):clamp(p/.73,0,1)*(shot.path.length-1);
 const at=weapon==='bunker'?bunkerAt:clamp(p/flightEnd,0,1)*(length-1);
 const paths=weapon==='bunker'?[shot.path]:weapon==='shellshock' && shot.splitIndex!==undefined && Math.floor(at)<shot.splitIndex?[allPaths[0]]:allPaths;
 return paths.flatMap((path,i)=>{
  if (!path.length) return [];
  const index=clamp(Math.floor(at),0,path.length-1),point=path[index],next=path[Math.min(index+1,path.length-1)];
  const fraction=weapon==='bunker'?at-Math.floor(at):0;
  return [{id:`${weapon}-${frame.burst}-${i}`,x:point.x+(next.x-point.x)*fraction,y:point.y+(next.y-point.y)*fraction,label:ARTILLERY_WEAPONS[weapon].name}];
 });
}
