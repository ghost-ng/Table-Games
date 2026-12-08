import React,{useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
export function LaunchCountdown({count,x,y,bounds,weapon}:{count?:number;x:number;y:number;bounds:{x:number;y:number;width:number;height:number};weapon:'guided'|'hellfire'}){
 const [size,setSize]=useState({width:0,height:0});
 if(count===undefined||count<=0)return null;
 const left=(x-bounds.x)/bounds.width*size.width-18,top=(y-bounds.y)/bounds.height*size.height-46;
 return <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={e=>setSize(e.nativeEvent.layout)}><Text testID={`${weapon}-countdown`} accessibilityLiveRegion="assertive" accessibilityLabel={`${weapon==='hellfire'?'Hellfire':'Guided missile'} launch in ${count}`} style={{position:'absolute',left:Math.max(0,Math.min(size.width-36,left)),top:Math.max(2,Math.min(size.height-32,top)),width:36,textAlign:'center',fontSize:26,lineHeight:30,fontWeight:'900',color:'#fff0a3',textShadowColor:'#102535',textShadowRadius:3}}>{count}</Text></View>;
}
