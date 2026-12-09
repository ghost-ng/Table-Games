export function clampFloatingPanel(position:{x:number;y:number},bounds:{width:number;height:number},size:{width:number;height:number}){
 const maxX=Math.max(8,bounds.width-size.width-8),maxY=Math.max(8,bounds.height-size.height-8);
 return {x:Math.max(8,Math.min(maxX,position.x)),y:Math.max(8,Math.min(maxY,position.y))};
}

export function snapFloatingPanel(position:{x:number;y:number},bounds:{width:number;height:number},size:{width:number;height:number}){
 const clamped=clampFloatingPanel(position,bounds,size),maxX=Math.max(8,bounds.width-size.width-8),maxY=Math.max(8,bounds.height-size.height-8);
 const snap=(value:number,max:number)=>Math.min(value-8,max-value)>16?value:value-8<=max-value?8:max;
 return {x:snap(clamped.x,maxX),y:snap(clamped.y,maxY)};
}
