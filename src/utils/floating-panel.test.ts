import assert from 'node:assert/strict';import test from 'node:test';
import {clampFloatingPanel,snapFloatingPanel} from './floating-panel';
test('dragged panels stay inside the scene and reclamp on rotation',()=>{
 assert.deepEqual(clampFloatingPanel({x:-100,y:-100},{width:700,height:330},{width:208,height:180}),{x:8,y:8});
 assert.deepEqual(clampFloatingPanel({x:900,y:900},{width:360,height:600},{width:208,height:180}),{x:144,y:412});
 assert.deepEqual(clampFloatingPanel({x:200,y:500},{width:700,height:200},{width:208,height:180}),{x:200,y:12});
});

test('short landscape panels retain vertical drag travel above the old reserved strip',()=>{
 const bounds={width:448,height:220},size={width:208,height:162};
 const bottom=clampFloatingPanel({x:200,y:999},bounds,size);
 const top=clampFloatingPanel({x:200,y:bottom.y-80},bounds,size);
 assert.equal(bottom.y,50);assert.equal(top.y,8);assert.equal(bottom.y-top.y,42);
});

test('released panels snap near edges and keep freely chosen interior positions',()=>{
 const bounds={width:700,height:330},size={width:208,height:180};
 assert.deepEqual(snapFloatingPanel({x:20,y:20},bounds,size),{x:8,y:8});
 assert.deepEqual(snapFloatingPanel({x:475,y:132},bounds,size),{x:484,y:142});
 assert.deepEqual(snapFloatingPanel({x:230,y:75},bounds,size),{x:230,y:75});
});
