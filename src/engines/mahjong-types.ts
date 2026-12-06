export type Seat=0|1|2|3;
export type MahjongVariant='hong-kong'|'american';
export type TileFace=string;
export interface Tile {id:string;face:TileFace}
export interface Meld {kind:'chow'|'pung'|'kong'|'quint';tiles:Tile[];from:Seat|null;concealed:boolean}
export interface MahjongPlayer {name:string;controller:'human'|'ai';hand:Tile[];melds:Meld[];flowers:Tile[];score:number}
export type MahjongAction={type:'charleston-vote';accept:boolean}|{type:'courtesy-vote';count:number}|{type:'draw'|'pass'|'win'}|{type:'discard';tileId:string}|{type:'chow'|'pung'|'kong'|'quint'|'charleston';tileIds:string[]}|{type:'exchange-joker';tileId:string;targetSeat:Seat;meldIndex:number};
export interface Discard {tile:Tile;seat:Seat}
export interface MahjongResult {winner:Seat|null;points:number;name:string;details:string[]}
export interface MahjongState {variant:MahjongVariant;players:MahjongPlayer[];wall:Tile[];phase:'charleston-vote'|'courtesy-vote'|'charleston'|'draw'|'discard'|'claims'|'over';current:Seat;actor:Seat;dealer:Seat;round:number;revision:number;discards:Discard[];lastDiscard:Discard|null;claimResponses:{seat:Seat;action:MahjongAction}[];pendingKong:{seat:Seat;tile:Tile;meldIndex:number}|null;charlestonVotes:Record<number,number>;courtesyCounts:number[];charlestonStage:number;charlestonSelections:Record<number,string[]>;result:MahjongResult|null;lastDraw:string|null;kongReplacement:boolean;}
export interface MahjongObservation extends Omit<MahjongState,'wall'|'players'|'charlestonSelections'|'claimResponses'> {viewer:Seat;wallCount:number;players:(MahjongPlayer & {handCount:number})[]}
export interface MahjongConfig {variant:MahjongVariant;humanCount:number;names?:string[];dealer?:Seat;rng?:()=>number}
