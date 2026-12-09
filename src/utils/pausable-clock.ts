/** A game-time clock that never advances while paused. */
export function createPausableClock(source:()=>number=Date.now){
 let pausedAt:number|undefined,totalPaused=0;
 return {
  get paused(){return pausedAt!==undefined;},
  now(){return (pausedAt??source())-totalPaused;},
  pause(){if(pausedAt===undefined)pausedAt=source();},
  resume(){if(pausedAt!==undefined){totalPaused+=source()-pausedAt;pausedAt=undefined;}},
 };
}
