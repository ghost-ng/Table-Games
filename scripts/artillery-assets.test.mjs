import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
test('twenty distinct themed artillery landscapes are distinct and fit the offline budget',async()=>{
 const hashes=new Set();let total=0;
 for(const name of ['aurora','sunset','crystal','synthwave','arcade-aurora','arcade-sunset','arcade-crystal','arcade-synthwave','retro-aurora','retro-sunset','retro-crystal','retro-synthwave','realistic-aurora','realistic-sunset','realistic-forest','realistic-coast','realistic-alpine','space-lunar','space-gasgiant','space-volcanic']){
  const bytes=await readFile(new URL(`assets/artillery/${name}.webp`,root));const meta=await sharp(bytes).metadata();
  assert.equal(meta.format,'webp');assert.equal(meta.width,1280);assert.ok(meta.height>=700);total+=bytes.length;
  hashes.add(createHash('sha256').update(bytes).digest('hex'));
  assert.ok((await readFile(new URL(`assets/artillery/source/${name}.png`,root))).length>0);
 }
 assert.equal(hashes.size,20);assert.ok(total<2*1024*1024);
});
test('Crater Clash home artwork uses the shared 4:3 card format',async()=>{
 const meta=await sharp(fileURLToPath(new URL('assets/games/crater-clash.webp',root))).metadata();assert.equal(meta.width,640);assert.equal(meta.height,480);
});

test('Digital Warfare includes five distinct lightweight tactical landscapes and vector sources',async()=>{
 const hashes=new Set();let total=0;
 for(const name of ['aurora','sunset','forest','coast','alpine']){
  const bytes=await readFile(new URL(`assets/artillery/digital-${name}.webp`,root));const meta=await sharp(bytes).metadata();
  assert.equal(meta.width,1280);assert.equal(meta.height,720);assert.equal(meta.format,'webp');total+=bytes.length;
  hashes.add(createHash('sha256').update(bytes).digest('hex'));
  assert.match(await readFile(new URL(`assets/artillery/source/digital-${name}.svg`,root),'utf8'),/<svg/);
 }
 assert.equal(hashes.size,5);assert.ok(total<400*1024);
});
