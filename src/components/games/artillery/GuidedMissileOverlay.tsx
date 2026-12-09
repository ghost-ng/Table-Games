import { MissileFlame } from './MissileFlame';
import type { MissileStyle } from '../../../utils/artillery-missile-visuals';
import {LaunchCountdown} from './LaunchCountdown';
import React,{useEffect,useRef,useState} from 'react';
import {Animated,Platform,View,Text} from 'react-native';
import type {GuidedVisual} from './useGuidedMissile';
export function GuidedMissileOverlay({guided,bounds,retro=false,styleMode='cosmic',reducedMotion=false}:{guided?:GuidedVisual;bounds:{x:number;y:number;width:number;height:number};retro?:boolean;styleMode?:MissileStyle;reducedMotion?:boolean}){
 const [size,setSize]=useState({width:1,height:1}),rise=useRef(new Animated.Value(0)).current;
 useEffect(()=>{if(guided?.phase==='ready'&&!reducedMotion){rise.setValue(10);Animated.timing(rise,{toValue:0,duration:350,useNativeDriver:Platform.OS!=='web'}).start();}else rise.setValue(0);},[guided?.phase,rise,reducedMotion]);
 if(!guided)return null;
 const x=(guided.x-bounds.x)/bounds.width*size.width,y=(guided.y-bounds.y)/bounds.height*size.height,scale=size.width/bounds.width,w=Math.max(7,10*scale),h=Math.max(19,28*scale);
 return <View pointerEvents="none" onLayout={e=>setSize({width:e.nativeEvent.layout.width,height:e.nativeEvent.layout.height})} style={{position:'absolute',inset:0,overflow:'hidden'}}>
 {(guided.trail??[]).slice(1).map((p,i)=>{const prev=guided.trail![i],dx=(p.x-prev.x)*scale,dy=(p.y-prev.y)*scale,len=Math.hypot(dx,dy);return <View key={i} style={{position:'absolute',left:(prev.x-bounds.x)*scale+dx/2-len/2,top:(prev.y-bounds.y)*scale+dy/2,width:len,height:2,backgroundColor:'#91efff',opacity:(i+1)/(guided.trail!.length)*.65,transform:[{rotate:`${Math.atan2(dy,dx)*180/Math.PI}deg`}]}}/>;})}
 {guided.interceptProgress===undefined?<Animated.View testID="guided-missile" accessibilityLabel={guided.phase==='flight'?'Guided missile in flight':guided.phase==='countdown'?`Guided missile launches in ${guided.countdown}`:'Guided missile ready'} style={{position:'absolute',left:x-w/2,top:y-h/2,width:w,height:h,transform:[{translateY:rise},{rotate:`${guided.heading*180/Math.PI+90}deg`}]}}>
 <View style={{position:'absolute',left:0,top:0,width:w,height:h,backgroundColor:'#e5edf2',borderWidth:1,borderColor:'#45566c',borderTopLeftRadius:retro?0:w/2,borderTopRightRadius:retro?0:w/2}}/>
 <View style={{position:'absolute',left:-w*.35,top:h*.65,width:w*1.7,height:h*.2,backgroundColor:'#4c8299'}}/>
 <View style={{position:'absolute',left:1,top:h*.3,width:w-2,height:3,backgroundColor:'#e46b46'}}/>
 {guided.phase==='flight'?<MissileFlame styleMode={styleMode} length={h*.7} width={w*.9} left={w/2-h*.35} top={h+h*.35-w*.45} rotation={-90}/>:null}
 </Animated.View>:<View testID="guided-intercept-flash" accessibilityLabel="Guided missile intercepted" style={{position:'absolute',left:x-22,top:y-22,width:44,height:44,borderRadius:22,borderWidth:3,borderColor:'#fff4bd',backgroundColor:'#ffbb55',opacity:1-guided.interceptProgress,transform:[{scale:.3+guided.interceptProgress*1.5}]}}/>}
 {guided.interceptor&&guided.interceptProgress===undefined?<View testID="guided-air-defense-interceptor" accessibilityLabel="Air defense interceptor" style={{position:'absolute',left:(guided.interceptor.x-bounds.x)*scale-4,top:(guided.interceptor.y-bounds.y)*scale-10,width:8,height:20,borderRadius:4,backgroundColor:'#e9ffff',borderColor:'#448a9b',borderWidth:1,transform:[{rotate:`${(guided.interceptorHeading??Math.atan2(guided.y-guided.interceptor.y,guided.x-guided.interceptor.x))*180/Math.PI+90}deg`}]}}><MissileFlame styleMode={styleMode} length={20} width={8} left={-6} top={26} rotation={-90}/></View>:null}
 {guided.interceptorWarning?<Text testID="guided-interceptor-warning" accessibilityLiveRegion="assertive" style={{position:'absolute',left:Math.max(4,Math.min(size.width-172,x-84)),top:Math.max(4,Math.min(size.height-28,y-48)),width:168,padding:4,borderRadius:4,backgroundColor:'#30230ded',color:'#ffdc89',borderWidth:1,borderColor:'#ffbd55',fontSize:10,fontWeight:'800',textAlign:'center'}}>INTERCEPTOR INCOMING</Text>:null}
 {guided.phase==='countdown'?<LaunchCountdown count={guided.countdown} x={guided.x} y={guided.y} bounds={bounds} weapon='guided'/>:null}
 </View>;
}
