import React from 'react';
import {Text,View} from 'react-native';
import {useTheme} from '../../../theme/ThemeProvider';
type Entry={id:number;name:string;score:number;color:string};
export function BattleScoreboard({entries,current}:{entries:Entry[];current:number}){
 const {theme}=useTheme();
 return <View pointerEvents="none" testID="battle-scoreboard" accessibilityLabel="Match scores: enemy health damage earns points with ground-shot distance bonuses; air strikes receive no bonus; only house damage subtracts points" style={{height:28,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,minWidth:0}}>
  <Text style={{fontSize:9,fontWeight:'800',color:theme.colors.textMuted}}>SCORE</Text>
  {entries.map(entry=><View key={entry.id} testID={`score-player-${entry.id}`} accessible accessibilityLabel={`${entry.name}: ${entry.score} points`} style={{height:28,flex:1,maxWidth:100,minWidth:0,alignItems:'center',justifyContent:'center',paddingHorizontal:3,borderRadius:5,borderWidth:1,borderColor:entry.id===current?entry.color:'#647787',backgroundColor:'#091a2be8'}}>
   <Text numberOfLines={1} style={{maxWidth:'100%',fontSize:9,lineHeight:10,color:'#e8f1f9'}}>{entry.name}</Text>
   <Text style={{fontSize:12,lineHeight:14,fontWeight:'900',fontVariant:['tabular-nums'],color:entry.score<0?'#ffb398':entry.color}}>{entry.score}</Text>
  </View>)}
 </View>;
}
