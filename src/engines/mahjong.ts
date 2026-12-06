import type {Seat,Tile,Meld,MahjongAction,MahjongState,MahjongObservation,MahjongConfig} from './mahjong-types';
import {WINDS,createMahjongTiles,shuffleTiles,sortMahjongTiles,isFlower,isSuited} from './mahjong-tiles';
import {evaluateWin,americanDistance,normalizeAmericanFace,chinesePayment} from './mahjong-rules';
export type * from './mahjong-types';
const seat=(n:number)=>((n+4)%4) as Seat;
const norm=(s:MahjongState,f:string)=>s.variant==='american'?normalizeAmericanFace(f):f;
const ruleMelds=(melds:Meld[])=>melds.map(m=>({kind:m.kind,tiles:m.tiles.map(t=>t.face),concealed:m.concealed}));
function drawTile(s:MahjongState,who:Seat,replacement=false):boolean{
 while(s.wall.length){const t=replacement?s.wall.pop()!:s.wall.shift()!;if(s.variant==='hong-kong'&&isFlower(t.face)){s.players[who].flowers.push(t);replacement=true;continue;}s.players[who].hand=sortMahjongTiles([...s.players[who].hand,t]);s.lastDraw=t.id;return true;}return false;
}
export function createMahjongGame(config:MahjongConfig):MahjongState{
 const humans=Math.max(1,Math.min(4,Math.floor(config.humanCount)||1));const dealer=config.dealer??0;
 const s:MahjongState={variant:config.variant,players:Array.from({length:4},(_,i)=>({name:config.names?.[i]?.trim()||(i<humans?`Player ${i+1}`:`AI ${i+1}`),controller:i<humans?'human':'ai',hand:[],melds:[],flowers:[],score:0})),wall:shuffleTiles(createMahjongTiles(config.variant),config.rng),phase:config.variant==='american'?'charleston':'discard',current:dealer,actor:dealer,dealer,round:0,revision:0,discards:[],lastDiscard:null,claimResponses:[],pendingKong:null,charlestonVotes:{},courtesyCounts:[0,0,0,0],charlestonStage:0,charlestonSelections:{},result:null,lastDraw:null,kongReplacement:false};
 for(let n=0;n<13;n++)for(let i=0;i<4;i++)drawTile(s,seat(dealer+i));drawTile(s,dealer);return s;
}
export function nextMahjongRound(previous:MahjongState,rng:()=>number=Math.random):MahjongState{
 if(previous.phase!=='over')return previous;const repeat=previous.variant==='hong-kong'&&(previous.result?.winner===previous.dealer||previous.result?.winner===null);
 const dealer=repeat?previous.dealer:seat(previous.dealer+1);const s=createMahjongGame({variant:previous.variant,humanCount:previous.players.filter(p=>p.controller==='human').length,names:previous.players.map(p=>p.name),dealer,rng});s.players.forEach((p,i)=>{p.score=previous.players[i].score;p.controller=previous.players[i].controller;});s.round=previous.round+(repeat?0:1);s.revision=previous.revision+1;return s;
}
function win(s:MahjongState,who:Seat,claim=false){const p=s.players[who];const tile=claim?(s.pendingKong?.tile??s.lastDiscard?.tile):p.hand.find(t=>t.id===s.lastDraw);return evaluateWin({variant:s.variant,hand:[...p.hand.map(t=>t.face),...(claim&&tile?[tile.face]:[])],melds:ruleMelds(p.melds),flowers:p.flowers.map(t=>t.face),seatWind:WINDS[seat(who-s.dealer)],roundWind:WINDS[Math.floor(s.round/4)%4],selfDraw:!claim,robbingKong:!!s.pendingKong,kongReplacement:!claim&&s.kongReplacement,lastTile:s.wall.length===0,winningTile:tile?.face});}
function selections(tiles:Tile[],count:number):Tile[][]{if(count===0)return[[]];if(tiles.length<count)return[];return tiles.flatMap((t,i)=>selections(tiles.slice(i+1),count-1).map(rest=>[t,...rest]));}
export function getLegalActions(s:MahjongState,who:Seat=s.actor):MahjongAction[]{
 if(s.phase==='over'||who!==s.actor)return[];
 const p=s.players[who];
 if(s.phase==='charleston-vote')return[{type:'charleston-vote',accept:true},{type:'charleston-vote',accept:false}];
 if(s.phase==='courtesy-vote')return[0,1,2,3].map(count=>({type:'courtesy-vote',count}));
 if(s.phase==='charleston')return[{type:'charleston',tileIds:[]},...(s.charlestonStage===0&&who===s.dealer&&Object.keys(s.charlestonSelections).length===0&&win(s,who).valid?[{type:'win' as const}]:[])];
 if(s.phase==='draw')return[{type:'draw'}];
 const actions:MahjongAction[]=[];
 if(s.phase==='claims'){
  actions.push({type:'pass'});if(s.variant==='american'&&s.lastDiscard?.tile.face==='j')return actions;if(win(s,who,true).valid)actions.push({type:'win'});if(s.pendingKong)return actions;
  const discard=s.lastDiscard!.tile;if(discard.face==='j')return actions;
  const available=p.hand.filter(t=>norm(s,t.face)===norm(s,discard.face)||(s.variant==='american'&&t.face==='j'));
  for(const count of(s.variant==='american'?[2,3,4]:s.wall.length?[2,3]:[2]))for(const group of selections(available,count)){
   const kind=count===2?'pung':count===3?'kong':'quint';
   if(s.variant==='american'&&americanDistance(p.hand.filter(t=>!group.includes(t)).map(t=>t.face),ruleMelds([...p.melds,{kind,tiles:[discard,...group],from:s.lastDiscard!.seat,concealed:false}]))>=14)continue;
   actions.push({type:kind,tileIds:group.map(t=>t.id)});
  }
  if(s.variant==='hong-kong'&&who===seat(s.lastDiscard!.seat+1)&&isSuited(discard.face)){
   const n=Number(discard.face[1]);for(let start=Math.max(1,n-2);start<=Math.min(7,n);start++){const faces=[start,start+1,start+2].filter(v=>v!==n).map(v=>discard.face[0]+v);const a=p.hand.find(t=>t.face===faces[0]);const b=p.hand.find(t=>t.face===faces[1]);if(a&&b)actions.push({type:'chow',tileIds:[a.id,b.id]});}
  }return actions;
 }
 if(s.lastDraw!==null&&win(s,who).valid)actions.push({type:'win'});
 actions.push(...p.hand.map(t=>({type:'discard' as const,tileId:t.id})));
 if(s.variant==='hong-kong'&&s.wall.length&&s.lastDraw!==null){for(const face of new Set(p.hand.map(t=>t.face))){const group=p.hand.filter(t=>t.face===face);if(group.length===4)actions.push({type:'kong',tileIds:group.map(t=>t.id)});if(p.melds.some(m=>m.kind==='pung'&&m.tiles[0].face===face))actions.push({type:'kong',tileIds:[group[0].id]});}}
 if(s.variant==='american')for(let target=0;target<4;target++)s.players[target].melds.forEach((m,index)=>{if(m.concealed||!m.tiles.some(t=>t.face==='j'))return;const natural=m.tiles.find(t=>t.face!=='j');if(!natural)return;for(const t of p.hand)if(norm(s,t.face)===norm(s,natural.face))actions.push({type:'exchange-joker',tileId:t.id,targetSeat:target as Seat,meldIndex:index});});
 return actions;
}

