import React, { useEffect, useRef } from 'react';
import { windDescription, type WindsockProps } from './Windsock.types';
export default function Windsock({wind,maxWind,reducedMotion}:WindsockProps) {
 const ref=useRef<HTMLCanvasElement>(null);
 const width=64, height=44;
 useEffect(()=>{
  const canvas=ref.current;if(!canvas)return;const ctx=canvas.getContext('2d');if(!ctx)return;
  const ratio=Math.min(2,window.devicePixelRatio||1);canvas.width=width*ratio;canvas.height=height*ratio;
  let frame=0,last=-Infinity;const strength=Math.min(1,Math.abs(wind)/30),calm=Math.abs(wind)<.5,dir=wind<0?-1:1;
  const draw=(time:number)=>{
   ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);

   const mast=width/2,top=7,foot=29;
   ctx.strokeStyle='#9cadbd';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(mast,top-2);ctx.lineTo(mast,foot);ctx.stroke();
   ctx.strokeStyle='#dce8ee';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(mast-1,top-2);ctx.lineTo(mast-1,foot);ctx.stroke();
   ctx.fillStyle='#667d90';ctx.beginPath();ctx.ellipse(mast,foot,5,1.5,0,0,Math.PI*2);ctx.fill();
   const length=calm?0:12+strength*14;
   const flutter=reducedMotion||calm?0:Math.sin(time*.008)*(1+strength*1.5);
   const center=(t:number)=>({x:mast+dir*length*t,y:top+(calm?20:12*(1-strength))*t+flutter*t*t});
   for(let i=0;i<5;i++){
    const a=i/5,b=(i+1)/5,p=center(a),q=center(b);const ra=4*(1-a*.67),rb=4*(1-b*.67);
    ctx.beginPath();if(calm){ctx.moveTo(p.x-ra,p.y);ctx.lineTo(q.x-rb,q.y);ctx.lineTo(q.x+rb,q.y);ctx.lineTo(p.x+ra,p.y);}else{ctx.moveTo(p.x,p.y-ra);ctx.lineTo(q.x,q.y-rb);ctx.lineTo(q.x,q.y+rb);ctx.lineTo(p.x,p.y+ra);}ctx.closePath();ctx.fillStyle=i%2?'#fff0ce':'#f46e47';ctx.fill();ctx.strokeStyle='#14223855';ctx.lineWidth=.5;ctx.stroke();
   }
   ctx.strokeStyle='#f6d6a4';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(mast,top,calm?4:1.5,calm?1.5:4,0,0,Math.PI*2);ctx.stroke();
   ctx.font='700 11px system-ui,sans-serif';ctx.textAlign='center';const label=calm?'CALM':`${dir>0?'→':'←'} ${Math.round(Math.abs(wind))}`;ctx.strokeStyle='#071426';ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.strokeText(label,width/2,height-2);ctx.fillStyle='#f1f5f9';ctx.fillText(label,width/2,height-2);
  };
  const tick=(time:number)=>{if(time-last>=50){draw(time);last=time;}frame=requestAnimationFrame(tick);};
  if(reducedMotion||calm)draw(0);else frame=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(frame);
 },[wind,maxWind,reducedMotion,width,height]);
 return <canvas ref={ref} role="img" aria-label={windDescription(wind,maxWind)} style={{width,height,display:'block',pointerEvents:'none'}} />;
}
