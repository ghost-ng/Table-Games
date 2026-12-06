import {useCallback,useEffect,useRef} from 'react';
import type {ArtilleryWeapon} from '../../../engines/artillery';
import type {FeedbackController,FeedbackEvent,FeedbackOptions} from './useArtilleryFeedback.types';
export function useArtilleryFeedback(options:FeedbackOptions):FeedbackController {
 const settings=useRef(options);settings.current=options;
 const context=useRef<AudioContext|null>(null),master=useRef<GainNode|null>(null);
 const audioConstructor=typeof window==='undefined'?undefined:window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
 const soundAvailable=!!audioConstructor,hapticsAvailable=typeof navigator!=='undefined'&&typeof navigator.vibrate==='function';
 const unlock=useCallback(()=>{try{if(!context.current&&audioConstructor){context.current=new audioConstructor();master.current=context.current.createGain();master.current.connect(context.current.destination);}if(master.current)master.current.gain.value=settings.current.soundEnabled?Math.max(0,Math.min(1,settings.current.volume))*.3:0;if(context.current?.state==='suspended')void context.current.resume().catch(()=>{});}catch{/* Device policy may deny audio. */}},[audioConstructor]);
 useEffect(()=>{if(master.current&&context.current)master.current.gain.setTargetAtTime(options.soundEnabled?Math.max(0,Math.min(1,options.volume))*.3:0,context.current.currentTime,.015);},[options.soundEnabled,options.volume]);
 useEffect(()=>()=>{const audio=context.current;context.current=null;master.current=null;if(audio&&audio.state!=='closed')void audio.close().catch(()=>{});if(typeof navigator!=='undefined'&&typeof navigator.vibrate==='function')navigator.vibrate(0);},[]);
 const play=useCallback((event:FeedbackEvent,weapon?:ArtilleryWeapon)=>{
  const prefs=settings.current;
  if(prefs.hapticsEnabled&&typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'){try{navigator.vibrate(event==='impact'?[12,20,22]:event==='win'?[15,40,15]:event==='move'?5:10);}catch{/* Optional device feedback. */}}
  const audio=context.current,out=master.current;if(!prefs.soundEnabled||!audio||!out||audio.state!=='running')return;
  const now=audio.currentTime;
  const tone=(start:number,end:number,duration:number,delay=0,type:OscillatorType='triangle',level=.6)=>{const osc=audio.createOscillator(),gain=audio.createGain();osc.type=type;osc.frequency.setValueAtTime(start,now+delay);osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),now+delay+duration);gain.gain.setValueAtTime(.001,now+delay);gain.gain.exponentialRampToValueAtTime(level,now+delay+.008);gain.gain.exponentialRampToValueAtTime(.001,now+delay+duration);osc.connect(gain);gain.connect(out);osc.start(now+delay);osc.stop(now+delay+duration+.01);osc.onended=()=>{osc.disconnect();gain.disconnect();};};
  try{
   if(event==='fire'){if(weapon==='emp')tone(280,1600,.18,0,'sine');else if(weapon==='ricochet')tone(600,240,.11,0,'square',.25);else tone(weapon==='heavy'?95:180,35,.14,0,'triangle');}
   else if(event==='impact'){
    if(weapon==='emp'){tone(1300,350,.22,0,'sine',.5);tone(900,250,.24,.035,'sine',.3);}
    else {const noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.22),audio.sampleRate),data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();source.buffer=noise;filter.type='lowpass';filter.frequency.value=weapon==='heavy'?450:1100;gain.gain.setValueAtTime(.55,now);gain.gain.exponentialRampToValueAtTime(.001,now+.22);source.connect(filter);filter.connect(gain);gain.connect(out);source.start();source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};tone(80,30,.2,0,'sine',.4);}
   }else if(event==='shield'){tone(700,1200,.14,0,'sine',.4);tone(1050,1400,.12,.07,'sine',.3);}
   else if(event==='move')tone(65,50,.08,0,'triangle',.3);
   else if(event==='turn')tone(660,880,.06,0,'sine',.2);
   else if(event==='win')[440,554,659,880].forEach((note,i)=>tone(note,note,.18,i*.09,'triangle',.35));
  }catch{/* Audio loss must never interrupt a match. */}
 },[]);
 return {unlock,play,hapticsAvailable,soundAvailable};
}
