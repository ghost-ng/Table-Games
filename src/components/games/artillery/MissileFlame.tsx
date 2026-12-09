import React from 'react';
import {View} from 'react-native';
import {missileFlamePalette,type MissileStyle} from '../../../utils/artillery-missile-visuals';

/** A steady layered flame in local coordinates, pointing left behind a right-facing missile. */
export function MissileFlame({styleMode,length=20,width=8,left=0,top=0,rotation=0}:{styleMode:MissileStyle;length?:number;width?:number;left?:number;top?:number;rotation?:number}) {
 const colors=missileFlamePalette(styleMode);
 return <View testID="missile-exhaust" pointerEvents="none" style={{position:'absolute',left,top,width:length,height:width,transform:[{rotate:`${rotation}deg`}]}}>
 {[{fraction:1,color:colors.outer},{fraction:.68,color:colors.inner},{fraction:.35,color:colors.core}].map(({fraction,color})=>styleMode==='retro'?<View key={color} style={{position:'absolute',right:0,top:width*(1-fraction)/2,width:length*fraction,height:width*fraction,backgroundColor:color}}/>:<View key={color} style={{position:'absolute',right:0,top:width*(1-fraction)/2,width:0,height:0,borderTopWidth:width*fraction/2,borderBottomWidth:width*fraction/2,borderRightWidth:length*fraction,borderTopColor:'transparent',borderBottomColor:'transparent',borderRightColor:color}}/>)}
 </View>;
}
