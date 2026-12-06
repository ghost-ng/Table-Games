import type {MahjongObservation,MahjongAction,Tile,Meld} from '../engines/mahjong-types';
import {americanDistance,normalizeAmericanFace} from '../engines/mahjong-rules';
import type {RuleMeld} from '../engines/mahjong-rule-types';
const faces=[...['b','c','d'].flatMap(s=>Array.from({length:9},(_,i)=>s+(i+1))),'we','ws','ww','wn','dr','dg','dw'];
const asRules=(melds:Meld[]):RuleMeld[]=>melds.map(m=>({kind:m.kind,tiles:m.tiles.map(t=>t.face),concealed:m.concealed}));
const suited=(face:string)=>/^[bcd][1-9]$/.test(face);
/** Standard shanten decomposition, optionally restricted to all-pungs or one-suit goals. */
function distanceHK(hand:Tile[],melds:Meld[]):number {
 const values=hand.map(t=>t.face),cache=new Map<string,number>();
 const shape=(tiles:string[],pungsOnly:boolean):number=>{
  const counts=faces.map(f=>tiles.filter(t=>t===f).length);let best=8;
  const visit=(complete:number,incomplete:number,pair:number):void=>{
   const first=counts.findIndex(n=>n>0);
   if(first<0){best=Math.min(best,8-2*complete-Math.min(incomplete,4-complete)-pair);return;}
   const key=`${counts.join('')}:${complete}:${incomplete}:${pair}`;
   // Memo is per goal, so the same remaining multiset never needs expanding twice.
   if(cache.has(key))return;cache.set(key,1);
   const take=(indices:number[],nextComplete:number,nextIncomplete:number,nextPair:number)=>{
    for(const i of indices)counts[i]--;visit(nextComplete,nextIncomplete,nextPair);for(const i of indices)counts[i]++;
   };
   take([first],complete,incomplete,pair);
   if(counts[first]>=3&&complete<4)take([first,first,first],complete+1,incomplete,pair);
   if(counts[first]>=2){if(!pair)take([first,first],complete,incomplete,1);if(incomplete<4)take([first,first],complete,incomplete+1,pair);}
   if(!pungsOnly&&first<27){
    if(first%9<=6&&counts[first+1]&&counts[first+2]&&complete<4)take([first,first+1,first+2],complete+1,incomplete,pair);
    if(incomplete<4){if(first%9<=7&&counts[first+1])take([first,first+1],complete,incomplete+1,pair);if(first%9<=6&&counts[first+2])take([first,first+2],complete,incomplete+1,pair);}
   }
  };
  cache.clear();visit(melds.length,0,0);return best;
 };
 // Both goals guarantee at least three faan, unlike an arbitrary fast open hand.
 let best=melds.some(m=>m.kind==='chow')?99:shape(values,true);
 for(const suit of ['b','c','d']){
  if(melds.some(m=>m.tiles.some(t=>suited(t.face)&&t.face[0]!==suit)))continue;
  best=Math.min(best,shape(values.filter(t=>!suited(t)||t[0]===suit),false));
 }
 // Once melds span suits with a chow, improve shape rather than becoming stuck.
 if(best===99)best=shape(values,false)+2;
 return best;
}
function quality(o:MahjongObservation,hand:Tile[],melds:Meld[]):number {
 const counts=new Map<string,number>();for(const t of hand){const face=o.variant==='american'?normalizeAmericanFace(t.face):t.face;counts.set(face,(counts.get(face)??0)+1);}
 const distance=o.variant==='american'?americanDistance(hand.map(t=>t.face),asRules(melds)):distanceHK(hand,melds);
 let potential=0;
 for(const [face,count]of counts){
  potential+=Math.min(count,3)**2;
  if(face==='j')potential+=count*24;
  if(o.variant==='hong-kong'){
   if(suited(face))for(const step of [1,2]){const next=Number(face[1])+step;if(next<=9)potential+=(counts.get(face[0]+next)??0)*count/(step*2);}
   else potential+=count*(face.startsWith('d')?2:1);
  }
 }
 // Known exhausted natural tiles offer less future value; no wall or opponent rack is accessed.
 const visible=new Map<string,number>();
 for(const t of [...hand,...o.discards.map(d=>d.tile),...o.players.flatMap(p=>p.melds.flatMap(m=>m.tiles))])visible.set(t.face,(visible.get(t.face)??0)+1);
 for(const t of hand)if((visible.get(t.face)??0)>=4&&(counts.get(t.face)??0)===1)potential-=2;
 return -distance*1000+potential;
}
function bestAfterDiscard(o:MahjongObservation,hand:Tile[],melds:Meld[]):number {
 return hand.length?Math.max(...hand.map(tile=>quality(o,hand.filter(t=>t.id!==tile.id),melds))):quality(o,hand,melds);
}
/** Heuristic bots operate strictly on their observation and supplied legal actions. */
export function chooseMahjongAction(o:MahjongObservation,legal:MahjongAction[],rng:()=>number=()=>0):MahjongAction {
 if(!legal.length)throw new Error('No legal Mahjong action is available.');
 const win=legal.find(a=>a.type==='win');if(win)return win;
 const player=o.players[o.viewer],hand=player.hand,melds=player.melds;
 const cardDistance=o.variant==='american'?americanDistance(hand.map(t=>t.face),asRules(melds)):14;
 const vote=legal.find(a=>a.type==='charleston-vote'&&a.accept===(cardDistance>2));
 if(vote)return vote;
 const courtesy=legal.filter((a):a is Extract<MahjongAction,{type:'courtesy-vote'}>=>a.type==='courtesy-vote');
 if(courtesy.length){const count=cardDistance<=1?0:Math.min(3,cardDistance-1);return courtesy.find(a=>a.count===count)??courtesy[0];}
 const passing=legal.find(a=>a.type==='charleston');
 if(passing){
  let remaining=[...hand];const selected:string[]=[];
  const count=o.charlestonStage===6?o.courtesyCounts[o.viewer]:3;
  for(let n=0;n<count;n++){
   let worst:Tile|undefined,best=-Infinity;
   for(const tile of remaining){if(tile.face==='j')continue;const score=quality(o,remaining.filter(t=>t.id!==tile.id),melds);if(score>best){best=score;worst=tile;}}
   if(!worst)throw new Error('Charleston requires three non-joker tiles.');
   selected.push(worst.id);remaining=remaining.filter(t=>t.id!==worst!.id);
  }
  return {type:'charleston',tileIds:selected};
 }
 if(legal.length===1)return legal[0];
 const baseline=o.phase==='claims'?quality(o,hand,melds):bestAfterDiscard(o,hand,melds);
 let best=-Infinity,choices:MahjongAction[]=[];
 for(const action of legal){
  let score=-Infinity;
  if(action.type==='draw')score=0;
  if(action.type==='pass')score=baseline;
  if(action.type==='discard')score=quality(o,hand.filter(t=>t.id!==action.tileId),melds);
  if(action.type==='exchange-joker'){
   const nextHand=hand.map(t=>t.id===action.tileId?{...t,face:'j'}:t);
   const nextMelds=melds.map((m,i)=>{
    if(action.targetSeat!==o.viewer||i!==action.meldIndex)return m;
    const tile=hand.find(t=>t.id===action.tileId)!;let replaced=false;
    return {...m,tiles:m.tiles.map(t=>{if(t.face==='j'&&!replaced){replaced=true;return {...t,face:tile.face};}return t;})};
   });
   score=bestAfterDiscard(o,nextHand,nextMelds)+1;
  }
  if(action.type==='chow'||action.type==='pung'||action.type==='kong'||action.type==='quint'){
   const selected=hand.filter(t=>action.tileIds.includes(t.id));
   let nextHand=hand.filter(t=>!action.tileIds.includes(t.id));let nextMelds=[...melds];
   if(o.phase==='claims'&&o.lastDiscard){nextMelds.push({kind:action.type,tiles:[...selected,o.lastDiscard.tile],from:o.lastDiscard.seat,concealed:false});}
   else if(action.type==='kong'&&selected.length===1){nextMelds=melds.map(m=>m.kind==='pung'&&m.tiles[0].face===selected[0].face?{...m,kind:'kong' as const,tiles:[...m.tiles,...selected]}:m);}
   else nextMelds.push({kind:action.type,tiles:selected,from:null,concealed:true});
   // HK kongs draw a replacement next, so the remaining rack is already a draw-ready hand.
   score=action.type==='kong'&&o.variant==='hong-kong'?quality(o,nextHand,nextMelds)+1:bestAfterDiscard(o,nextHand,nextMelds)-0.1;
   if(o.variant==='american'&&americanDistance(nextHand.map(t=>t.face),asRules(nextMelds))>=14)score=-Infinity;
  }
  if(score>best){best=score;choices=[action];}else if(score===best)choices.push(action);
 }
 return choices[Math.min(choices.length-1,Math.max(0,Math.floor(rng()*choices.length)))]??legal[0];
}
