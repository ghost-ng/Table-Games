import type {ArtilleryWeapon} from '../../../engines/artillery';
export type FeedbackEvent = 'countdown'|'launch'|'fire'|'impact'|'move'|'shield'|'turn'|'win';
export interface FeedbackOptions {soundEnabled:boolean;hapticsEnabled:boolean;volume:number}
export interface FeedbackController {unlock:()=>void;play:(event:FeedbackEvent,weapon?:ArtilleryWeapon)=>void;hapticsAvailable:boolean;soundAvailable:boolean}
