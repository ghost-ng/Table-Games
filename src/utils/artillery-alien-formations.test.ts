import assert from 'node:assert/strict';
import test from 'node:test';
import {alienFormation,alienFormationDescription} from './artillery-alien-formations';
test('planet surfaces also reskin existing Earth structures on a live scenery switch',()=>{
 for(const scenery of ['lunar','gasgiant','volcanic'] as const){
  for(const kind of ['tree','rock','boulder','mountain','house','building','bridge','tower'] as const)assert.ok(alienFormation(scenery,kind));
  for(const kind of ['rubble','wreckage'] as const)assert.equal(alienFormation(scenery,kind),null);
 }
 for(const scenery of ['forest','coast','alpine','aurora','sunset','crystal','synthwave'] as const)for(const kind of ['tree','house','building','bridge','tower'] as const)assert.equal(alienFormation(scenery,kind),null);
 assert.equal(alienFormationDescription('lunar',[]),'0 lunar crystal formations. ');
 assert.equal(alienFormationDescription('forest',[]),'');
});
