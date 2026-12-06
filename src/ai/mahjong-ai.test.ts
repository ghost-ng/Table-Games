import assert from 'node:assert/strict';
import test from 'node:test';
import {chooseMahjongAction} from './mahjong-ai';
import type {MahjongObservation,MahjongAction,Tile} from '../engines/mahjong-types';
function observation(faces:string[],variant:'american'|'hong-kong'='american'):MahjongObservation{
 return {variant,viewer:0,phase:'discard',current:0,actor:0,dealer:0,round:0,revision:0,discards:[],lastDiscard:null,pendingKong:null,charlestonVotes:{},courtesyCounts:[0,0,0,0],charlestonStage:0,result:null,lastDraw:null,kongReplacement:false,wallCount:50,
 players:[0,1,2,3].map((_,i)=>({name:`Player ${i}`,controller:'ai',hand:i===0?faces.map((face,index)=>({id:`tile-${index}`,face})):[],handCount:i===0?faces.length:13,melds:[],flowers:[],score:0}))};
}
const discards=(tiles:Tile[]):MahjongAction[]=>tiles.map(tile=>({type:'discard',tileId:tile.id}));
test('AI takes a legal win before any other choice',()=>{
 const o=observation(['b1']);assert.deepEqual(chooseMahjongAction(o,[{type:'discard',tileId:'tile-0'},{type:'win'}]),{type:'win'});
});
test('American AI discards an unrelated tile and retains the joker needed by its card',()=>{
 const o=observation(['f1','f2','b1','b1','b1','b2','b2','b2','b3','b3','b3','b4','j','c9']);
 assert.deepEqual(chooseMahjongAction(o,discards(o.players[0].hand)),{type:'discard',tileId:'tile-13'});
});
test('Charleston selection has three distinct non-joker IDs without mutating observation',()=>{
 const o=observation(['j','j','b1','b2','b3','c4','c5','c6','d7','d8','d9','we','ws']);o.phase='charleston';
 const before=JSON.stringify(o);const a=chooseMahjongAction(o,[{type:'charleston',tileIds:[]}]);
 assert.equal(a.type,'charleston');if(a.type!=='charleston')return;
 assert.equal(new Set(a.tileIds).size,3);assert.equal(a.tileIds.some(id=>id==='tile-0'||id==='tile-1'),false);assert.equal(JSON.stringify(o),before);
});
test('Hong Kong AI keeps a viable three-faan one-suit hand over an isolated off-suit tile',()=>{
 const o=observation(['b1','b2','b3','b4','b5','b6','b7','b8','b8','we','we','we','dr','c9'],'hong-kong');
 assert.deepEqual(chooseMahjongAction(o,discards(o.players[0].hand)),{type:'discard',tileId:'tile-13'});
});
test('AI never chooses an action absent from the legal set',()=>{
 const o=observation(['b1','b1','b1']);assert.deepEqual(chooseMahjongAction(o,[{type:'pass'}]),{type:'pass'});
 assert.throws(()=>chooseMahjongAction(o,[]));
});
test('American AI passes an exposure incompatible with all house-card patterns',()=>{
 const o=observation(['b1','b2','b3','c1','c2','c3','d1','d2','d3','we','we','ws','ws']);o.phase='claims';o.lastDiscard={seat:3,tile:{id:'discard',face:'b3'}};
 assert.deepEqual(chooseMahjongAction(o,[{type:'chow',tileIds:['tile-0','tile-1']},{type:'pass'}]),{type:'pass'});
});

test('AI honors a one-tile courtesy agreement instead of passing three',()=>{
 const o=observation(['j','b1','b1','b2','b2','b3','b3','b4','b4','b5','b5','b6','c9']);o.phase='charleston';o.charlestonStage=6;o.courtesyCounts=[1,0,1,0];
 const a=chooseMahjongAction(o,[{type:'charleston',tileIds:[]}]);assert.equal(a.type,'charleston');if(a.type==='charleston')assert.equal(a.tileIds.length,1);
});
test('AI stops optional Charleston when already one tile from its card',()=>{
 const o=observation(['f1','f2','b1','b1','b1','b2','b2','b2','b3','b3','b3','b4','b4']);o.phase='charleston-vote';
 assert.deepEqual(chooseMahjongAction(o,[{type:'charleston-vote',accept:true},{type:'charleston-vote',accept:false}]),{type:'charleston-vote',accept:false});
});
