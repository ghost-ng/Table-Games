import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getOffscreenIndicators, type ProjectileIndicatorPoint, type ProjectileViewBounds } from '../../../utils/artillery-offscreen';

/** Edge arrows identify offscreen projectiles without covering the battlefield with labels. */
export function OffscreenProjectiles({ points, bounds }: { points: readonly ProjectileIndicatorPoint[]; bounds: ProjectileViewBounds }) {
 const indicators=getOffscreenIndicators(points,bounds);
 return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
  {indicators.map(marker=><Text key={marker.id} accessible accessibilityLabel={`${marker.label}, offscreen ${marker.direction}`} style={[styles.arrow,{left:`${marker.left}%`,top:`${marker.top}%`,color:marker.color??'#ffe4a6',transform:[{translateX:marker.left===0?2:marker.left===100?-18:-8},{translateY:marker.top===0?0:marker.top===100?-22:-11}]}]}>{marker.arrow}</Text>)}
 </View>;
}
const styles=StyleSheet.create({
 arrow:{position:'absolute',fontSize:20,fontWeight:'900',textShadowColor:'#081321',textShadowRadius:3,textShadowOffset:{width:0,height:1}},
});