function clone(s:MahjongState):MahjongState{return {...s,wall:s.wall.slice(),players:s.players.map(p=>({...p,hand:p.hand.slice(),flowers:p.flowers.slice(),melds:p.melds.map(m=>({...m,tiles:m.tiles.slice()}))})),discards:s.discards.slice(),claimResponses:s.claimResponses.slice(),charlestonSelections:{...s.charlestonSelections},charlestonVotes:{...s.charlestonVotes},courtesyCounts:s.courtesyCounts.slice()};}
function exhausted(s:MahjongState){s.phase='over';s.result={winner:null,points:0,name:'Wall exhausted',details:['No player completed a winning hand.']};}
function settle(s:MahjongState,who:Seat,claim:boolean){const result=win(s,who,claim);if(!result.valid)return;const source=s.pendingKong?.seat??s.lastDiscard?.seat;
 if(claim){if(s.pendingKong){const k=s.pendingKong;s.players[k.seat].hand=s.players[k.seat].hand.filter(t=>t.id!==k.tile.id);s.players[who].hand.push(k.tile);}else if(s.lastDiscard){s.players[who].hand.push(s.lastDiscard.tile);s.discards=s.discards.filter(d=>d.tile.id!==s.lastDiscard!.tile.id);}}
 for(let i=0;i<4;i++)if(i!==who){let payment=0;if(s.variant==='american')payment=result.points*(!claim||i===source?2:1);else if(!claim)payment=chinesePayment(result.points,true);else if(i===source)payment=chinesePayment(result.points,false);s.players[i].score-=payment;s.players[who].score+=payment;}
 s.result={winner:who,points:result.points,name:result.name,details:result.details};s.phase='over';s.actor=who;s.current=who;s.pendingKong=null;s.lastDiscard=null;
}
function openClaims(s:MahjongState,from:Seat){s.phase='claims';s.current=from;s.actor=seat(from+1);s.claimResponses=[];s.kongReplacement=false;s.lastDraw=null;}
function finishClaims(s:MahjongState){const responses=s.claimResponses;const winner=responses.find(r=>r.action.type==='win');if(winner){settle(s,winner.seat,true);return;}
 if(s.pendingKong){const k=s.pendingKong;const p=s.players[k.seat];p.hand=p.hand.filter(t=>t.id!==k.tile.id);p.melds[k.meldIndex].tiles.push(k.tile);p.melds[k.meldIndex].kind='kong';s.pendingKong=null;s.actor=k.seat;s.current=k.seat;s.kongReplacement=true;if(drawTile(s,k.seat,true))s.phase='discard';else exhausted(s);return;}
 const call=responses.find(r=>['pung','kong','quint'].includes(r.action.type))??responses.find(r=>r.action.type==='chow');
 if(call&&'tileIds'in call.action){const p=s.players[call.seat];const a=call.action;const selected=p.hand.filter(t=>a.tileIds.includes(t.id));p.hand=p.hand.filter(t=>!a.tileIds.includes(t.id));p.melds.push({kind:a.type as Meld['kind'],tiles:[...selected,s.lastDiscard!.tile],from:s.lastDiscard!.seat,concealed:false});s.discards=s.discards.filter(d=>d.tile.id!==s.lastDiscard!.tile.id);s.lastDiscard=null;s.current=call.seat;s.actor=call.seat;s.lastDraw=null;s.phase='discard';if(a.type==='kong'&&s.variant==='hong-kong'){s.kongReplacement=true;if(!drawTile(s,call.seat,true))exhausted(s);}return;}
 s.current=seat(s.current+1);s.actor=s.current;s.phase='draw';s.lastDiscard=null;if(!s.wall.length)exhausted(s);
}
function finishPassing(s:MahjongState){const direction=[1,2,3,3,2,1,2][s.charlestonStage];const transfers=s.players.map((p,i)=>p.hand.filter(t=>(s.charlestonSelections[i]??[]).includes(t.id)));s.players.forEach((p,i)=>{p.hand=p.hand.filter(t=>!(s.charlestonSelections[i]??[]).includes(t.id));});transfers.forEach((tiles,i)=>s.players[seat(i+direction)].hand.push(...tiles));s.players.forEach(p=>{p.hand=sortMahjongTiles(p.hand);});s.charlestonSelections={};s.actor=s.dealer;
 if(s.charlestonStage===2){s.phase='charleston-vote';s.charlestonVotes={};}else if(s.charlestonStage===5){s.phase='courtesy-vote';s.charlestonVotes={};}else if(s.charlestonStage===6){s.phase='discard';s.current=s.dealer;}else s.charlestonStage++;
}
/** Rejected or stale commands return the original state without mutation. */
export function applyAction(original:MahjongState,action:MahjongAction,expectedRevision=original.revision):MahjongState{
 if(expectedRevision!==original.revision||original.phase==='over')return original;
 const legal=getLegalActions(original);const passing=action.type==='charleston'&&original.phase==='charleston';
 if(passing){const hand=original.players[original.actor].hand;const count=original.charlestonStage===6?original.courtesyCounts[original.actor]:3;if(action.tileIds.length!==count||new Set(action.tileIds).size!==count||action.tileIds.some(id=>!hand.some(t=>t.id===id&&t.face!=='j')))return original;}
 else if(!legal.some(a=>JSON.stringify(a)===JSON.stringify(action)))return original;
 const s=clone(original);const who=s.actor;const p=s.players[who];s.revision++;
 if(action.type==='charleston-vote'||action.type==='courtesy-vote'){
  s.charlestonVotes[who]=action.type==='charleston-vote'?(action.accept?1:0):action.count;
  if(Object.keys(s.charlestonVotes).length<4)s.actor=seat(who+1);
  else if(action.type==='charleston-vote'){s.actor=s.dealer;if(Object.values(s.charlestonVotes).every(Boolean)){s.charlestonStage=3;s.phase='charleston';}else s.phase='courtesy-vote';s.charlestonVotes={};}
  else{s.courtesyCounts=s.players.map((_,i)=>Math.min(s.charlestonVotes[i],s.charlestonVotes[seat(i+2)]));s.charlestonStage=6;s.phase='charleston';s.actor=s.dealer;s.charlestonVotes={};}return s;
 }
 if(action.type==='charleston'){s.charlestonSelections[who]=action.tileIds.slice();if(Object.keys(s.charlestonSelections).length===4)finishPassing(s);else s.actor=seat(who+1);return s;}
 if(s.phase==='claims'){s.claimResponses.push({seat:who,action});if(s.claimResponses.length===3)finishClaims(s);else s.actor=seat(who+1);return s;}
 if(action.type==='draw'){s.kongReplacement=false;if(drawTile(s,who))s.phase='discard';else exhausted(s);return s;}
 if(action.type==='win'){settle(s,who,false);return s;}
 if(action.type==='discard'){const tile=p.hand.find(t=>t.id===action.tileId)!;p.hand=p.hand.filter(t=>t.id!==tile.id);s.lastDiscard={tile,seat:who};s.discards.push(s.lastDiscard);openClaims(s,who);return s;}
 if(action.type==='kong'){
  const tiles=p.hand.filter(t=>action.tileIds.includes(t.id));if(tiles.length===1){s.pendingKong={seat:who,tile:tiles[0],meldIndex:p.melds.findIndex(m=>m.kind==='pung'&&m.tiles[0].face===tiles[0].face)};s.lastDiscard=null;openClaims(s,who);}
  else{p.hand=p.hand.filter(t=>!action.tileIds.includes(t.id));p.melds.push({kind:'kong',tiles,from:null,concealed:true});s.kongReplacement=true;if(!drawTile(s,who,true))exhausted(s);}return s;
 }
 if(action.type==='exchange-joker'){const meld=s.players[action.targetSeat].melds[action.meldIndex];const index=meld.tiles.findIndex(t=>t.face==='j');const natural=p.hand.find(t=>t.id===action.tileId)!;const joker=meld.tiles[index];meld.tiles[index]=natural;p.hand=p.hand.map(t=>t.id===natural.id?joker:t);s.lastDraw=joker.id;return s;}
 return original;
}
export function getPlayerObservation(state:MahjongState,viewer:Seat):MahjongObservation{
 const {wall,players,charlestonSelections,claimResponses,...rest}=state;
 return {...rest,charlestonVotes:{},courtesyCounts:state.courtesyCounts.slice(),viewer,wallCount:wall.length,lastDraw:state.current===viewer?state.lastDraw:null,players:players.map((p,i)=>({...p,handCount:p.hand.length,hand:i===viewer?p.hand.map(t=>({...t})):[],flowers:p.flowers.map(t=>({...t})),melds:p.melds.map((m,mi)=>({...m,tiles:m.tiles.map((t,ti)=>i!==viewer&&m.concealed?{id:"hidden-"+i+"-"+mi+"-"+ti,face:'back'}:{...t})}))})),discards:state.discards.map(d=>({...d,tile:{...d.tile}})),lastDiscard:state.lastDiscard?{...state.lastDiscard,tile:{...state.lastDiscard.tile}}:null,pendingKong:state.pendingKong?{...state.pendingKong,tile:{...state.pendingKong.tile}}:null,result:state.result?{...state.result,details:state.result.details.slice()}:null};
}
