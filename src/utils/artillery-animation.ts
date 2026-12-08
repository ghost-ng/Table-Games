import type { BoardShot } from '../components/games/artillery/ArtilleryBoard.types';

/** Advance physics trajectory samples at a fixed rate, independent of target range.
 * Blast and underground-bore phases have their own clocks. */
export function createShotPlayback(shot: BoardShot): {flightMs:number;durationMs:number;progressAt:(elapsedMs:number)=>number} {
  if(shot.moon){
    const flightMs=Math.max(1,shot.path.length-1)*14,phases=[{ms:flightMs,end:.3},{ms:700,end:.45},{ms:1400,end:.8},{ms:1200,end:1}],durationMs=flightMs+3300;
    return {flightMs,durationMs,progressAt:elapsed=>{let left=Math.max(0,elapsed),previous=0;for(const phase of phases){if(left<phase.ms)return previous+(phase.end-previous)*left/phase.ms;left-=phase.ms;previous=phase.end;}return 1;}};
  }
  if(shot.weapon==='airstrike' && (shot.paths?.length ?? 0)>=6){
    const bursts=airstrikeBursts(shot).map(createShotPlayback),durationMs=bursts[0].durationMs+250+bursts[1].durationMs;
    return {flightMs:bursts[0].flightMs+bursts[1].flightMs,durationMs,progressAt:ms=>Math.max(0,Math.min(1,ms/durationMs))};
  }
  const burrowing = shot.weapon === 'bunker' && !!shot.burrowStart && shot.burrowStartIndex !== undefined;
  const samples = burrowing ? shot.burrowStartIndex! : Math.max(shot.path.length - 1, ...(shot.paths ?? []).map(path => path.length - 1));
  const flightMs = shot.weapon === 'grenade' ? (shot.fuseDurationMs ?? 5000) : Math.max(1, samples) * (shot.weapon==='guided'?1000/120:14);
  const flightEnd = burrowing ? .42 : shot.weapon === 'bunker' ? .73 : shot.weapon === 'emp' ? .55 : .78;
  const phases = [{ ms: flightMs, end: flightEnd }];
  if (burrowing) phases.push({ ms: 868, end: .73 });
  if (shot.weapon !== 'bunker' && shot.weapon !== 'emp') phases.push({ ms: shot.weapon === 'grenade' ? 0 : 29, end: .8 });
  phases.push({ ms: shot.weapon === 'bunker' ? 1406 : shot.weapon === 'emp' ? 1640 : 940, end: 1 });
  const durationMs = phases.reduce((sum, phase) => sum + phase.ms, 0);
  return { flightMs, durationMs, progressAt(elapsedMs: number) {
    let remaining = Math.max(0, elapsedMs), previous = 0;
    for (const phase of phases) {
      if (remaining < phase.ms) return previous + (phase.end - previous) * remaining / phase.ms;
      remaining -= phase.ms; previous = phase.end;
    }
    return 1;
  } };
}


function airstrikeBursts(shot:BoardShot): BoardShot[] {
 return [0,3].map(start=>{const paths=shot.paths!.slice(start,start+3);return {...shot,path:paths[1],paths,explosions:shot.explosions.slice(start,start+3)};});
}
/** Both renderers use the same local flight/blast clock for each airstrike burst. */
export function shotDisplayFrame(shot:BoardShot|null|undefined,progress:number):{shot:BoardShot|undefined;progress:number;burst:number}{
 if(!shot)return{shot:undefined,progress,burst:0};
 if(shot.moon)return{shot:{...shot,weapon:'shell'},progress:progress<.3?progress/.3*.78:progress<.8?.79:progress,burst:0};
 if(shot.weapon!=='airstrike'||(shot.paths?.length??0)<6)return{shot,progress,burst:0};
 const bursts=airstrikeBursts(shot),first=createShotPlayback(bursts[0]),second=createShotPlayback(bursts[1]);
 const elapsed=Math.max(0,Math.min(1,progress))*(first.durationMs+250+second.durationMs);
 const burst=elapsed<first.durationMs+250?0:1;
 return {shot:bursts[burst],progress:burst===0?first.progressAt(elapsed):second.progressAt(elapsed-first.durationMs-250),burst};
}


export function moonVisualFrame(shot:BoardShot|null|undefined,progress:number){
 if(!shot?.moon||progress<.3||progress>=1)return null;
 const fall=Math.max(0,Math.min(1,(progress-.45)/.35));
 return {x:shot.moon.x,y:-55+(shot.moon.y+55)*fall*fall,radius:32,falling:progress<.8};
}
