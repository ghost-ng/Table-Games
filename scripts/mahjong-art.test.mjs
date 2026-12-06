import assert from 'node:assert/strict';
import test from 'node:test';
import { readdir, stat, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
const root = new URL('../assets/mahjong/', import.meta.url);
const faces = [...['b', 'c', 'd'].flatMap(s => Array.from({length: 9}, (_,i) => s+(i+1))), 'we','ws','ww','wn','dr','dg','dw', ...Array.from({length:8},(_,i) => 'f'+(i+1)), 'j'];
test('Mahjong bundles all traditional and American faces as complete portrait assets', async () => {
  const actual = (await readdir(root)).filter(f => f.endsWith('.webp')).sort();
  assert.deepEqual(actual, faces.map(f => f+'.webp').sort());
  let total = 0;
  for (const face of faces) {
    const path = new URL(face+'.webp', root);
    const meta = await sharp(fileURLToPath(path)).metadata();
    assert.equal(meta.width,192,face); assert.equal(meta.height,256,face);
    assert.equal(meta.hasAlpha,true,face);
    const {data,info} = await sharp(fileURLToPath(path)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    let visible = 0;
    for (let y=0;y<info.height;y++) for(let x=0;x<info.width;x++) {
      const alpha=data[(y*info.width+x)*4+3];
      if(alpha>32) { visible++; assert.ok(x>1&&y>1&&x<info.width-2&&y<info.height-2, `${face} artwork clips at edge`); }
    }
    assert.ok(visible>400,`${face} missing illustration`);
    total += (await stat(path)).size;
    assert.match(await readFile(new URL('source/'+face+'.svg',root),'utf8'),/<svg/);
  }
  assert.ok(total<1024*1024,`Mahjong faces exceed offline budget: ${total}`);
});
test('Mahjong home thumbnail fills its 4:3 game card', async () => {
  const image = await sharp(fileURLToPath(new URL('../assets/games/mahjong.webp',import.meta.url))).metadata();
  assert.equal(image.width,640); assert.equal(image.height,480);
});