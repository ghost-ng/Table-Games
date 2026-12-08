import React, { memo } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { ThemedText } from '../../ui/ThemedText';
import { useTheme } from '../../../theme/ThemeProvider';
import { useWebFocusRing } from '../../../utils/useWebFocusRing';
import { MAHJONG_FACES } from './assets';

const HONORS: Record<string,string> = {we:'East wind',ws:'South wind',ww:'West wind',wn:'North wind',dr:'Red dragon',dg:'Green dragon',dw:'White dragon',j:'Joker'};
const FLOWERS = ['Plum flower','Orchid flower','Chrysanthemum flower','Bamboo flower','Spring','Summer','Autumn','Winter'];
export function tileName(face:string):string {
 if(HONORS[face]) return HONORS[face];
 if(face==='f') return 'Flower';
 if(face[0]==='f') return FLOWERS[Number(face.slice(1))-1] ?? 'Flower';
 const suit:Record<string,string>={b:'Bamboo',c:'Characters',d:'Dots'};
 return `${face.slice(1)} ${suit[face[0]] ?? 'tile'}`;
}
export function shortTileName(face:string):string {
 if(face[0]==='w') return face.slice(1).toUpperCase();
 if(face==='j') return 'J';
 if(face==='dr') return 'RD';
 if(face==='dg') return 'GD';
 if(face==='dw') return 'WD';
 if(face[0]==='f') return `F${face.slice(1)}`;
 return `${face.slice(1)}${face[0].toUpperCase()}`;
}
interface Props { face?:string; width?:number; selected?:boolean; disabled?:boolean; onPress?:()=>void; label?:string; testID?:string }
/** Mahjong faces are rectangular and opaque. Concealed tiles never receive a face image or name. */
export const MahjongTile = memo(function MahjongTile({face,width=48,selected=false,disabled=false,onPress,label,testID}:Props){
 const {theme,themeName}=useTheme();
 const focus=useWebFocusRing(theme.colors.focus);
 const back={modern:'#286A80',retro:'#47765E',arcade:'#214D68',digital:'#294552'}[themeName];
 const height=Math.round(width*1.34);
 const body=(
  <View style={[styles.tile,{width,height,borderColor:selected?theme.colors.focus:face?'#B9AC8E':back,backgroundColor:face?'#FFF9EC':back,transform:[{translateY:selected?-3:0}]}]}>
   {face ? <>
    <ThemedText aria-hidden accessible={false} style={[styles.index,{fontSize:Math.max(8,Math.min(13,width*.27)),color:face[0]==='b'||face==='dg'?'#17694F':face[0]==='c'||face==='dr'?'#AD2D37':'#1F5267'}]}>{shortTileName(face)}</ThemedText>
    <Image source={MAHJONG_FACES[face==='f'?'f1':face]} resizeMode="contain" accessible={false} aria-hidden style={{width:'87%',height:'82%',marginTop:height*.08}} />
   </> : <View style={{width:'68%',height:'75%',borderWidth:1,borderColor:'#AEC6B3',borderRadius:3,alignItems:'center',justifyContent:'center'}}><View style={{width:width*.25,height:width*.25,borderWidth:1,borderColor:'#AEC6B3',transform:[{rotate:'45deg'}]}} /></View>}
   <View pointerEvents="none" aria-hidden style={[styles.edge,{backgroundColor:face?'#CDBF9D':'#153E49'}]} />
  </View>
 );
 const accessibleName=label ?? (face?tileName(face):'Concealed tile');
 if(!onPress) return <View testID={testID} accessibilityRole="image" accessibilityLabel={accessibleName} style={{width,height}}>{body}</View>;
 return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibleName} accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress} onFocus={focus.onFocus} onBlur={focus.onBlur} style={[{minWidth:44,minHeight:44,borderRadius:6},focus.style]}>{body}</Pressable>;
});
const styles=StyleSheet.create({
 tile:{borderRadius:6,borderWidth:2,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 index:{position:'absolute',left:3,top:0,fontWeight:'800',zIndex:1,fontFamily:'Inter'},
 edge:{position:'absolute',bottom:0,left:0,right:0,height:3},
});
