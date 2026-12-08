import assert from 'node:assert/strict';
import test from 'node:test';
import { structureCollapseFrame } from './artillery-collapse';
import type { BoardShot } from '../components/games/artillery/ArtilleryBoard.types';
const shot: BoardShot = { weapon: 'shell', path: [{x:0,y:0},{x:1,y:1}], explosions: [], collapses:[4] };
test('collapse starts at the blast and finishes as rubble without affecting other cover',()=>{
 assert.equal(structureCollapseFrame(shot,.7,4).progress,0);
 assert.equal(structureCollapseFrame(shot,.9,9).progress,0);
 const middle=structureCollapseFrame(shot,.9,4);assert.ok(middle.progress>0&&middle.progress<1);assert.ok(middle.scaleY<1);
 const end=structureCollapseFrame(shot,1,4);assert.equal(end.opacity,0);assert.equal(end.rubbleOpacity,1);
});
test('moon waits for impact and bunker waits for the underground explosion',()=>{
 assert.equal(structureCollapseFrame({...shot,moon:{x:0,y:0}},.79,4).progress,0);
 assert.ok(structureCollapseFrame({...shot,moon:{x:0,y:0}},.9,4).progress>0);
 assert.equal(structureCollapseFrame({...shot,weapon:'bunker'},.72,4).progress,0);
 assert.ok(structureCollapseFrame({...shot,weapon:'bunker'},.8,4).progress>0);
});
test('two-burst airstrikes only collapse during the final burst and never snap back',()=>{
 const airstrike:BoardShot={...shot,weapon:'airstrike',paths:Array.from({length:6},()=>shot.path)};
 let previous=0;
 for(let step=0;step<=100;step++){const frame=structureCollapseFrame(airstrike,step/100,4);assert.ok(frame.progress>=previous);previous=frame.progress;}
 assert.equal(structureCollapseFrame(airstrike,.5,4).progress,0);
 assert.equal(previous,1);
});
test('reduced motion crossfades without displacement, scaling or rotation',()=>{
 const frame=structureCollapseFrame(shot,.9,4,true);
 assert.ok(frame.opacity<1&&frame.rubbleOpacity>0);assert.equal(frame.scaleY,1);assert.equal(frame.rotation,0);assert.equal(frame.drop,0);
});
