import type {ArtilleryWeapon} from '../../../engines/artillery';
export type FeedbackEvent = 'countdown'|'launch'|'fire'|'impact'|'move'|'shield'|'turn'|'win'|'bounce'|'burrow'|'debris'|'woodbreak'|'shielddown'|'electrical'|'drone'|'missile'|'interceptor'|'intercept'|'crash'|'split'|'fuse'|'moon'|'flight'|'aim'|'wind';
export interface FeedbackOptions {soundEnabled:boolean;hapticsEnabled:boolean;volume:number;paused?:boolean}
export interface FeedbackController {unlock:()=>void;play:(event:FeedbackEvent,weapon?:ArtilleryWeapon)=>void;hapticsAvailable:boolean;soundAvailable:boolean}
