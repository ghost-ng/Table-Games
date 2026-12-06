import sharp from 'sharp';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
for(const scene of ["aurora","sunset","crystal","synthwave","arcade-aurora","arcade-sunset","arcade-crystal","arcade-synthwave","retro-aurora","retro-sunset","retro-crystal","retro-synthwave","realistic-aurora","realistic-sunset","realistic-forest","realistic-coast","realistic-alpine","space-lunar","space-gasgiant","space-volcanic"]){
 await sharp(join(root,'assets/artillery/source',scene+'.png')).resize({width:1280,withoutEnlargement:true}).webp({quality:84}).toFile(join(root,'assets/artillery',scene+'.webp'));
}
await sharp(join(root,'assets/artillery/source/cover.png')).resize(640,480,{fit:'cover'}).webp({quality:86}).toFile(join(root,'assets/games/crater-clash.webp'));
console.log('Built twenty scenery assets and Crater Clash card.');
