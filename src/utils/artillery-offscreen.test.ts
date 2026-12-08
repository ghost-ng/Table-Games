import assert from 'node:assert/strict';
import test from 'node:test';
import { getOffscreenIndicators, shotIndicatorPoints } from './artillery-offscreen';
import { createShotPlayback } from './artillery-animation';
import type { BoardShot } from '../components/games/artillery/ArtilleryBoard.types';
const bounds = { x: 0, y: 0, width: 1000, height: 560 };
const point = (x: number, y: number) => ({ id: 'live', x, y, label: 'Hellfire' });
test('visible points and viewport boundary need no marker', () => {
 assert.deepEqual(getOffscreenIndicators([point(0, 0), point(1000, 560), point(500, 280)], bounds), []);
});
test('edge intersection points toward offscreen payload in all directions', () => {
 const positions = [point(500,-100), point(1200,280), point(500,900), point(-100,280)];
 assert.deepEqual(getOffscreenIndicators(positions,bounds).map(p=>[p.left,p.top,p.arrow]), [[50,0,'↑'],[100,50,'→'],[50,100,'↓'],[0,50,'←']]);
 const diagonal=getOffscreenIndicators([point(1500,-280)],bounds)[0];
 assert.equal(diagonal.left,100); assert.equal(diagonal.top,0); assert.equal(diagonal.arrow,'↗');
});
test('uses panned zoomed bounds and ignores invalid coordinates', () => {
 assert.equal(getOffscreenIndicators([point(700,280)],{x:100,y:100,width:400,height:224})[0].left,100);
 assert.deepEqual(getOffscreenIndicators([point(NaN,0)],bounds),[]);
 assert.deepEqual(getOffscreenIndicators([point(1,1)],{...bounds,width:0}),[]);
});
const shot: BoardShot={weapon:'grenade',path:[{x:100,y:100},{x:500,y:-100},{x:900,y:100}],explosions:[]};
test('grenade follows playback through fuse and disappears on detonation', () => {
 assert.equal(shotIndicatorPoints(shot,.39)[0].y,-100);
 assert.equal(shotIndicatorPoints(shot,.779).length,1);
 assert.equal(shotIndicatorPoints(shot,.78).length,0);
 assert.equal(shotIndicatorPoints({...shot,moon:{x:500,y:400}},.2).length,0);
});
test('bunker tracks the underground phase on its separate clock', () => {
 const bunker={...shot,weapon:'bunker' as const,burrowStart:shot.path[1],burrowStartIndex:1};
 assert.equal(shotIndicatorPoints(bunker,.42)[0].x,500);
 assert.ok(Math.abs(shotIndicatorPoints(bunker,.575)[0].x-700)<1e-8);
 assert.equal(shotIndicatorPoints(bunker,.73).length,0);
});
test('airstrike shows only the active three missiles in each burst', () => {
 const paths=Array.from({length:6},(_,i)=>[{x:i*100,y:-100},{x:i*100,y:500}]);
 const air: BoardShot={weapon:'airstrike',path:paths[1],paths,explosions:[]};
 const first=createShotPlayback({...air,paths:paths.slice(0,3)});
 const total=createShotPlayback(air);
 assert.deepEqual(shotIndicatorPoints(air,0).map(p=>p.x),[0,100,200]);
 assert.deepEqual(shotIndicatorPoints(air,(first.durationMs+100)/total.durationMs),[]);
 assert.deepEqual(shotIndicatorPoints(air,(first.durationMs+251)/total.durationMs).map(p=>p.x),[300,400,500]);
});
test('shellshock has one marker before splitting and all payloads afterward', () => {
 const split={...shot,weapon:'shellshock' as const,paths:[shot.path,shot.path,shot.path],splitIndex:1};
 assert.equal(shotIndicatorPoints(split,0).length,1);
 assert.equal(shotIndicatorPoints(split,.39).length,3);
});
