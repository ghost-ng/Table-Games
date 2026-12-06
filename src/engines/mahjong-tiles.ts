import type {MahjongVariant,Tile,TileFace} from './mahjong-types';
export const WINDS=['we','ws','ww','wn'] as const;
export const BASE_FACES=[...['b','c','d'].flatMap(s=>Array.from({length:9},(_,i)=>`${s}${i+1}`)),...WINDS,'dr','dg','dw'];
export const isFlower=(face:TileFace)=>/^f[1-8]$/.test(face);
export const isSuited=(face:TileFace)=>/^[bcd][1-9]$/.test(face);
export function createMahjongTiles(variant:MahjongVariant):Tile[]{const faces=BASE_FACES.flatMap(f=>Array(4).fill(f) as string[]);faces.push(...Array.from({length:8},(_,i)=>`f${i+1}`));if(variant==='american')faces.push(...Array(8).fill('j'));return faces.map((face,i)=>({id:`tile-${i}`,face}));}
export function shuffleTiles(tiles:Tile[],rng:()=>number=Math.random):Tile[]{const a=tiles.slice();for(let i=a.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor(rng()*(i+1))));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function sortMahjongTiles(tiles:Tile[]):Tile[]{const order=[...BASE_FACES,...Array.from({length:8},(_,i)=>`f${i+1}`),'j'];return tiles.slice().sort((a,b)=>order.indexOf(a.face)-order.indexOf(b.face)||a.id.localeCompare(b.id));}
