export interface GuidedPoint {x:number;y:number}
export interface GuidedFlight extends GuidedPoint {defenseTankId?:number;defenseDetectionStep?:number;defenseWarningMs?:number;interceptorLaunched?:boolean;interceptor?:GuidedPoint;intercepted?:boolean;heading:number;steps:number;done:boolean;impact?:GuidedPoint;path:GuidedPoint[];targets:GuidedPoint[]}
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
