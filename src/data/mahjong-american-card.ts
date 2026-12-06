/** Original Table Games house card. No NMJL annual-card patterns or branding. */
export interface AmericanCardLine {id:string;name:string;pattern:string;description:string;points:number;concealed:boolean;singlesPairs?:boolean}
export interface AmericanTarget {lineId:string;groups:string[][]}
export const AMERICAN_CARD:AmericanCardLine[]=[
 {id:'garden',name:'Garden Gate',pattern:'FF 111 222 333 444',description:'A flower pair and four consecutive pungs in one suit.',points:25,concealed:false},
 {id:'lanterns',name:'Three Lanterns',pattern:'FF AAA BBB CCC DDD',description:'Flower pair; same number in all three suits; any dragon pung.',points:25,concealed:false},
 {id:'bridges',name:'Twin Bridges',pattern:'AA BBBB CCCC DDDD',description:'Pair in one suit, kong of that number in each other suit, any dragon kong.',points:30,concealed:false},
 {id:'parade',name:'Dragon Parade',pattern:'FF DDD DDD DDD NNN',description:'Flower pair, each of the three dragon pungs, any wind pung.',points:35,concealed:false},
 {id:'compass',name:'Compass Rose',pattern:'NNN EEE WWW SSS FF',description:'All four wind pungs with a flower pair.',points:35,concealed:false},
 {id:'staircase',name:'Hidden Staircase',pattern:'11 22 33 44 55 66 77',description:'Seven consecutive pairs in one suit. Concealed; no jokers.',points:45,concealed:true,singlesPairs:true},
 {id:'ribbon',name:'Rainbow Ribbon',pattern:'AA BB CC DD EE FF GG',description:'Pairs of 1, 4, 7 in one suit; 2, 5, 8 in a second suit; any dragon pair. Concealed; no jokers.',points:45,concealed:true,singlesPairs:true},
 {id:'quintet',name:'Festival Quintet',pattern:'AAAAA BBBBB CCCC',description:'Two quints of consecutive numbers in one suit and a kong of any dragon. Each quint needs at least one joker.',points:40,concealed:false},
 {id:'treasure',name:'Hidden Treasure',pattern:'FF AAA BBB CCCC DD',description:'Flower pair, two consecutive pungs in one suit, matching dragon kong, pair of the first number in a second suit. Concealed.',points:35,concealed:true},
];
for (const line of AMERICAN_CARD) Object.freeze(line);
Object.freeze(AMERICAN_CARD);
const repeat=(face:string,n:number)=>Array<string>(n).fill(face);
const suits=['b','c','d'];const dragons=['dg','dr','dw'];
let targets:AmericanTarget[]|undefined;
export function getAmericanCardTargets():AmericanTarget[]{
 if(targets)return targets;
 const result:AmericanTarget[]=[];
 const add=(lineId:string,groups:string[][])=>result.push({lineId,groups});
 for(const s of suits){
  for(let n=1;n<=6;n++)add('garden',[repeat('f',2),...Array.from({length:4},(_,i)=>repeat(s+(n+i),3))]);
  for(let n=1;n<=3;n++)add('staircase',Array.from({length:7},(_,i)=>repeat(s+(n+i),2)));
  for(let n=1;n<=8;n++)for(const d of dragons)add('quintet',[repeat(s+n,5),repeat(s+(n+1),5),repeat(d,4)]);
  for(const other of suits.filter(x=>x!==s)){
   for(const d of dragons)add('ribbon',[... [1,4,7].map(n=>repeat(s+n,2)),...[2,5,8].map(n=>repeat(other+n,2)),repeat(d,2)]);
   for(let n=1;n<=8;n++)add('treasure',[repeat('f',2),repeat(s+n,3),repeat(s+(n+1),3),repeat(dragons[suits.indexOf(s)],4),repeat(other+n,2)]);
  }
  for(let n=1;n<=9;n++)for(const d of dragons)add('bridges',[repeat(s+n,2),...suits.filter(x=>x!==s).map(x=>repeat(x+n,4)),repeat(d,4)]);
 }
 for(let n=1;n<=9;n++)for(const d of dragons)add('lanterns',[repeat('f',2),...suits.map(s=>repeat(s+n,3)),repeat(d,3)]);
 for(const w of ['wn','we','ww','ws'])add('parade',[repeat('f',2),...dragons.map(d=>repeat(d,3)),repeat(w,3)]);
 add('compass',[...['wn','we','ww','ws'].map(w=>repeat(w,3)),repeat('f',2)]);
 for(const target of result){
  for(const group of target.groups)Object.freeze(group);
  Object.freeze(target.groups);Object.freeze(target);
 }
 Object.freeze(result);targets=result;return result;
}
