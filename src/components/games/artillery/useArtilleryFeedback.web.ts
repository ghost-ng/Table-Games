import {useCallback,useEffect,useRef} from 'react';
import type {ArtilleryWeapon} from '../../../engines/artillery';
import type {FeedbackController,FeedbackEvent,FeedbackOptions} from './useArtilleryFeedback.types';
export function useArtilleryFeedback(options:FeedbackOptions):FeedbackController {
 const settings=useRef(options);settings.current=options;
 const context=useRef<AudioContext|null>(null),master=useRef<GainNode|null>(null);
 const audioConstructor=typeof window==='undefined'?undefined:window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
 const soundAvailable=!!audioConstructor,hapticsAvailable=typeof navigator!=='undefined'&&typeof navigator.vibrate==='function';
 const resuming=useRef<Promise<void>|null>(null),generation=useRef(0);
 const ensureAudio=useCallback((retry=false)=>{
  try{
   if((!context.current||context.current.state==='closed')&&audioConstructor){context.current=new audioConstructor();master.current=context.current.createGain();master.current.connect(context.current.destination);resuming.current=null;}
   const audio=context.current;
   if(master.current)master.current.gain.value=settings.current.soundEnabled?Math.max(0,Math.min(1,settings.current.volume))*.3:0;
   // Safari can report "interrupted" after backgrounding or an audio interruption.
   if(audio&&audio.state!=='running'&&audio.state!=='closed'&&(retry||!resuming.current)){
    const pending:Promise<void>=audio.resume().catch(()=>{}).finally(()=>{if(resuming.current===pending)resuming.current=null;});
    resuming.current=pending;
   }
   return audio;
  }catch{return null;}
 },[audioConstructor]);
 const unlock=useCallback(()=>{ensureAudio(true);},[ensureAudio]);
 useEffect(()=>{if(!options.soundEnabled)generation.current++;if(master.current&&context.current)master.current.gain.setTargetAtTime(options.soundEnabled?Math.max(0,Math.min(1,options.volume))*.3:0,context.current.currentTime,.015);},[options.soundEnabled,options.volume]);
 useEffect(()=>()=>{const audio=context.current;generation.current++;context.current=null;master.current=null;resuming.current=null;if(audio&&audio.state!=='closed')void audio.close().catch(()=>{});if(typeof navigator!=='undefined'&&typeof navigator.vibrate==='function')navigator.vibrate(0);},[]);
 const synthesize=useCallback((audio:AudioContext,out:GainNode,event:FeedbackEvent,weapon?:ArtilleryWeapon)=>{
  const now=audio.currentTime;
  const tone=(start:number,end:number,duration:number,delay=0,type:OscillatorType='triangle',level=.6)=>{const osc=audio.createOscillator(),gain=audio.createGain();osc.type=type;osc.frequency.setValueAtTime(start,now+delay);osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),now+delay+duration);gain.gain.setValueAtTime(.001,now+delay);gain.gain.exponentialRampToValueAtTime(level,now+delay+.008);gain.gain.exponentialRampToValueAtTime(.001,now+delay+duration);osc.connect(gain);gain.connect(out);osc.start(now+delay);osc.stop(now+delay+duration+.01);osc.onended=()=>{osc.disconnect();gain.disconnect();};};
  try{
   if(event==='countdown')tone(660,660,.13,0,'sine',.5);
   else if(event==='launch'){tone(880,1320,.28,0,'triangle',.5);}
   else if(event==='fire'){if(weapon==='emp')tone(280,1600,.18,0,'sine');else if(weapon==='ricochet')tone(600,240,.11,0,'square',.25);else tone(weapon==='heavy'?95:180,35,.14,0,'triangle');}
   else if(event==='impact'){
    if(weapon==='emp'){tone(1300,350,.22,0,'sine',.5);tone(900,250,.24,.035,'sine',.3);}
    else {const noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.22),audio.sampleRate),data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();source.buffer=noise;filter.type='lowpass';filter.frequency.value=weapon==='heavy'?450:1100;gain.gain.setValueAtTime(.55,now);gain.gain.exponentialRampToValueAtTime(.001,now+.22);source.connect(filter);filter.connect(gain);gain.connect(out);source.start();source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};tone(80,30,.2,0,'sine',.4);}
   }else if(event==='shield'){tone(700,1200,.14,0,'sine',.4);tone(1050,1400,.12,.07,'sine',.3);}
   else if(event==='move')tone(65,50,.08,0,'triangle',.3);
   else if(event==='turn')tone(660,880,.06,0,'sine',.2);
   else if(event==='win')[440,554,659,880].forEach((note,i)=>tone(note,note,.18,i*.09,'triangle',.35));
  }catch{/* Audio loss must never interrupt a match. */}
 },[]);
 const playSound=useCallback((event:FeedbackEvent,weapon?:ArtilleryWeapon)=>{
  if(!settings.current.soundEnabled)return;
  const audio=ensureAudio(),out=master.current,version=generation.current,requestedAt=Date.now();
  if(!audio||!out)return;
  const playWhenReady=()=>{
   // Never replay a stale shot after a long interruption, mute, or unmount.
   if(context.current!==audio||generation.current!==version||!settings.current.soundEnabled||audio.state!=='running'||Date.now()-requestedAt>1000)return;
   synthesize(audio,out,event,weapon);
  };
  if(audio.state==='running')playWhenReady();
  else if(resuming.current)void resuming.current.then(playWhenReady);
 },[ensureAudio,synthesize]);
 const play=useCallback((event:FeedbackEvent,weapon?:ArtilleryWeapon)=>{
  if(settings.current.hapticsEnabled&&typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'){try{navigator.vibrate(event==='impact'?[12,20,22]:event==='win'?[15,40,15]:event==='move'?5:10);}catch{/* Optional device feedback. */}}
  playSound(event,weapon);
 },[playSound]);
 const wasEnabled=useRef(options.soundEnabled);
 useEffect(()=>{
  if(options.soundEnabled&&!wasEnabled.current)playSound('shield');
  wasEnabled.current=options.soundEnabled;
 },[options.soundEnabled,playSound]);
 return {unlock,play,hapticsAvailable,soundAvailable};
}
