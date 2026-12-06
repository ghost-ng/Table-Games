import React from 'react';
import { View,Text } from 'react-native';
import { windDescription,type WindsockProps } from './Windsock.types';
export default function Windsock({wind,maxWind}:WindsockProps){
 const width=64,height=44,strength=Math.min(1,Math.abs(wind)/30),calm=Math.abs(wind)<.5;
 const length=calm?20:12+strength*14,rotation=calm?90:wind<0?180-(1-strength)*35:(1-strength)*35;
 return <View accessible accessibilityRole="image" accessibilityLabel={windDescription(wind,maxWind)} pointerEvents="none" style={{width,height}}>
  <View style={{position:'absolute',left:31,top:5,height:24,width:2,backgroundColor:'#bccbd5'}}/>
  <View style={{position:'absolute',left:27,top:28,width:10,height:3,borderRadius:5,backgroundColor:'#667d90'}}/>
  <View style={{position:'absolute',left:32,top:3,width:length,height:8,flexDirection:'row',alignItems:'center',transformOrigin:'left center',transform:[{rotate:`${rotation}deg`}]}}>{Array.from({length:5},(_,i)=><View key={i} style={{width:length/5,height:8-i*1.1,backgroundColor:i%2?'#fff0ce':'#f46e47'}}/>)}</View>
  <Text style={{position:'absolute',bottom:0,left:0,right:0,textAlign:'center',fontSize:11,lineHeight:13,fontWeight:'700',color:'#f1f5f9',textShadowColor:'#071426',textShadowOffset:{width:0,height:1},textShadowRadius:2}}>{calm?'CALM':`${wind>0?'→':'←'} ${Math.round(Math.abs(wind))}`}</Text>
 </View>;
}
