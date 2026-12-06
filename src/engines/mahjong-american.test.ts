import assert from 'node:assert/strict';
import test from 'node:test';
import {evaluateAmerican,americanDistance} from './mahjong-american';
const base={melds:[],flowers:[],seatWind:'we',roundWind:'we',selfDraw:false};
const garden=['f1','f8','b1','b1','b1','b2','b2','b2','b3','b3','b3','b4','b4','b4'];
test('original garden validates any flowers and jokerless bonus',()=>{const r=evaluateAmerican({...base,hand:garden});assert.equal(r.valid,true);assert.equal(r.points,50);});
test('jokers substitute only within identical groups of at least three',()=>{
 const pung=[...garden];pung[2]='j';assert.equal(evaluateAmerican({...base,hand:pung}).points,25);
 const pair=[...garden];pair[0]='j';assert.equal(evaluateAmerican({...base,hand:pair}).valid,false);
});
test('concealed pairs win by discard but cannot contain an exposure',()=>{
 const hand=['b1','b1','b2','b2','b3','b3','b4','b4','b5','b5','b6','b6','b7','b7'];
 assert.equal(evaluateAmerican({...base,hand}).points,45);
 assert.equal(evaluateAmerican({...base,hand:hand.slice(3),melds:[{kind:'pung',tiles:hand.slice(0,3),concealed:false}]}).valid,false);
});
test('exposures must be whole matching card groups and all-joker exposure is invalid',()=>{
 assert.equal(evaluateAmerican({...base,hand:garden.slice(5),melds:[{kind:'quint',tiles:garden.slice(0,5),concealed:false}]}).valid,false);
 assert.equal(evaluateAmerican({...base,hand:[...garden.slice(0,2),...garden.slice(5)],melds:[{kind:'pung',tiles:['b1','b1','j'],concealed:false}]}).valid,true);
 assert.equal(evaluateAmerican({...base,hand:[...garden.slice(0,2),...garden.slice(5)],melds:[{kind:'pung',tiles:['j','j','j'],concealed:false}]}).valid,false);
});
test('quints require jokers and preserve physical tile inventory',()=>{
 const quint=['b1','b1','b1','b1','j','b2','b2','b2','b2','j','dr','dr','dr','dr'];
 assert.equal(evaluateAmerican({...base,hand:quint}).valid,true);
 quint[4]='b1';assert.equal(evaluateAmerican({...base,hand:quint}).valid,false);
});
test('AI distance reaches zero for a legal hand and one for one missing tile',()=>{
 assert.equal(americanDistance(garden,[]),0);assert.equal(americanDistance(garden.slice(0,-1),[]),1);
});
test('house-card public data cannot mutate future validation',async()=>{
 const {getAmericanCardTargets}=await import('../data/mahjong-american-card');
 const first=getAmericanCardTargets()[0];
 assert.throws(()=>first.groups[0].push('j'));
 assert.equal(evaluateAmerican({...base,hand:garden}).valid,true);
});
test('rejects normalized synthetic flower input and duplicate physical flowers',()=>{
 const hand=[...garden];hand[0]='f';assert.equal(evaluateAmerican({...base,hand}).valid,false);
 hand[0]='f8';assert.equal(evaluateAmerican({...base,hand}).valid,false);
});
test('concealed mixed card can win on discard and jokers cannot occupy its pairs',()=>{
 const hand=['f1','f2','b1','b1','b1','b2','b2','b2','dg','dg','dg','dg','c1','c1'];
 assert.equal(evaluateAmerican({...base,hand}).valid,true);
 hand[12]='j';assert.equal(evaluateAmerican({...base,hand}).valid,false);
});
