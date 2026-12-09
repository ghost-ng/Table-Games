/** Stable material damage layers shared by canvas and native rendering. No collision changes. */
export type DamageTone='cavity'|'soot'|'edge'|'timber'|'glass';
export type DamagePatch={tone:DamageTone;points:number[][];opacity:number};
type Cover={kind?:string;hp:number;maxHp:number;houseStyle?:number};
export function coverDamagePatches(cover:Cover):DamagePatch[]{
 const damage=Math.max(0,Math.min(1,1-cover.hp/Math.max(1,cover.maxHp)));
 if(!['building','house','tree'].includes(cover.kind??'')||damage<=0)return [];
 const out:DamagePatch[]=[];
 const add=(tone:DamageTone,points:number[][],opacity=tone==='edge'?.48:1)=>out.push({tone,points,opacity});
 const line=(tone:DamageTone,points:number[][],thickness=.009)=>{
  for(let i=1;i<points.length;i++){const [ax,ay]=points[i-1],[bx,by]=points[i];const length=Math.hypot(bx-ax,by-ay),nx=-(by-ay)/length*thickness,ny=(bx-ax)/length*thickness;
   add(tone,[[ax+nx,ay+ny],[bx+nx,by+ny],[bx-nx,by-ny],[ax-nx,ay-ny]]);}
 };
 if(cover.kind==='tree'){
  // Char follows branch direction; exposed pale wood sits inside split bark.
  add('soot',[[.43,.43],[.56,.48],[.61,.78],[.57,1],[.42,1],[.45,.71]],Math.min(.8,damage));
  line('cavity',[[.49,.99],[.53,.85],[.48,.73],[.54,.64]],.012);
  if(damage>.2){
   add('cavity',[[.2,.6],[.38,.54],[.52,.63],[.35,.68],[.12,.7]],.75);
   line('timber',[[.49,.72],[.36,.63],[.22,.62]],.015);
   add('edge',[[.21,.61],[.29,.6],[.24,.63],[.3,.64],[.21,.64]]);
  }
  if(damage>.45){
   add('soot',[[.5,.16],[.69,.3],[.59,.41],[.78,.52],[.57,.61],[.38,.45]],.6);
   line('timber',[[.5,.64],[.56,.49],[.71,.46]],.013);
   add('edge',[[.66,.45],[.72,.44],[.69,.47],[.74,.48],[.68,.49]]);
   add('timber',[[.47,.76],[.51,.79],[.5,.88],[.46,.94],[.49,.85]]);
  }
  if(damage>.7){
   add('cavity',[[.42,.23],[.51,.18],[.61,.32],[.53,.43],[.38,.39]],.8);
   line('timber',[[.5,.58],[.48,.41],[.53,.31]],.015);
   add('edge',[[.51,.3],[.54,.27],[.54,.33],[.57,.29],[.55,.36],[.5,.35]]);
  }
  return out;
 }
 const house=cover.kind==='house';
 // Thin branching fractures with chipped edges, rather than repeated lightning shapes.
 line('edge',[[.69,.73],[.62,.66],[.64,.58],[.56,.52],[.59,.43]],.014);
 line('cavity',[[.69,.73],[.62,.66],[.64,.58],[.56,.52],[.59,.43]],.006);
 line('cavity',[[.64,.58],[.75,.55],[.79,.48]],.004);
 if(damage>.2){
  const houseWindows=[[.15,.5,.16,.17],[.1,.54,.28,.2],[.31,.43,.38,.2],[.15,.44,.17,.14],[.12,.52,.22,.19],[.12,.47,.21,.26],[.2,.5,.6,.13],[.14,.47,.22,.22]];
  const [x,y,w,h]=house?houseWindows[(cover.houseStyle??0)%8]:[.17,.25,.13,.14];
  add('soot',[[x-.04,y-.03],[x+w+.06,y-.05],[x+w+.03,y+h+.05],[x-.06,y+h+.02]],.38);
  add('cavity',[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
  add('glass',[[x,y],[x+w*.6,y],[x+w*.22,y+h*.38],[x+w*.35,y+h*.7],[x,y+h*.46]],.85);
  add('glass',[[x+w,y+h],[x+w*.65,y+h],[x+w*.9,y+h*.42]],.6);
 }
 if(damage>.4){
  const cy=house?.7:.58;
  add('soot',[[.08,cy-.14],[.36,cy-.12],[.43,cy+.05],[.29,cy+.23],[.04,cy+.1]],.45);
  add('edge',[[.11,cy-.07],[.21,cy-.11],[.27,cy-.05],[.36,cy-.04],[.34,cy+.06],[.29,cy+.07],[.27,cy+.15],[.14,cy+.12],[.14,cy+.04],[.08,cy+.03]]);
  add('cavity',[[.14,cy-.04],[.22,cy-.08],[.28,cy-.02],[.32,cy-.02],[.3,cy+.05],[.25,cy+.05],[.24,cy+.11],[.16,cy+.09],[.17,cy+.01],[.12,cy+.01]]);
  line(house?'timber':'edge',[[.13,cy+.025],[.29,cy+.025]],.006);
  if(!house)line('cavity',[[.2,cy-.07],[.21,cy+.09]],.004);
 }
 if(damage>.65){
  if(house){
   // Missing roof tiles expose rafters inside the original solid silhouette.
   add('edge',[[.4,.17],[.52,.14],[.56,.2],[.68,.23],[.64,.31],[.52,.36],[.39,.29]]);
   add('cavity',[[.43,.2],[.52,.18],[.55,.24],[.64,.25],[.6,.3],[.52,.32],[.43,.27]]);
   line('timber',[[.45,.29],[.54,.18]],.009);line('timber',[[.51,.32],[.6,.23]],.009);
  }else{
   add('cavity',[[.53,.51],[.66,.51],[.66,.65],[.53,.65]]);
   add('glass',[[.53,.51],[.6,.51],[.56,.56],[.54,.59]],.75);
   line('edge',[[.81,.23],[.74,.34],[.8,.42],[.74,.49]],.013);
   line('cavity',[[.81,.23],[.74,.34],[.8,.42],[.74,.49]],.006);
  }
 }
 return out;
}
export function coverDamagePalette(light:string,dark:string,bark:string,retro:boolean){
 return {cavity:retro?'#171725':'#152024',soot:dark,edge:light,timber:retro?'#bc995f':'#b29a72',glass:retro?'#9cc9dd':'#83a8ae'};
}
export function coverDamageSlice(patches:DamagePatch[],y:number){
 return patches.flatMap(patch=>{
  const intersections:number[]=[];
  patch.points.forEach(([ax,ay],i)=>{const [bx,by]=patch.points[(i+1)%patch.points.length];if((ay<=y&&by>y)||(by<=y&&ay>y))intersections.push(ax+(y-ay)*(bx-ax)/(by-ay));});
  intersections.sort((a,b)=>a-b);
  return intersections.filter((_,i)=>i%2===0).map((left,i)=>({left,right:intersections[i*2+1],tone:patch.tone,opacity:patch.opacity}));
 });
}
