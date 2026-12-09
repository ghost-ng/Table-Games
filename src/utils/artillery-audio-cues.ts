import type {BoardShot} from '../components/games/artillery/ArtilleryBoard.types';
import type {FeedbackEvent} from '../components/games/artillery/useArtilleryFeedback.types';
export function artilleryAudioCues(shot:BoardShot):{at:number;event:FeedbackEvent}[]{
 const cues:{at:number;event:FeedbackEvent}[]=[];
 const end=shot.weapon==='emp'?.55:shot.weapon==='bunker'?.73:.78;
 let lastBounce=-1;
 for(const bounce of shot.bounces??[]){let closest=0,distance=Infinity;shot.path.forEach((p,i)=>{const d=Math.hypot(p.x-bounce.x,p.y-bounce.y);if(d<distance){closest=i;distance=d;}});const at=end*closest/Math.max(1,shot.path.length-1);if(at-lastBounce>.015){cues.push({at,event:'bounce'});lastBounce=at;}}
 if(shot.burrowStart)cues.push({at:.42,event:'burrow'});
 if(shot.splitIndex!==undefined)cues.push({at:end*shot.splitIndex/Math.max(1,...(shot.paths??[shot.path]).map(path=>path.length-1)),event:'split'});
 for(const dodge of shot.evasions??[])cues.push({at:end*dodge.triggerProgress,event:'move'});
 if(shot.moon)cues.push({at:.45,event:'moon'});
 return cues.sort((a,b)=>a.at-b.at);
}
