import assert from 'node:assert/strict';
import test from 'node:test';
import {alienFormation,alienFormationDescription,alienFormationFacets,alienFormationSlice,alienFormationSeamSlice} from './artillery-alien-formations';
test('planet surfaces also reskin existing Earth structures on a live scenery switch',()=>{
 for(const scenery of ['lunar','gasgiant','volcanic'] as const){
  for(const kind of ['tree','rock','boulder','mountain','house','building','bridge','tower','crystal','spire','basalt'] as const)assert.ok(alienFormation(scenery,kind));
  for(const kind of ['rubble','wreckage'] as const)assert.equal(alienFormation(scenery,kind),null);
 }
 for(const scenery of ['forest','coast','alpine','aurora','sunset','crystal','synthwave'] as const)for(const kind of ['tree','house','building','bridge','tower','crystal','spire','basalt'] as const)assert.equal(alienFormation(scenery,kind),null);
 assert.equal(alienFormationDescription('lunar',[]),'0 lunar crystal formations. ');
 assert.equal(alienFormationDescription('forest',[]),'');
});

test('alien formations use different structures with shared native facet coverage',()=>{
 const forms=['crystal','spire','basalt'] as const;
 assert.equal(new Set(forms.map(form=>JSON.stringify(alienFormationFacets(form)))).size,3);
 for(const form of forms){
  assert.equal(alienFormation('lunar',form)?.form,form);
  for(const y of [.2,.5,.8]){
   const spans=alienFormationSlice(form,y);assert.ok(spans.length>0);
   for(const span of spans)assert.ok(Number.isFinite(span.left)&&Number.isFinite(span.right)&&span.left<=span.right);
   for(const x of alienFormationSeamSlice(form,y))assert.ok(Number.isFinite(x)&&x>=0&&x<=1);
  }
 }
});
