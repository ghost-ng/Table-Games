import {useCallback,useRef} from 'react';
import {haptics} from '../../../utils/haptics';
import type {FeedbackController,FeedbackEvent,FeedbackOptions} from './useArtilleryFeedback.types';
export function useArtilleryFeedback(options:FeedbackOptions):FeedbackController {
 const settings=useRef(options);settings.current=options;
 const play=useCallback((event:FeedbackEvent)=>{if(settings.current.paused||!settings.current.hapticsEnabled||!['fire','impact','move','shield','shielddown','intercept','win','countdown','launch'].includes(event))return;const effect=event==='win'?haptics.success:event==='impact'?haptics.heavy:event==='move'?haptics.light:haptics.medium;void effect().catch(()=>{});},[]);
 const unlock=useCallback(()=>{},[]);
 return {unlock,play,hapticsAvailable:true,soundAvailable:false};
}
