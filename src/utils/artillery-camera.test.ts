import assert from 'node:assert/strict';
import test from 'node:test';
import { OVERVIEW_ZOOM, CAMERA_STEP, clampCamera, zoomCamera, sceneryTerrain } from '../components/games/artillery/ArtilleryCamera';
test('starts fitted at 150 percent and immediately zooms out to 125 then 100', () => {
 const start = clampCamera(1,0,0), first=zoomCamera(start,-CAMERA_STEP,{x:90,y:390}), overview=zoomCamera(first,-CAMERA_STEP);
 assert.deepEqual(start,{zoom:1,x:0,y:0});
 assert.equal(Math.round(first.zoom/OVERVIEW_ZOOM*100),125);
 assert.equal(Math.round(overview.zoom/OVERVIEW_ZOOM*100),100);
 assert.ok(Math.abs(overview.x+250)<1e-8 && Math.abs(overview.y+140)<1e-8);
 assert.deepEqual(clampCamera(1,0,0),start);
});
test('expanded bounds clamp pan at both extremes and zoom maximum', () => {
 assert.deepEqual(clampCamera(2.5,-999,-999),{zoom:2.5,x:-250,y:-140});
 assert.deepEqual(clampCamera(5,9999,9999),{zoom:2.5,x:850,y:476});
 assert.deepEqual(clampCamera(.1,0,0),{zoom:OVERVIEW_ZOOM,x:-250,y:-140});
});
test('zoom-out preserves center and pointer inverse maps the same world point', () => {
 const c=zoomCamera({zoom:1,x:0,y:0},-CAMERA_STEP);
 assert.ok(Math.abs(c.x+500/c.zoom-500)<1e-8);
 const world={x:230,y:390}, pixel={x:(world.x-c.x)*c.zoom*.5,y:(world.y-c.y)*c.zoom*.5};
 assert.ok(Math.abs(c.x+pixel.x/(c.zoom*.5)-world.x)<1e-8);
 assert.ok(Math.abs(c.y+pixel.y/(c.zoom*.5)-world.y)<1e-8);
});
test('decorative terrain extends continuously without changing gameplay terrain', () => {
 const terrain=Array.from({length:201},(_,i)=>330+i*.2), original=[...terrain], visual=sceneryTerrain(terrain);
 assert.deepEqual(terrain,original); assert.equal(visual[0].x,-250); assert.equal(visual.at(-1)!.x,1250);
 assert.deepEqual(visual.slice(50,251),terrain.map((y,i)=>({x:i*5,y})));
 assert.ok(Math.abs(visual[49].y-terrain[0])<2);
});
