import { invalidWin,tileCounts,type WinInput,type WinResult,type RuleMeld } from './mahjong-rule-types';
const ordinary=/^[bcd][1-9]$|^w[eswn]$|^d[rgw]$/;
const suited=(t:string)=>/^[bcd][1-9]$/.test(t);
const honor=(t:string)=>!suited(t);
const terminal=(t:string)=>suited(t)&&(t[1]==='1'||t[1]==='9');
const orphans=['b1','b9','c1','c9','d1','d9','we','ws','ww','wn','dr','dg','dw'];
function legalMeld(m:RuleMeld):boolean {
 if(m.tiles.some(t=>!ordinary.test(t))) return false;
 if(m.kind==='chow') { const t=[...m.tiles].sort();return t.length===3&&suited(t[0])&&t.every((x,i)=>x===t[0][0]+(Number(t[0][1])+i)); }
 return (m.kind==='pung'&&m.tiles.length===3||m.kind==='kong'&&m.tiles.length===4)&&m.tiles.every(t=>t===m.tiles[0]);
}
function decompositions(hand:string[],needed:number):{pair:string;groups:RuleMeld[]}[]{
 const counts=tileCounts(hand),out:{pair:string;groups:RuleMeld[]}[]=[];
 function visit(groups:RuleMeld[],pair:string){
  const first=[...counts.keys()].sort().find(t=>(counts.get(t)??0)>0);
  if(!first){if(groups.length===needed)out.push({pair,groups:[...groups]});return;}
  if(groups.length>=needed)return;
  const use=(tiles:string[],kind:string)=>{
   if(tiles.some(t=>(counts.get(t)??0)<tiles.filter(x=>x===t).length))return;
   for(const t of tiles)counts.set(t,counts.get(t)!-1);
   visit([...groups,{kind,tiles,concealed:true}],pair);
   for(const t of tiles)counts.set(t,(counts.get(t)??0)+1);
  };
  if((counts.get(first)??0)>=3)use([first,first,first],'pung');
  if(suited(first)&&Number(first[1])<=7)use([first,first[0]+(Number(first[1])+1),first[0]+(Number(first[1])+2)],'chow');
 }
 for(const [pair,count]of counts){if(count<2)continue;counts.set(pair,count-2);visit([],pair);counts.set(pair,count);}
 return out;
}
/** Hong Kong Old Style: named Table Games profile; see docs/design/mahjong-rules.md. */
export function evaluateChinese(input:WinInput):WinResult {
 const all=[...input.hand,...input.melds.flatMap(m=>m.tiles)];
 if(all.some(t=>!ordinary.test(t))||[...tileCounts(all).values()].some(n=>n>4))return invalidWin('Invalid tile inventory.');
 if(input.melds.length>4||input.melds.some(m=>!legalMeld(m))||input.hand.length!==14-input.melds.length*3)return invalidWin('A hand needs four legal melds and a pair.');
 if(input.melds.length===0&&orphans.every(t=>input.hand.includes(t))&&input.hand.every(t=>orphans.includes(t)))return {valid:true,points:10,name:'Thirteen Orphans',details:['Thirteen Orphans: limit (10 faan)']};
 const ways=decompositions(input.hand,4-input.melds.length);
 if(!ways.length)return invalidWin('The tiles do not form four melds and a pair.');
 let best:WinResult=invalidWin('Below the minimum faan.');
 for(const way of ways){
  const groups=[...input.melds,...way.groups],pungs=groups.filter(g=>g.kind!=='chow').map(g=>g.tiles[0]);
  const details:string[]=[];let points=0;
  const add=(name:string,value:number)=>{points+=value;details.push(`${name}: ${value} faan`);};
  const suits=new Set(all.filter(suited).map(t=>t[0]));
  const dragonCount=pungs.filter(t=>['dr','dg','dw'].includes(t)).length;
  const windCount=pungs.filter(t=>t.startsWith('w')).length;
  const limits:string[]=[];
  if(all.every(honor))limits.push('All Honors');
  if(all.every(terminal))limits.push('All Terminals');
  if(windCount===4)limits.push('Big Four Winds');
  if(windCount===3&&way.pair.startsWith('w'))limits.push('Little Four Winds');
  if(groups.every(g=>g.kind==='kong'))limits.push('Four Kongs');
  if(groups.every(g=>g.kind==='pung')&&input.melds.length===0&&(input.selfDraw||input.winningTile===way.pair))limits.push('Four Concealed Pungs');
  // Nine Gates requires the winning tile to be identified: removing it must leave 1112345678999.
  if(input.melds.length===0&&suits.size===1&&all.every(suited)&&input.winningTile){
   const before=[...input.hand];const idx=before.indexOf(input.winningTile);if(idx>=0)before.splice(idx,1);
   if(before.map(t=>t[1]).sort().join('')==='1112345678999')limits.push('Nine Gates');
  }
  if(limits.length){points=10;details.push(...limits.map(n=>`${n}: limit (10 faan)`));}
  else {
   if(suits.size===1)add(all.some(honor)?'Mixed One Suit':'Pure One Suit',all.some(honor)?3:7);
   if(groups.every(g=>g.kind!=='chow'))add('All Pungs',3);
   if(groups.every(g=>g.kind==='chow'))add('All Chows',1);
   if(input.melds.length===0)add('Closed Hand',1);
   for(const dragon of ['dr','dg','dw'])if(pungs.includes(dragon))add(`${dragon==='dr'?'Red':dragon==='dg'?'Green':'White'} Dragon Pung`,1);
   if(dragonCount===2&&['dr','dg','dw'].includes(way.pair))add('Little Three Dragons',3);
   if(dragonCount===3)add('Big Three Dragons',5);
   if(pungs.includes(input.seatWind))add('Seat Wind Pung',1);
   if(pungs.includes(input.roundWind))add('Round Wind Pung',1);
   if(all.every(t=>honor(t)||terminal(t)))add('Terminals and Honors',1);
   if(input.selfDraw)add('Self Draw',1);
   if(input.robbingKong)add('Robbing a Kong',1);
   if(input.kongReplacement)add('Kong Replacement Win',1);
   if(input.lastTile&&input.selfDraw)add('Last Wall Tile',1);
  }
  points=Math.min(10,points);
  const result={valid:points>=(input.minimumFaan??3),points,name:limits[0]??`${points} faan`,details};
  if(points>best.points||result.valid&&!best.valid)best=result;
 }
 if(!best.valid)best.details.push(`At least ${input.minimumFaan??3} faan are required. Flowers are decorative in this profile.`);
 return best;
}
/** Return payment per payer; discard: only discarder pays, self-draw: all three pay. */
export function chinesePayment(faan:number,selfDraw:boolean):number {
 const table=[0,0,0,32,64,96,128,192,256,384,512];
 const value=table[Math.max(0,Math.min(10,Math.floor(faan)))];return selfDraw?value/2:value;
}
