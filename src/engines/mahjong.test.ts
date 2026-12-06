import assert from 'node:assert/strict';
import test from 'node:test';
import {createMahjongGame,applyAction,getLegalActions,getPlayerObservation,nextMahjongRound} from './mahjong';
import {createMahjongTiles} from './mahjong-tiles';
import type {MahjongState,Seat,Tile} from './mahjong-types';
const allTiles=(s:MahjongState)=>[...s.wall,...s.discards.map(d=>d.tile),...s.players.flatMap(p=>[...p.hand,...p.flowers,...p.melds.flatMap(m=>m.tiles)])];
const tile=(face:string,id=face):Tile=>({face,id});
test('Mahjong deals physical inventories with thirteen tiles plus dealer draw',()=>{
 for(const variant of ['hong-kong','american'] as const){const s=createMahjongGame({variant,humanCount:2,rng:()=>0.4});assert.equal(allTiles(s).length,variant==='american'?152:144);assert.equal(new Set(allTiles(s).map(t=>t.id)).size,allTiles(s).length);assert.deepEqual(s.players.map(p=>p.hand.length),[14,13,13,13]);assert.deepEqual(s.players.map(p=>p.controller),['human','human','ai','ai']);assert.equal(createMahjongTiles(variant).length,allTiles(s).length);}
});
test('Charleston selections transfer simultaneously, preserve IDs, prohibit jokers and reject stale moves',()=>{
 let s=createMahjongGame({variant:'american',humanCount:4,rng:()=>0.2});const before=JSON.stringify(s);const ids=s.players[0].hand.filter(t=>t.face!=='j').slice(0,3).map(t=>t.id);const next=applyAction(s,{type:'charleston',tileIds:ids});assert.equal(JSON.stringify(s),before);assert.deepEqual(next.players[0].hand,s.players[0].hand);assert.equal(applyAction(next,{type:'charleston',tileIds:ids},0),next);s=next;for(let i=1;i<4;i++)s=applyAction(s,{type:'charleston',tileIds:s.players[s.actor].hand.filter(t=>t.face!=='j').slice(0,3).map(t=>t.id)});assert.equal(s.charlestonStage,1);assert.ok(ids.every(id=>s.players[1].hand.some(t=>t.id===id)));assert.equal(new Set(allTiles(s).map(t=>t.id)).size,152);
 const j=s.players[s.actor].hand.find(t=>t.face==='j');if(j)assert.equal(applyAction(s,{type:'charleston',tileIds:[j.id,...s.players[s.actor].hand.filter(t=>t.face!=='j').slice(0,2).map(t=>t.id)]}),s);
});
test('mandatory passing offers unanimous optional second and pairwise courtesy agreement',()=>{
 let s=createMahjongGame({variant:'american',humanCount:4,rng:()=>0.3});for(let i=0;i<12;i++)s=applyAction(s,{type:'charleston',tileIds:s.players[s.actor].hand.filter(t=>t.face!=='j').slice(0,3).map(t=>t.id)});assert.equal(s.phase,'charleston-vote');for(let i=0;i<4;i++)s=applyAction(s,{type:'charleston-vote',accept:i!==1});assert.equal(s.phase,'courtesy-vote');for(const count of [3,2,1,0])s=applyAction(s,{type:'courtesy-vote',count});assert.deepEqual(s.courtesyCounts,[1,0,1,0]);for(let i=0;i<4;i++)s=applyAction(s,{type:'charleston',tileIds:s.players[s.actor].hand.filter(t=>t.face!=='j').slice(0,s.courtesyCounts[s.actor]).map(t=>t.id)});assert.equal(s.phase,'discard');assert.equal(s.actor,0);
});
test('discard claims gather all three responses before advancing the wall',()=>{
 let s=createMahjongGame({variant:'hong-kong',humanCount:1,rng:()=>0.3});const n=s.wall.length;s=applyAction(s,{type:'discard',tileId:s.players[0].hand[0].id});assert.equal(s.phase,'claims');for(let i=0;i<2;i++){s=applyAction(s,{type:'pass'});assert.equal(s.phase,'claims');assert.equal(s.wall.length,n);}s=applyAction(s,{type:'pass'});assert.equal(s.phase,'draw');assert.equal(s.actor,1);s=applyAction(s,{type:'draw'});assert.equal(s.phase,'discard');assert.ok(s.wall.length<n);
});
test('American discarded jokers cannot be claimed, including for a win',()=>{
 const s=createMahjongGame({variant:'american',humanCount:1});s.phase='claims';s.actor=1;s.current=0;s.lastDiscard={tile:tile('j'),seat:0};assert.deepEqual(getLegalActions(s),[{type:'pass'}]);
});
test('observations omit hidden wall, pending responses, other hands and concealed kong identities',()=>{
 const s=createMahjongGame({variant:'hong-kong',humanCount:2});s.players[0].melds.push({kind:'kong',tiles:[tile('b1','a'),tile('b1','b'),tile('b1','c'),tile('b1','d')],from:null,concealed:true});const o=getPlayerObservation(s,1);assert.ok(!('wall'in o));assert.ok(!('claimResponses'in o));assert.ok(!('charlestonSelections'in o));assert.equal(o.lastDraw,null);assert.equal(o.players[0].hand.length,0);assert.equal(o.players[1].hand.length,13);assert.ok(o.players[0].melds[0].tiles.every(t=>t.face==='back'&&t.id.startsWith('hidden-')));o.players[1].hand[0].face='changed';assert.notEqual(s.players[1].hand[0].face,'changed');
});
test('next rounds carry scores, rotate dealer after loss and retain dealer after own win',()=>{
 const s=createMahjongGame({variant:'hong-kong',humanCount:3});s.phase='over';s.result={winner:1,points:3,name:'Win',details:[]};s.players[0].score=-8;s.players[1].score=8;const n=nextMahjongRound(s);assert.equal(n.dealer,1);assert.equal(n.round,1);assert.deepEqual(n.players.map(p=>p.score),[-8,8,0,0]);s.result.winner=0;assert.equal(nextMahjongRound(s).dealer,0);
});

