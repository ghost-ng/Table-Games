import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateChinese, chinesePayment } from './mahjong-chinese';
const base = {melds:[],flowers:[],seatWind:'we',roundWind:'we',selfDraw:false};
test('closed pure suit scores eight faan and correct capped settlement',()=>{
 const r=evaluateChinese({...base,hand:['b1','b2','b3','b2','b3','b4','b4','b5','b6','b7','b7','b7','b9','b9']});
 assert.equal(r.valid,true); assert.equal(r.points,8); assert.equal(chinesePayment(8,false),256); assert.equal(chinesePayment(12,true),256);
});
test('open chicken hand cannot win under the three-faan minimum',()=>{
 assert.equal(evaluateChinese({...base,hand:['b2','b3','b4','c4','c5','c6','d8','d8'],melds:[{kind:'chow',tiles:['b1','b2','b3'],concealed:false},{kind:'chow',tiles:['d1','d2','d3'],concealed:false}]}).valid,false);
});
test('rejects an invalid shape and a fifth copy of a natural tile',()=>{
 assert.equal(evaluateChinese({...base,hand:['b1','b1','b1','b1','b1','b1','b1','b1','b1','b1','b1','b1','b2','b2']}).valid,false);
 assert.equal(evaluateChinese({...base,hand:['b1','b2','b3','b4','b5','b6','c1','c2','c3','d1','d2','d4','we','we']}).valid,false);
});
test('thirteen orphans is a limit hand, seven pairs is not this profile',()=>{
 assert.equal(evaluateChinese({...base,hand:['b1','b9','c1','c9','d1','d9','we','ws','ww','wn','dr','dg','dw','dw']}).points,10);
 assert.equal(evaluateChinese({...base,hand:['b1','b1','b3','b3','c5','c5','c7','c7','d9','d9','dr','dr','we','we']}).valid,false);
});
test('counts an exposed kong as one meld without allowing malformed chow',()=>{
 assert.equal(evaluateChinese({...base,hand:['b2','b3','b4','b5','b6','b7','b8','b8','b8','b9','b9'],melds:[{kind:'kong',tiles:['b1','b1','b1','b1'],concealed:false}]}).valid,true);
 assert.equal(evaluateChinese({...base,hand:['b2','b3','b4','b5','b6','b7','b8','b8','b8','b9','b9'],melds:[{kind:'chow',tiles:['b1','b1','b1'],concealed:false}]}).valid,false);
});
test('dragon scoring adds dragon pungs to little and big dragons',()=>{
 const pung=(face:string)=>({kind:'pung',tiles:[face,face,face],concealed:false});
 assert.equal(evaluateChinese({...base,hand:['b1','b2','b3','c1','c1'],melds:[pung('dr'),pung('dg'),pung('dw')]}).points,8);
 assert.equal(evaluateChinese({...base,hand:['b1','b2','b3','c1','c2','c3','dw','dw'],melds:[pung('dr'),pung('dg')]}).points,5);
});
test('seat and round wind faan stack, and all chows accepts honor pair in this profile',()=>{
 const melds=[{kind:'pung',tiles:['we','we','we'],concealed:false}];
 assert.equal(evaluateChinese({...base,hand:['b1','b2','b3','c1','c2','c3','d1','d2','d3','wn','wn'],melds,selfDraw:true}).points,3);
 assert.equal(evaluateChinese({...base,hand:['b1','b2','b3','c1','c2','c3','d1','d2','d3','b4','b5','b6','we','we'],selfDraw:true}).points,3);
});
test('context bonuses distinguish final wall draw from final discard',()=>{
 const hand=['b1','b2','b3','c1','c2','c3','d1','d2','d3','b4','b5','b6','we','we'];
 assert.equal(evaluateChinese({...base,hand,lastTile:true}).points,2);
 assert.equal(evaluateChinese({...base,hand,lastTile:true,selfDraw:true}).points,4);
 assert.equal(evaluateChinese({...base,hand,robbingKong:true}).points,3);
 assert.equal(evaluateChinese({...base,hand,kongReplacement:true,selfDraw:true}).points,4);
});
test('four concealed pungs can complete by discard on its pair',()=>{
 const hand=['b1','b1','b1','c2','c2','c2','d3','d3','d3','b4','b4','b4','we','we'];
 assert.equal(evaluateChinese({...base,hand,winningTile:'we'}).points,10);
 assert.equal(evaluateChinese({...base,hand,winningTile:'b1'}).points,4);
});
test('HKMA four concealed triplets excludes both concealed and exposed kongs',()=>{
 const hand=['c2','c2','c2','d3','d3','d3','dr','dr','dr','b5','b5'];
 const kong={kind:'kong',tiles:['b1','b1','b1','b1'],concealed:true};
 assert.equal(evaluateChinese({...base,hand,melds:[kong],selfDraw:true}).points,5);
 assert.equal(evaluateChinese({...base,hand,melds:[{...kong,concealed:false}],selfDraw:true}).points,5);
});
