import type { ArtilleryBoardProps, BoardObstacle } from '../components/games/artillery/ArtilleryBoard.types';

/** Surface treatment only: the obstacle's engine polygon and material stay unchanged. */
export function alienFormation(scenery:ArtilleryBoardProps['scenery'],kind:BoardObstacle['kind']) {
 if(!['tree','rock','boulder','mountain','house','building','bridge','tower'].includes(kind??'rock'))return null;
 const palettes={
  lunar:{name:'lunar crystal formations',base:'#9ba6bc',light:'#e5f3ff',dark:'#475871',seam:'#c5e7ff'},
  gasgiant:{name:'luminous alien growths',base:'#427b81',light:'#acf4ce',dark:'#24475f',seam:'#8bffd5'},
  volcanic:{name:'basalt alien formations',base:'#393544',light:'#706079',dark:'#1c1c2c',seam:'#ff9855'},
 };
 return palettes[scenery as keyof typeof palettes]??null;
}
export function alienFormationDescription(scenery:ArtilleryBoardProps['scenery'],obstacles:BoardObstacle[]=[]){
 const profile=alienFormation(scenery,'tree');
 return profile?`${obstacles.filter(o=>o.hp>0&&alienFormation(scenery,o.kind)).length} ${profile.name}. `:'';
}