test('a meld claim cannot manufacture a self-draw win or a concealed kong action',()=>{
 const s=createMahjongGame({variant:'hong-kong',humanCount:1});s.phase='discard';s.actor=0;s.current=0;s.lastDraw=null;s.players[0].hand=['b1','b1','b1','b1','b2','b3','b4','b5','b6','b7','b8','b8','b8','b8'].map((f,i)=>tile(f,`fixture-${i}`));assert.ok(!getLegalActions(s).some(a=>a.type==='win'||a.type==='kong'));
});
test('a kong cannot claim the last discard when no replacement remains',()=>{
 const s=createMahjongGame({variant:'hong-kong',humanCount:1});s.phase='claims';s.actor=1;s.current=0;s.lastDiscard={tile:tile('b1','discard'),seat:0};s.wall=[];s.players[1].hand=[tile('b1','a'),tile('b1','b'),tile('b1','c')];assert.ok(getLegalActions(s).some(a=>a.type==='pung'));assert.ok(!getLegalActions(s).some(a=>a.type==='kong'));
});
test('Hong Kong dealer retains an exhausted round while American dealer always rotates',()=>{
 const hk=createMahjongGame({variant:'hong-kong',humanCount:1});hk.phase='over';hk.result={winner:null,points:0,name:'Draw',details:[]};assert.equal(nextMahjongRound(hk).dealer,0);const american=createMahjongGame({variant:'american',humanCount:1});american.phase='over';american.result={winner:0,points:25,name:'Win',details:[]};assert.equal(nextMahjongRound(american).dealer,1);
});
const waitingPureHand=()=>['b1','b2','b3','b4','b5','b6','b7','b8','b9','b2','b2','b2','b5'].map((f,i)=>tile(f,`waiting-${i}`));
test('a later winning claim takes priority over an earlier pung and pays once',()=>{
 let s=createMahjongGame({variant:'hong-kong',humanCount:4});s.players[0].hand=[tile('b5','offered')];s.players[1].hand=[tile('b5','match-a'),tile('b5','match-b')];s.players[2].hand=waitingPureHand();s=applyAction(s,{type:'discard',tileId:'offered'});const pung=getLegalActions(s).find(a=>a.type==='pung')!;assert.ok(pung);s=applyAction(s,pung);assert.equal(s.phase,'claims');assert.ok(getLegalActions(s).some(a=>a.type==='win'));s=applyAction(s,{type:'win'});assert.equal(s.phase,'claims');s=applyAction(s,{type:'pass'});assert.equal(s.result?.winner,2);assert.equal(s.players[1].melds.length,0);assert.equal(s.players[2].hand.length,14);assert.equal(s.players.reduce((n,p)=>n+p.score,0),0);assert.ok(s.players[0].score<0);
});
test('added kong remains a pung when an opponent robs its fourth tile',()=>{
 let s=createMahjongGame({variant:'hong-kong',humanCount:4});s.players[0].hand=[tile('b5','fourth')];s.players[0].melds=[{kind:'pung',tiles:[tile('b5','pung-a'),tile('b5','pung-b'),tile('b5','pung-c')],from:3,concealed:false}];s.lastDraw='fourth';s.players[2].hand=waitingPureHand();s=applyAction(s,{type:'kong',tileIds:['fourth']});assert.equal(s.phase,'claims');assert.equal(s.players[0].melds[0].kind,'pung');s=applyAction(s,{type:'pass'});assert.ok(getLegalActions(s).some(a=>a.type==='win'));s=applyAction(s,{type:'win'});s=applyAction(s,{type:'pass'});assert.equal(s.result?.winner,2);assert.equal(s.players[0].melds[0].kind,'pung');assert.equal(s.players[0].hand.length,0);assert.ok(s.players[2].hand.some(t=>t.id==='fourth'));
});
