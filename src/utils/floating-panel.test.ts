import assert from 'node:assert/strict';import test from 'node:test';
import {clampFloatingPanel} from './floating-panel';
test('dragged panels stay inside the scene and reclamp on rotation',()=>{
 assert.deepEqual(clampFloatingPanel({x:-100,y:-100},{width:700,height:330},{width:208,height:180}),{x:8,y:64});
 assert.deepEqual(clampFloatingPanel({x:900,y:900},{width:360,height:600},{width:208,height:180}),{x:144,y:412});
 assert.deepEqual(clampFloatingPanel({x:200,y:500},{width:700,height:200},{width:208,height:180}),{x:200,y:12});
});
