import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AMERICAN_CARD, getAmericanCardTargets } from '../../../data/mahjong-american-card';
import { useTheme } from '../../../theme/ThemeProvider';
import { MahjongText as ThemedText } from './MahjongText';
import { Button } from '../../ui/Button';
import { MahjongTile } from './MahjongTile';

export function MahjongGuide({variant,onClose}:{variant:'hong-kong'|'american';onClose:()=>void}) {
 const {theme}=useTheme();
 const american=variant==='american';
 return <View style={{flex:1,minHeight:0,backgroundColor:theme.colors.surface,borderRadius:12,padding:12}} accessibilityViewIsModal>
  <View style={styles.heading}><ThemedText variant="heading" style={{fontSize:20,flex:1}}>{american?'Table Games House Card':'Hong Kong Old Style'}</ThemedText><Button title="Close" onPress={onClose} variant="ghost" size="sm" /></View>
  <ScrollView style={{flex:1}} contentContainerStyle={{paddingBottom:24,gap:14}}>
   <ThemedText>{american?'An original, fixed house card for this app. It is not an NMJL annual card. Every winning hand must match one of the lines below.':'Build four sets and a pair. A set is a chow (three consecutive tiles in one suit), pung (three alike), or kong (four alike). This table uses a 3-faan minimum.'}</ThemedText>
   <ThemedText variant="label">{american?'152 tiles · 8 flowers · 8 jokers':'144 tiles · flowers are exposed and replaced, without scoring'}</ThemedText>
   <ThemedText>{american?'Start with a three-pass Charleston: right, across, then left. Select three non-jokers for each pass. If every seat agrees, pass again: left, across, right. Finally, opposite seats may offer 0–3 courtesy tiles; each pair exchanges the smaller offered count. House passing: choose every passed tile from your own rack. Blind passing is not supported; this is not the full NMJL Charleston.':'Draw a tile and discard one. You may claim the previous player’s discard for a chow, or any player’s discard for a pung or kong. A winning claim takes priority; pung and kong take priority over chow.'}</ThemedText>
   <ThemedText>{american?'After passing, East discards first. Draw and discard on your turn. A discard can complete an exposed pung, kong or quint, or win the hand. Singles and pairs cannot use jokers; they may take a discard only to win. Concealed card lines cannot expose sets before winning.':'Declare a kong with the offered button to draw a replacement tile. A concealed kong stays hidden; an added kong gives other players the chance to claim a win. Seat wind and round wind can earn faan.'}</ThemedText>
   {american?<>
    <ThemedText>Jokers represent identical tiles in groups of three or more. On your turn, exchange a matching natural tile for a joker in an exposed set. All flower designs count as the same flower. Red dragon matches Characters, green matches Bamboo, and white matches Dots.</ThemedText>
    {AMERICAN_CARD.map(line=>{
     const target=getAmericanCardTargets().find(t=>t.lineId===line.id);
     return <View key={line.id} style={[styles.card,{backgroundColor:theme.colors.surfaceRaised,borderColor:theme.colors.border}]}>
      <ThemedText variant="label" style={{fontSize:17,fontWeight:'700'}}>{line.name} · {line.points} points</ThemedText>
      <ThemedText variant="caption">{line.concealed?'CONCEALED':'EXPOSED ALLOWED'}{line.singlesPairs?' · NO JOKERS':''}</ThemedText>
      <ThemedText>{line.description}</ThemedText>
      <ThemedText variant="caption">One valid pattern; suits and ranks vary as described.</ThemedText>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{target?.groups.map((group,i)=><View key={i} style={{flexDirection:'row',gap:1}}>{group.map((face,j)=><MahjongTile key={j} face={group.length>4&&j>=4?'j':face} width={22} />)}</View>)}</View>
     </View>;
    })}
   </>:<>
    <ThemedText variant="label">Scoring at this table</ThemedText>
    <ThemedText>1 faan each: all chows, closed hand, each dragon pung, seat-wind pung, round-wind pung, terminals and honors, self-draw, robbing an added kong, kong-replacement win, and last-wall-tile self-draw.</ThemedText>
    <ThemedText>3 faan: mixed one suit, all pungs, little three dragons. 5 faan: big three dragons. 7 faan: pure one suit.</ThemedText>
    <ThemedText>10-faan limits: thirteen orphans, all honors, all terminals, big/little four winds, four kongs, four concealed pungs (no kongs), and nine gates. The result panel lists the patterns your hand earned.</ThemedText>
    <ThemedText>Discard-win payment for 3–10 faan: 32, 64, 96, 128, 192, 256, 384, 512 points. Only the discarder pays. For self-draw, each opponent pays half that amount.</ThemedText>
    <ThemedText>This is the Table Games Hong Kong Old Style profile: 3 faan minimum, capped at 10. Flowers are decorative. Seven pairs, bonus flower scoring and robbery of a concealed kong are not included.</ThemedText>
   </>}
   <ThemedText variant="label">Shared-device play</ThemedText>
   <ThemedText>With two or more humans, pass the device when prompted and let the named player reveal their own rack. Claims are reviewed privately, including passes. AI seats use only their own hand and public information. Read the public discards and exposed sets to plan your next move.</ThemedText>
   <ThemedText variant="caption">Tile art is original. Bamboo 1 is the bird; WD is white dragon (also called Soap in American play). B = Bamboo, C = Characters, D = Dots.</ThemedText>
  </ScrollView>
 </View>;
}
const styles=StyleSheet.create({heading:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:12},card:{padding:12,borderRadius:10,borderWidth:1,gap:8}});
