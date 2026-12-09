import type { ArtilleryBoardProps, BoardObstacle } from '../components/games/artillery/ArtilleryBoard.types';

/** Surface treatment only: the obstacle's engine polygon and material stay unchanged. */
export function alienFormation(scenery:ArtilleryBoardProps['scenery'],kind:BoardObstacle['kind']) {
 if(!['tree','rock','boulder','mountain','house','building','bridge','tower','crystal','spire','basalt'].includes(kind??'rock'))return null;
 const palettes={
  lunar:{name:'lunar crystal formations',base:'#9ba6bc',light:'#e5f3ff',dark:'#475871',seam:'#c5e7ff'},
  gasgiant:{name:'luminous alien growths',base:'#427b81',light:'#acf4ce',dark:'#24475f',seam:'#8bffd5'},
  volcanic:{name:'basalt alien formations',base:'#393544',light:'#706079',dark:'#1c1c2c',seam:'#ff9855'},
 };
 const palette=palettes[scenery as keyof typeof palettes];
 if(!palette)return null;
 const form=kind==='spire'?'spire':kind==='basalt'?'basalt':kind==='crystal'?'crystal':scenery==='gasgiant'?'spire':scenery==='volcanic'?'basalt':'crystal';
 return {...palette,form} as typeof palette & {form:'crystal'|'spire'|'basalt'};
}
export function alienFormationDescription(scenery:ArtilleryBoardProps['scenery'],obstacles:BoardObstacle[]=[]){
 const profile=alienFormation(scenery,'tree');
 return profile?`${obstacles.filter(o=>o.hp>0&&alienFormation(scenery,o.kind)).length} ${profile.name}. `:'';
}

export type FormationPoint = [number,number];
export type FormationFacet = {points:FormationPoint[];tone:'light'|'dark'|'base'|'seam'};
/** Deliberately different construction: prismatic shards, stratified monolith, stepped columns. */
export function alienFormationFacets(form:'crystal'|'spire'|'basalt'):FormationFacet[] {
 if(form==='crystal')return [
  {tone:'light',points:[[.17,.29],[.25,.42],[.34,1],[.13,1],[.06,.48]]},
  {tone:'dark',points:[[.17,.29],[.34,.42],[.43,1],[.34,1],[.25,.42]]},
  {tone:'light',points:[[.55,0],[.59,.18],[.57,1],[.35,1],[.4,.22]]},
  {tone:'dark',points:[[.55,0],[.68,.22],[.68,1],[.57,1],[.59,.18]]},
  {tone:'light',points:[[.91,.27],[.9,.46],[.85,1],[.67,1],[.71,.53]]},
  {tone:'dark',points:[[.91,.27],[.98,.51],[.99,1],[.85,1],[.9,.46]]},
 ];
 if(form==='basalt')return [
  ...[[0,.12,.25,.58,.51,.55],[.25,.39,.52,.25,.17,.22],[.52,.68,.82,.06,0,.07],[.82,.93,1,.4,.35,.42]].flatMap(([left,peak,right,ly,py,ry]):FormationFacet[]=>[
   {tone:'light',points:[[left,ly],[peak,py],[peak,1],[left,1]]},
   {tone:'dark',points:[[peak,py],[right,ry],[right,1],[peak,1]]},
   {tone:'base',points:[[left,ly],[peak,py],[right,ry],[peak,py+.08]]},
  ]),
 ]; return [
  {tone:'light',points:[[.86,0],[.61,.24],[.48,.6],[.24,1],[.42,1],[.64,.55],[.8,.18]]},
  {tone:'dark',points:[[.86,0],[.69,.35],[.64,.72],[.66,1],[1,1],[.94,.52]]},
  ...[.18,.33,.49,.66,.82].map((y,i):FormationFacet=>({tone:i%2?'seam':'dark',points:[[0,y],[.34,y+.04],[.66,y-.025],[1,y+.015],[1,y+.045],[.66,y+.01],[.34,y+.075],[0,y+.035]]})),
 ];
}
export function alienFormationSeams(form:'crystal'|'spire'|'basalt'):FormationPoint[][] {
 if(form==='crystal')return [[[.17,.29],[.25,.42],[.34,.98]],[[.55,.02],[.59,.18],[.57,.98]],[[.91,.27],[.9,.46],[.85,.98]]];
 if(form==='spire')return [[[.72,.12],[.64,.3],[.67,.37]],[[.51,.56],[.48,.68],[.37,.77]]];
 return [.24,.49,.74].map(x=>[[x,.12],[x,.38],[x-.035,.42],[x-.035,.7],[x+.02,.74],[x+.02,1]]);
}
/** Horizontal material spans let the native fallback reproduce the same facets as canvas. */
export function alienFormationSlice(form:'crystal'|'spire'|'basalt',y:number) {
 return alienFormationFacets(form).flatMap(facet=>{
  const intersections:number[]=[];
  facet.points.forEach(([ax,ay],i)=>{const [bx,by]=facet.points[(i+1)%facet.points.length];if((ay<=y&&by>y)||(by<=y&&ay>y))intersections.push(ax+(y-ay)*(bx-ax)/(by-ay));});
  intersections.sort((a,b)=>a-b);
  return intersections.filter((_,i)=>i%2===0).map((left,i)=>({left,right:intersections[i*2+1],tone:facet.tone}));
 });
}
export function alienFormationSeamSlice(form:'crystal'|'spire'|'basalt',y:number) {
 return alienFormationSeams(form).flatMap(points=>points.slice(1).flatMap(([bx,by],i)=>{const [ax,ay]=points[i];return (ay<=y&&by>y)||(by<=y&&ay>y)?[ax+(y-ay)*(bx-ax)/(by-ay)]:[];}));
}
