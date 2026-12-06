/** Rules-facing types intentionally independent of the turn engine. */
export interface RuleMeld {kind:string;tiles:string[];concealed:boolean}
export interface WinInput {
 variant?:'hong-kong'|'american'; hand:string[]; melds:RuleMeld[]; flowers:string[];
 seatWind:string; roundWind:string; selfDraw:boolean; robbingKong?:boolean;
 kongReplacement?:boolean; lastTile?:boolean; minimumFaan?:number; winningTile?:string;
}
export interface WinResult {valid:boolean;points:number;name:string;details:string[]}
export const invalidWin = (reason:string):WinResult => ({valid:false,points:0,name:'Not a winning hand',details:[reason]});
export function tileCounts(tiles:string[]):Map<string,number>{
 const counts=new Map<string,number>(); for(const tile of tiles) counts.set(tile,(counts.get(tile)??0)+1); return counts;
}
