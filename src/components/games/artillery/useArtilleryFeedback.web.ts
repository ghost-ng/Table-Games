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
   if(master.current)master.current.gain.value=settings.current.soundEnabled&&!settings.current.paused?Math.max(0,Math.min(1,settings.current.volume))*.3:0;
   // Safari can report "interrupted" after backgrounding or an audio interruption.
   if(audio&&audio.state!=='running'&&audio.state!=='closed'&&(retry||!resuming.current)){
    const pending:Promise<void>=audio.resume().catch(()=>{}).finally(()=>{if(resuming.current===pending)resuming.current=null;});
    resuming.current=pending;
   }
   return audio;
  }catch{return null;}
 },[audioConstructor]);
 const unlock=useCallback(()=>{ensureAudio(true);},[ensureAudio]);
 useEffect(()=>{if(!options.soundEnabled||options.paused)generation.current++;if(master.current&&context.current)master.current.gain.setTargetAtTime(options.soundEnabled&&!options.paused?Math.max(0,Math.min(1,options.volume))*.3:0,context.current.currentTime,.015);},[options.soundEnabled,options.volume,options.paused]);
 useEffect(()=>()=>{const audio=context.current;generation.current++;context.current=null;master.current=null;resuming.current=null;if(audio&&audio.state!=='closed')void audio.close().catch(()=>{});if(typeof navigator!=='undefined'&&typeof navigator.vibrate==='function')navigator.vibrate(0);},[]);
 const synthesize=useCallback((audio:AudioContext,out:GainNode,event:FeedbackEvent,weapon?:ArtilleryWeapon)=>{
  const now=audio.currentTime;
  const tone=(start:number,end:number,duration:number,delay=0,type:OscillatorType='triangle',level=.6)=>{const osc=audio.createOscillator(),gain=audio.createGain();osc.type=type;osc.frequency.setValueAtTime(start,now+delay);osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),now+delay+duration);gain.gain.setValueAtTime(.001,now+delay);gain.gain.exponentialRampToValueAtTime(level,now+delay+.008);gain.gain.exponentialRampToValueAtTime(.001,now+delay+duration);osc.connect(gain);gain.connect(out);osc.start(now+delay);osc.stop(now+delay+duration+.01);osc.onended=()=>{osc.disconnect();gain.disconnect();};};
  const noise=(duration:number,cutoff:number,level:number,delay=0,filterType:BiquadFilterType='lowpass')=>{
   const buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*duration),audio.sampleRate),data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();source.buffer=buffer;filter.type=filterType;filter.frequency.value=cutoff;
   gain.gain.setValueAtTime(.001,now+delay);gain.gain.exponentialRampToValueAtTime(level,now+delay+.008);gain.gain.exponentialRampToValueAtTime(.001,now+delay+duration);
   source.connect(filter);filter.connect(gain);gain.connect(out);source.start(now+delay);source.stop(now+delay+duration+.02);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
  };
  try{
   if(event==='countdown'){tone(750,720,.09,0,'sine',.25);noise(.025,2400,.07);}
   else if(event==='launch'||event==='interceptor'){noise(.65,1900,.42);tone(100,42,.5,0,'sawtooth',.08);noise(.12,3500,.18);}
   else if(event==='fire'){
    if(['hellfire','guided','airstrike'].includes(weapon??'')){noise(.65,2200,.35);tone(130,55,.4,0,'triangle',.12);}
    else if(weapon==='emp'){noise(.24,2800,.25,0,'bandpass');tone(140,950,.22,0,'sawtooth',.1);}
    else if(weapon==='grenade'){noise(.09,850,.35);tone(130,48,.13,0,'sine',.35);}
    else {noise(.16,1500,.75);tone(weapon==='heavy'?65:90,28,.32,0,'sine',.65);noise(.45,280,.28,.04);}
   }else if(event==='impact'||event==='intercept'||event==='crash'){
    if(weapon==='emp'){noise(.7,2300,.45,0,'bandpass');[0,.08,.17,.31].forEach(t=>noise(.07,4800,.2,t));tone(900,65,.65,0,'sawtooth',.08);}
    else {const quake=weapon==='quake',heavy=weapon==='heavy'||weapon==='bunker'||quake||event==='crash';noise(heavy?1.25:.75,heavy?500:1100,.65);tone(heavy?62:85,24,heavy?1:.5,0,'sine',.65);noise(.12,3200,.4);[.12,.25,.39].forEach(t=>noise(.16,1800,.12,t));if(quake)[.16,.34,.53,.77].forEach(t=>{tone(45,25,.3,t,'sine',.35);noise(.2,350,.22,t);});}
   }else if(event==='bounce'){noise(.07,2800,.24);tone(950,180,.14,0,'triangle',.17);}
   else if(event==='burrow'){noise(.75,600,.4);[0,.12,.24,.36,.48].forEach(t=>{noise(.1,2100,.16,t);tone(75,45,.13,t,'sawtooth',.07);});}
   else if(event==='debris'||event==='woodbreak'){
    const wood=event==='woodbreak';noise(.65,wood?1600:800,.3);[0,.07,.16,.29,.44,.59].forEach((t,i)=>{noise(.055+i*.012,wood?2600:1300,.25/(1+i*.2),t);tone(wood?180:90,wood?80:35,.09,t,'triangle',.08);});
   }else if(event==='shield'){tone(170,750,.5,0,'sine',.17);noise(.4,1200,.16,0,'bandpass');tone(340,1500,.4,.05,'sine',.07);}
   else if(event==='shielddown'){[0,.1,.22].forEach(t=>noise(.065,2200,.2,t,'bandpass'));tone(650,28,.65,0,'sawtooth',.1);}
   else if(event==='electrical'){noise(.15,3000,.07,0,'bandpass');noise(.05,4500,.07,.18);tone(120,95,.3,0,'sawtooth',.025);}
   else if(event==='move'){noise(.35,420,.2);tone(70,55,.3,0,'sawtooth',.12);[0,.07,.14,.21].forEach(t=>noise(.035,1300,.1,t));}
   else if(event==='drone'){noise(.7,550,.09);tone(92,96,.7,0,'sawtooth',.045);tone(188,183,.65,0,'triangle',.04);}
   else if(event==='missile'){noise(.5,1800,.12);tone(160,125,.45,0,'triangle',.025);}
   else if(event==='split'){noise(.16,2500,.3);tone(160,65,.13,0,'sine',.2);}
   else if(event==='fuse'){noise(.16,3600,.06,0,'highpass');tone(1200,900,.025,0,'triangle',.035);}
   else if(event==='moon'){noise(1.2,450,.45);tone(100,24,1.1,0,'sine',.4);}
   else if(event==='flight')noise(.45,1800,.035,0,'bandpass');
   else if(event==='aim'){noise(.08,900,.035);tone(180,160,.08,0,'triangle',.035);}
   else if(event==='wind')noise(.75,450,.035);
   else if(event==='turn')tone(660,880,.06,0,'sine',.12);
   else if(event==='win')[440,554,659,880].forEach((note,i)=>tone(note,note,.22,i*.09,'triangle',.22));
  }catch{/* Audio loss must never interrupt a match. */}
 },[]);
 const playSound=useCallback((event:FeedbackEvent,weapon?:ArtilleryWeapon)=>{
  if(!settings.current.soundEnabled||settings.current.paused)return;
  const audio=ensureAudio(),out=master.current,version=generation.current,requestedAt=Date.now();
  if(!audio||!out)return;
  const playWhenReady=()=>{
   // Never replay a stale shot after a long interruption, mute, or unmount.
   if(context.current!==audio||generation.current!==version||!settings.current.soundEnabled||settings.current.paused||audio.state!=='running'||Date.now()-requestedAt>1000)return;
   synthesize(audio,out,event,weapon);
  };
  if(audio.state==='running')playWhenReady();
  else if(resuming.current)void resuming.current.then(playWhenReady);
 },[ensureAudio,synthesize]);
 const play=useCallback((event:FeedbackEvent,weapon?:ArtilleryWeapon)=>{
  if(['fire','impact','move','shield','shielddown','intercept','win','countdown','launch'].includes(event)&&!settings.current.paused&&settings.current.hapticsEnabled&&typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'){try{navigator.vibrate(event==='impact'?[12,20,22]:event==='win'?[15,40,15]:event==='move'?5:10);}catch{/* Optional device feedback. */}}
  playSound(event,weapon);
 },[playSound]);
 const wasEnabled=useRef(options.soundEnabled);
 useEffect(()=>{
  if(options.soundEnabled&&!wasEnabled.current)playSound('shield');
  wasEnabled.current=options.soundEnabled;
 },[options.soundEnabled,playSound]);
 return {unlock,play,hapticsAvailable,soundAvailable};
}
