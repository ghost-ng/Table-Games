import { AMERICAN_CARD,getAmericanCardTargets,type AmericanTarget } from '../data/mahjong-american-card';
import {invalidWin,tileCounts,type WinInput,type WinResult,type RuleMeld} from './mahjong-rule-types';
export const normalizeAmericanFace=(face:string):string=>/^f[1-8]$/.test(face)?'f':face;
const lines=new Map(AMERICAN_CARD.map(line=>[line.id,line]));
function exposedGroups(target:AmericanTarget,melds:RuleMeld[]):number[]|null {
 const remaining=target.groups.map((_,i)=>i);
 for(const meld of melds){
  if(meld.concealed||!['pung','kong','quint','sextet'].includes(meld.kind))return null;
  const expectedSize=meld.kind==='pung'?3:meld.kind==='kong'?4:meld.kind==='quint'?5:6;
  if(meld.tiles.length!==expectedSize)return null;
  const natural=meld.tiles.filter(t=>t!=='j').map(normalizeAmericanFace);
  if(!natural.length||natural.some(t=>t!==natural[0]))return null;
  const at=remaining.findIndex(i=>target.groups[i].length===meld.tiles.length&&target.groups[i].length>=3&&target.groups[i][0]===natural[0]);
  if(at<0)return null;remaining.splice(at,1);
 }
 return remaining;
}
/** Number of missing tiles for the best compatible house-card pattern. No hidden information. */
export function americanDistance(hand:string[],melds:RuleMeld[]):number {
 let best=14;
 const counts=tileCounts(hand.map(normalizeAmericanFace)),jokers=counts.get('j')??0;
 for(const target of getAmericanCardTargets()){
  const line=lines.get(target.lineId)!;
  if(line.concealed&&melds.length)continue;
  const remaining=exposedGroups(target,melds);if(!remaining)continue;
  // Reserve naturals for pairs/singles first. A joker must never satisfy those deficits.
  const available=new Map(counts);let mandatory=0,replaceable=0;
  const ordered=remaining.map(i=>target.groups[i]).sort((a,b)=>a.length-b.length);
  for(const group of ordered){
   const face=group[0],take=Math.min(available.get(face)??0,group.length);
   available.set(face,(available.get(face)??0)-take);
   if(group.length<3)mandatory+=group.length-take;else replaceable+=group.length-take;
  }
  const distance=mandatory+Math.max(0,replaceable-jokers);
  if(distance<best)best=distance;
  if(best===0)return 0;
 }
 return best;
}
export function evaluateAmerican(input:WinInput):WinResult {
 const all=[...input.hand,...input.melds.flatMap(m=>m.tiles)];
 if(all.length!==14||input.flowers.length)return invalidWin('American hands have exactly fourteen tiles, including flowers and exposures.');
 if(all.some(t=>!(/^[bcd][1-9]$|^w[eswn]$|^d[rgw]$|^f[1-8]$|^j$/).test(t)))return invalidWin('Unknown tile.');
 for(const [face,count] of tileCounts(all)){
  const max=face==='j'?8:face.startsWith('f')?1:4;
  if(count>max)return invalidWin('The hand contains more copies than exist in the set.');
 }
 const counts=tileCounts(input.hand.map(normalizeAmericanFace));let best:WinResult=invalidWin('No complete house-card pattern matches these tiles and exposures.');
 for(const target of getAmericanCardTargets()){
  const line=lines.get(target.lineId)!;
  if(line.concealed&&input.melds.length)continue;
  const remaining=exposedGroups(target,input.melds);if(!remaining)continue;
  const available=new Map(counts);let jokers=available.get('j')??0,valid=true;
  // This card never repeats a face in distinct groups, but reserve pairs first for future cards.
  for(const group of remaining.map(i=>target.groups[i]).sort((a,b)=>a.length-b.length)){
   const face=group[0],take=Math.min(available.get(face)??0,group.length),missing=group.length-take;
   available.set(face,(available.get(face)??0)-take);
   if(missing&&(group.length<3||jokers<missing)){valid=false;break;}
   jokers-=missing;
  }
  if(!valid||jokers||[...available].some(([face,count])=>face!=='j'&&count>0))continue;
  const bonus=!all.includes('j')&&!line.singlesPairs;
  const points=line.points*(bonus?2:1);
  if(!best.valid||points>best.points)best={valid:true,points,name:line.name,details:[`Table Games house card: ${line.pattern}`,`Base value: ${line.points}`,...(bonus?['Jokerless bonus: doubled']:[])]};
 }
 return best;
}
export function getAmericanTargets():string[][] {return getAmericanCardTargets().map(target=>target.groups.flat());}
