import type { BoardShot } from '../components/games/artillery/ArtilleryBoard.types';
import { shotDisplayFrame } from './artillery-animation';
export interface StructureCollapseFrame { progress:number; opacity:number; rubbleOpacity:number; rotation:number; scaleY:number; drop:number }
/** Final-blast clock prevents a structure recovering between the two airstrike bursts. */
export function structureCollapseFrame(shot:BoardShot|null|undefined,progress:number,id:string|number,reducedMotion=false):StructureCollapseFrame {
 const still={progress:0,opacity:1,rubbleOpacity:0,rotation:0,scaleY:1,drop:0};
 if(!shot?.collapses?.includes(id)||!Number.isFinite(progress))return still;
 const frame=shotDisplayFrame(shot,Math.max(0,Math.min(1,progress)));
 if(shot.weapon==='airstrike'&&(shot.paths?.length??0)>=6&&frame.burst===0)return still;
 const start=shot.moon?.8:shot.weapon==='bunker'?.73:.8;
 const local=shot.moon?progress:frame.progress;
 const t=Math.max(0,Math.min(1,(local-start)/(1-start)));
 const eased=t*t*(3-2*t);
 const side=String(id).split('').reduce((sum,char)=>sum+char.charCodeAt(0),0)%2?1:-1;
 return {progress:eased,opacity:1-eased,rubbleOpacity:eased,rotation:reducedMotion?0:side*.2*eased,scaleY:reducedMotion?1:1-.68*eased,drop:reducedMotion?0:.08*eased};
}
