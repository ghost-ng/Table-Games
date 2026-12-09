export interface GuidedPoint {x:number;y:number}
export interface GuidedFlight extends GuidedPoint {defenseTankId?:number;defenseDetectionStep?:number;defenseWarningMs?:number;interceptorLaunched?:boolean;interceptorHeading?:number;interceptorAge?:number;interceptorExpired?:boolean;interceptor?:GuidedPoint;intercepted?:boolean;heading:number;steps:number;done:boolean;impact?:GuidedPoint;path:GuidedPoint[];targets:GuidedPoint[]}
export const GUIDED_STEP=1/120,GUIDED_SPEED=250,GUIDED_TURN_RATE=1.6,GUIDED_MAX_STEPS=1200;
export function createGuidedFlight(origin:GuidedPoint):GuidedFlight{return {...origin,heading:-Math.PI/2,steps:0,done:false,path:[{...origin}],targets:[]};}
export function stepGuidedFlight(flight:GuidedFlight,target:GuidedPoint,contact:(from:GuidedPoint,to:GuidedPoint)=>GuidedPoint|null):GuidedFlight{
 if(flight.done)return flight;
 if(!Number.isFinite(target.x)||!Number.isFinite(target.y))throw Error('Invalid guidance target.');
 const desired=Math.atan2(target.y-flight.y,target.x-flight.x),difference=Math.atan2(Math.sin(desired-flight.heading),Math.cos(desired-flight.heading));
 const heading=flight.steps<36?flight.heading:flight.heading+Math.max(-GUIDED_TURN_RATE*GUIDED_STEP,Math.min(GUIDED_TURN_RATE*GUIDED_STEP,difference));
 const candidate={x:flight.x+Math.cos(heading)*GUIDED_SPEED*GUIDED_STEP,y:flight.y+Math.sin(heading)*GUIDED_SPEED*GUIDED_STEP},impact=contact(flight,candidate),point=impact??candidate,steps=flight.steps+1;
 return {...flight,...point,heading,steps,done:!!impact||steps>=GUIDED_MAX_STEPS||point.x< -600||point.x>1600||point.y< -1400||point.y>560,impact:impact??undefined,path:[...flight.path,point],targets:[...flight.targets,{...target}]};
}

export const GUIDED_INTERCEPTOR_SPEED=330,GUIDED_INTERCEPTOR_TURN_RATE=1,GUIDED_INTERCEPTOR_LIFETIME=4,GUIDED_INTERCEPTOR_HIT_RADIUS=9;
/** Integrate the interceptor independently; only a swept relative-motion contact stops the missile. */
export function advanceGuidedInterceptor(previous:GuidedFlight,next:GuidedFlight,origin:GuidedPoint):GuidedFlight {
 if(previous.interceptorExpired)return next;
 const from=previous.interceptor??origin;
 const desired=Math.atan2(next.y-from.y,next.x-from.x);
 const beforeHeading=previous.interceptorHeading??desired;
 const difference=Math.atan2(Math.sin(desired-beforeHeading),Math.cos(desired-beforeHeading));
 const heading=beforeHeading+Math.max(-GUIDED_INTERCEPTOR_TURN_RATE*GUIDED_STEP,Math.min(GUIDED_INTERCEPTOR_TURN_RATE*GUIDED_STEP,difference));
 const point={x:from.x+Math.cos(heading)*GUIDED_INTERCEPTOR_SPEED*GUIDED_STEP,y:from.y+Math.sin(heading)*GUIDED_INTERCEPTOR_SPEED*GUIDED_STEP};
 const age=(previous.interceptorAge??0)+GUIDED_STEP;
 const relative={x:from.x-previous.x,y:from.y-previous.y};
 const delta={x:point.x-next.x-relative.x,y:point.y-next.y-relative.y};
 const length2=delta.x*delta.x+delta.y*delta.y;
 const t=length2?Math.max(0,Math.min(1,-(relative.x*delta.x+relative.y*delta.y)/length2)):0;
 const hit=Math.hypot(relative.x+t*delta.x,relative.y+t*delta.y)<=GUIDED_INTERCEPTOR_HIT_RADIUS;
 return {...next,interceptorLaunched:true,interceptorHeading:heading,interceptorAge:age,interceptor:age>=GUIDED_INTERCEPTOR_LIFETIME?undefined:point,interceptorExpired:age>=GUIDED_INTERCEPTOR_LIFETIME,...(!next.done&&hit?{done:true,intercepted:true}: {})};
}
