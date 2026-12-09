import assert from 'node:assert/strict';
import test from 'node:test';
import {artilleryAudioCues} from './artillery-audio-cues';
const base={path:[{x:0,y:0},{x:1,y:1},{x:2,y:2}],explosions:[]};
test('bounce and split sounds follow visible flight positions',()=>{
 const cues=artilleryAudioCues({...base,weapon:'shellshock',splitIndex:1,bounces:[{x:1,y:1}]});
 assert.deepEqual(cues,[{at:.39,event:'bounce'},{at:.39,event:'split'}]);
});
test('burrowing and falling moon cues start with their distinct animation phases',()=>{
 assert.deepEqual(artilleryAudioCues({...base,weapon:'bunker',burrowStart:{x:1,y:1}}),[{at:.42,event:'burrow'}]);
 assert.deepEqual(artilleryAudioCues({...base,moon:{x:1,y:1}}),[{at:.45,event:'moon'}]);
});
test('plain flights do not invent bounce, drilling or impact sounds',()=>{assert.deepEqual(artilleryAudioCues(base),[]);});
