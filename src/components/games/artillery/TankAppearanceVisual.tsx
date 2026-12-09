import React from 'react';
import { View } from 'react-native';
import { tankAppearancePalette, tankAppearanceProfile, type TankAppearanceId, type TankVisualStyle } from '../../../utils/artillery-tank-appearance';

export function TankAppearanceVisual({ appearance, color = '#6cf6d0', styleMode = 'cosmic', angle = 35, scale = 1 }: { appearance?: TankAppearanceId; color?: string; styleMode?: TankVisualStyle; angle?: number; scale?: number }) {
  const palette = tankAppearancePalette(color, styleMode);
  return <View pointerEvents="none" style={{ width: 64 * scale, height: 44 * scale }}>
    {tankAppearanceProfile(appearance).parts.map((part, index) => <View key={index} style={{ position: 'absolute', left: (32 + part.x) * scale, top: (32 + part.y) * scale, width: part.width * scale, height: part.height * scale, borderRadius: (styleMode === 'retro' ? 0 : part.radius ?? 0) * scale, backgroundColor: palette[part.tone], borderWidth: part.tone === 'body' || part.tone === 'track' ? scale * .8 : 0, borderColor: part.tone === 'track' ? color : palette.outline }}/>) }
    <View style={{ position: 'absolute', left: 32 * scale, top: 18.5 * scale, width: 26 * scale, height: 5 * scale, backgroundColor: styleMode === 'digital' ? palette.panel : color, borderColor: palette.outline, borderWidth: scale, borderRadius: styleMode === 'retro' ? 0 : 2 * scale, transformOrigin: 'left center', transform: [{ rotate: `${-angle}deg` }] }}/>
    {[-14,-7,0,7,14].map(x => <View key={x} style={{ position:'absolute',left:(31+x)*scale,top:34*scale,width:2*scale,height:2*scale,borderRadius:styleMode==='retro'?0:scale,backgroundColor:palette.panel }}/>) }
  </View>;
}
