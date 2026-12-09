import type {FeedbackEvent} from './useArtilleryFeedback.types';
import {useCallback,useEffect,useRef,useState} from 'react';
import {advanceArtilleryGuidedFlight,launchArtilleryGuidedFlight,reactToArtilleryGuidedFlight,hasArtilleryWeapon,type ArtilleryAim,type ArtilleryState} from '../../../engines/artillery';
import {GUIDED_STEP,type GuidedFlight,type GuidedPoint} from '../../../engines/artillery-guided';
export type GuidedVisual={interceptorHeading?:number;interceptorWarning?:boolean;interceptor?:GuidedPoint;interceptProgress?:number;x:number;y:number;heading:number;phase:'ready'|'countdown'|'flight';countdown?:number;trail?:GuidedPoint[]};
type Options={state:ArtilleryState|null;selected:boolean;paused:boolean;getState:()=>ArtilleryState|null;onStart:()=>void;onCancel:()=>void;onState:(state:ArtilleryState)=>void;onFinish:(aim:ArtilleryAim)=>void;onCue:(cue:FeedbackEvent)=>void};
export function useGuidedMissile(options:Options){
 const refs=useRef(options);refs.current=options;
 const [visual,setVisual]=useState<GuidedVisual>();
 const target=useRef<GuidedPoint|undefined>(undefined);const running=useRef(false),inFlight=useRef(false),frame=useRef<number|undefined>(undefined);
 const cancel=useCallback(()=>{if(frame.current!==undefined)cancelAnimationFrame(frame.current);frame.current=undefined;inFlight.current=false;if(running.current){running.current=false;refs.current.onCancel();}setVisual(undefined);},[]);
 const key=options.state?`${options.state.round}:${options.state.turn}:${options.state.current}`:'';
 useEffect(()=>{cancel();target.current=undefined;},[key,options.selected,cancel]);
 useEffect(()=>()=>{if(frame.current!==undefined)cancelAnimationFrame(frame.current);},[]);
 const steer=useCallback((point:GuidedPoint)=>{if(inFlight.current&&Number.isFinite(point.x)&&Number.isFinite(point.y))target.current={x:Math.max(0,Math.min(1000,point.x)),y:Math.max(0,Math.min(560,point.y))};},[]);
 const begin=useCallback((planned?:ArtilleryAim)=>{
  const state=refs.current.getState();if(!state||running.current||!hasArtilleryWeapon(state,'guided'))return;
  const actor=state.tanks[state.current];
  // Human steering begins only in flight; AI supplies its own planned guidance.
  target.current=planned?.target;inFlight.current=false;
  running.current=true;refs.current.onStart();let flight:GuidedFlight|undefined,elapsed=0,last:number|undefined,accumulator=0,lastCount=3,interceptElapsed=0,lastMotor=-1;
  const origin={x:actor.x,y:actor.y-43};setVisual({...origin,heading:-Math.PI/2,phase:'countdown',countdown:3});refs.current.onCue('countdown');
  const tick=(now:number)=>{
   if(!running.current)return;
   const current=refs.current.getState();if(!current||current.round!==state.round||current.turn!==state.turn||current.current!==state.current||current.phase!=='aim'||!hasArtilleryWeapon(current,'guided')){cancel();return;}
   const dt=last===undefined?0:Math.min(.05,(now-last)/1000);last=now;
   if(!refs.current.paused){
    if(!flight){elapsed+=dt;const count=Math.max(0,Math.ceil(3-elapsed));if(count!==lastCount){lastCount=count;if(count>0)refs.current.onCue('countdown');}
     if(count>0)setVisual({...origin,heading:-Math.PI/2,phase:'countdown',countdown:count});
     else{flight=launchArtilleryGuidedFlight(current);inFlight.current=true;refs.current.onCue('launch');setVisual({...flight,phase:'flight'});}
    }else{
     accumulator+=dt;let battlefield=current;
     const wasLaunched=flight.interceptorLaunched,wasIntercepted=flight.intercepted;
     while(accumulator>=GUIDED_STEP&&!flight.done){battlefield=reactToArtilleryGuidedFlight(battlefield,flight);flight=advanceArtilleryGuidedFlight(battlefield,flight,target.current??{x:flight.x,y:-1400});accumulator-=GUIDED_STEP;}
     if(battlefield!==current){refs.current.onCue('move');refs.current.onState(battlefield);}
     if(!wasLaunched&&flight.interceptorLaunched)refs.current.onCue('interceptor');
     if(!wasIntercepted&&flight.intercepted)refs.current.onCue('intercept');
     if(!flight.done&&flight.steps*GUIDED_STEP-lastMotor>.45){lastMotor=flight.steps*GUIDED_STEP;refs.current.onCue('missile');}
     if(flight.intercepted){interceptElapsed+=dt;inFlight.current=false;}
     setVisual({x:flight.x,y:flight.y,heading:flight.heading,phase:'flight',interceptorWarning:flight.defenseTankId!==undefined&&!flight.interceptorLaunched,interceptor:flight.interceptor,interceptorHeading:flight.interceptorHeading,interceptProgress:flight.intercepted?Math.min(1,interceptElapsed/.65):undefined,trail:flight.path.slice(-50).filter((_,i)=>i%4===0)});
     if(flight.done&&(!flight.intercepted||interceptElapsed>=.65)){running.current=false;inFlight.current=false;frame.current=undefined;setVisual(undefined);refs.current.onFinish({weapon:'guided',angle:90,power:50,target:target.current??{x:origin.x,y:0},guidedTargets:flight.targets});return;}
    }
   }
   frame.current=requestAnimationFrame(tick);
  };frame.current=requestAnimationFrame(tick);
 },[cancel]);
 return {visual,begin,cancel,steer};
}
