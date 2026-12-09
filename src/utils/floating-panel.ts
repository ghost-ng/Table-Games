export function clampFloatingPanel(position:{x:number;y:number},bounds:{width:number;height:number},size:{width:number;height:number}){
 const maxX=Math.max(8,bounds.width-size.width-8),maxY=Math.max(8,bounds.height-size.height-8);
 return {x:Math.max(8,Math.min(maxX,position.x)),y:Math.max(Math.min(64,maxY),Math.min(maxY,position.y))};
}
