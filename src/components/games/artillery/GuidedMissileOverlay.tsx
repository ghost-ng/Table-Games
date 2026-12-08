import React,{useEffect,useRef,useState} from 'react';
import {Animated,Platform,View,Text} from 'react-native';
import type {GuidedVisual} from './useGuidedMissile';
export function GuidedMissileOverlay({guided,bounds,retro=false}:{guided?:GuidedVisual;bounds:{x:number;y:number;width:number;height:number};retro?:boolean}){
 const [size,setSize]=useState({width:1,height:1}),rise=useRef(new Animated.Value(0)).current;
 useEffect(()=>{if(guided?.phase==='ready'){rise.setValue(10);Animated.timing(rise,{toValue:0,duration:350,useNativeDriver:Platform.OS!=='web'}).start();}else rise.setValue(0);},[guided?.phase,rise]);
 if(!guided)return null;
 const x=(guided.x-bounds.x)/bounds.width*size.width,y=(guided.y-bounds.y)/bounds.height*size.height,scale=size.width/bounds.width,w=Math.max(7,10*scale),h=Math.max(19,28*scale);
 return <View pointerEvents="none" onLayout={e=>setSize({width:e.nativeEvent.layout.width,height:e.nativeEvent.layout.height})} style={{position:'absolute',inset:0,overflow:'hidden'}}>
 {(guided.trail??[]).slice(1).map((p,i)=>{const prev=guided.trail![i],dx=(p.x-prev.x)*scale,dy=(p.y-prev.y)*scale,len=Math.hypot(dx,dy);return <View key={i} style={{position:'absolute',left:(prev.x-bounds.x)*scale+dx/2-len/2,top:(prev.y-bounds.y)*scale+dy/2,width:len,height:2,backgroundColor:'#91efff',opacity:(i+1)/(guided.trail!.length)*.65,transform:[{rotate:`${Math.atan2(dy,dx)*180/Math.PI}deg`}]}}/>;})}
 {guided.interceptProgress===undefined?<Animated.View testID="guided-missile" accessibilityLabel={guided.phase==='flight'?'Guided missile in flight':guided.phase==='countdown'?`Guided missile launches in ${guided.countdown}`:'Guided missile ready'} style={{position:'absolute',left:x-w/2,top:y-h/2,width:w,height:h,transform:[{translateY:rise},{rotate:`${guided.heading*180/Math.PI+90}deg`}]}}>
 <View style={{position:'absolute',left:0,top:0,width:w,height:h,backgroundColor:'#e5edf2',borderWidth:1,borderColor:'#45566c',borderTopLeftRadius:retro?0:w/2,borderTopRightRadius:retro?0:w/2}}/>
 <View style={{position:'absolute',left:-w*.35,top:h*.65,width:w*1.7,height:h*.2,backgroundColor:'#4c8299'}}/>
 <View style={{position:'absolute',left:1,top:h*.3,width:w-2,height:3,backgroundColor:'#e46b46'}}/>
 {guided.phase==='flight'?<View style={{position:'absolute',top:h,left:w*.15,width:w*.7,height:h*.45,backgroundColor:'#ffca67',borderBottomLeftRadius:retro?0:w/2,borderBottomRightRadius:retro?0:w/2}}/>:null}
 </Animated.View>:<View testID="guided-intercept-flash" accessibilityLabel="Guided missile intercepted" style={{position:'absolute',left:x-22,top:y-22,width:44,height:44,borderRadius:22,borderWidth:3,borderColor:'#fff4bd',backgroundColor:'#ffbb55',opacity:1-guided.interceptProgress,transform:[{scale:.3+guided.interceptProgress*1.5}]}}/>}
 {guided.interceptor&&guided.interceptProgress===undefined?<View testID="guided-air-defense-interceptor" accessibilityLabel="Air defense interceptor" style={{position:'absolute',left:(guided.interceptor.x-bounds.x)*scale-4,top:(guided.interceptor.y-bounds.y)*scale-10,width:8,height:20,borderRadius:4,backgroundColor:'#e9ffff',borderColor:'#448a9b',borderWidth:1,transform:[{rotate:`${Math.atan2(guided.y-guided.interceptor.y,guided.x-guided.interceptor.x)*180/Math.PI+90}deg`}]}}><View style={{position:'absolute',top:19,left:1,width:4,height:12,borderRadius:3,backgroundColor:'#79eaff'}}/></View>:null}
 {guided.phase==='countdown'?<Text testID="guided-countdown" style={{position:'absolute',left:Math.max(0,Math.min(size.width-36,x-18)),top:Math.max(2,y-h/2-32),width:36,textAlign:'center',fontSize:26,lineHeight:30,fontWeight:'900',color:'#fff0a3',textShadowColor:'#102535',textShadowRadius:3}}>{guided.countdown}</Text>:null}
 </View>;
}
