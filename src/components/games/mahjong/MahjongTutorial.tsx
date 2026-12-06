import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from '../../../theme/ThemeProvider';
import { useWebFocusRing } from '../../../utils/useWebFocusRing';
import { MahjongText } from './MahjongText';
import { MahjongTile } from './MahjongTile';

type Variant='hong-kong'|'american';
interface Example {label:string;groups:string[][]}
interface Step {title:string;paragraphs:string[];example?:Example;tip?:string;quiz?:{question:string;choices:string[];correct:number;explanation:string}}
const HK_STEPS:Step[]=[
 {title:'Meet your tiles',paragraphs:[
  'Four seats share the table. Choose 1–4 human players; AI fills the remaining seats. Each player keeps their own rack hidden.',
  'The three suits are Bamboo, Characters and Dots, numbered 1–9. Winds and dragons are honor tiles. There are four of each regular tile. Bamboo 1 is the bird.'
 ],example:{label:'Bamboo 1 · Characters 5 · Dots 9 · East · Red dragon',groups:[['b1'],['c5'],['d9'],['we'],['dr']]},tip:'This is the Hong Kong Old Style table, with 144 tiles including eight flowers. There are no jokers.'},
 {title:'Draw, choose, discard',paragraphs:[
  'East begins with an extra tile and discards first. On your turn, draw one tile, then choose a tile to discard. Tap a tile to select it and use Discard to confirm.',
  'Keep tiles that can work together. A pair may become three alike; nearby numbers in one suit may become a sequence. Other players can see every discard.'
 ],example:{label:'These Bamboo tiles are one tile away from a sequence.',groups:[['b3','b4']]},quiz:{question:'Which tile completes this sequence?',choices:['Bamboo 5','Characters 5','East wind'],correct:0,explanation:'A sequence must use three consecutive numbers in the same suit. Bamboo 2 would also complete this example.'}},
 {title:'Build four sets and a pair',paragraphs:[
  'A chow is three consecutive numbers in one suit. A pung is three identical tiles. A kong is four identical tiles, declared as a set. Your pair is two identical tiles.',
  'The usual winning shape has four sets and one pair. A kong counts as one set and receives a replacement tile, so your hand, including its declared sets, can contain more than fourteen physical tiles.'
 ],example:{label:'Four sets + a pair: two chows, two pungs, then East pair.',groups:[['b1','b2','b3'],['b4','b5','b6'],['b7','b7','b7'],['dr','dr','dr'],['we','we']]},tip:'A complete shape must also reach the scoring minimum. This table includes Thirteen Orphans as a special winning shape; seven pairs is not a winning hand here.'},
 {title:'Know when you can claim',paragraphs:[
  'After a discard, eligible players can claim it. A chow may take only the previous player’s discard. A pung or kong may take any player’s latest discard.',
  'A winning claim beats every set claim. Pung and kong beat chow. If competing claims have equal priority, the nearest player in turn order gets the tile.',
  'After a chow or pung, discard without drawing. A declared kong receives a replacement. Adding a fourth tile to an exposed pung gives opponents a chance to win by robbing that kong.'
 ],quiz:{question:'One player calls chow; another can win. Which claim wins?',choices:['Chow','The winning hand','Whoever taps first'],correct:1,explanation:'The winning hand takes priority. The app resolves claims by the rules, not tapping speed.'},tip:'A concealed kong stays hidden. This house profile does not allow robbing a concealed kong.'},
 {title:'Reach at least three faan',paragraphs:[
  'Faan measure the patterns in your winning hand. This table requires at least 3 faan and caps the total at 10. Four sets and a pair alone are not always enough.',
  'All pungs earns 3 faan. One suit plus honors earns 3; a pure single suit earns 7. Dragon pungs, seat/round-wind pungs and self-draw can add faan. The result explains the patterns you earned.',
  'Flowers are exposed and replaced automatically. In this app’s profile they add no faan. A discard winner is paid by the discarder; a self-draw winner is paid by all three opponents.'
 ],example:{label:'All pungs supplies the minimum before any additional bonuses.',groups:[['b2','b2','b2'],['c4','c4','c4'],['d6','d6','d6'],['dr','dr','dr'],['we','we']]},tip:'The Rules panel lists the full scoring profile and payment table. Four Concealed Pungs requires four concealed triplets with no kongs.'},
 {title:'Your first hand',paragraphs:[
  'Choose a plan: collect pungs, or favor one suit plus honors. Watch the public discards before deciding what to keep. The app offers only available actions.',
  'When the Mahjong! button becomes available, use it to claim your hand. If nobody wins before the wall runs out, the hand ends in a draw. Start the next round to keep the scores going.',
  'With multiple humans on one device, pass the device at the privacy screen. The named player reveals their rack. AI seats see their own tiles and public information only.'
 ],tip:'Ready to try it? Finish returns you to the table. You can reopen this tutorial or the Rules panel whenever you need a reminder.'}
];
const AMERICAN_STEPS:Step[]=[
 {title:'Start with the house card',paragraphs:[
  'American Mahjong here uses an original, fixed Table Games house card. It is not an NMJL annual card. Your goal is to match one of its nine pattern families exactly.',
  'Four seats always play. Choose 1–4 humans and AI fills the other seats. The set has 152 tiles: the regular suits and honors, eight interchangeable flowers and eight jokers.'
 ],example:{label:'Garden Gate: flower pair + four consecutive pungs in one suit.',groups:[['f1','f2'],['b1','b1','b1'],['b2','b2','b2'],['b3','b3','b3'],['b4','b4','b4']]},tip:'Open Rules to see every pattern, its value, and whether exposures are allowed. Pattern descriptions explain how suits and numbers may vary.'},
 {title:'Pass tiles in the Charleston',paragraphs:[
  'Before ordinary turns, select three unwanted non-jokers and pass them right, then across, then left. Each pass exchanges three tiles with another seat.',
  'A second Charleston happens only if every seat agrees: left, across, then right. You may decline that optional round when you like your rack.',
  'Finally, offer 0–3 courtesy tiles to the player opposite you. Both players exchange the smaller of their two offers. Choose every passed tile from your own rack; blind passing is not supported in this house version.'
 ],example:{label:'Select three non-jokers to pass; jokers stay in your rack.',groups:[['c2','d8','wn'],['j']]},tip:'East may declare an already complete starting hand before passing. Otherwise, after the Charleston East discards first.'},
 {title:'Draw and follow a pattern',paragraphs:[
  'On your turn, draw one tile and discard one. Tap a tile, then confirm Discard. Keep checking the card: being close to a specific line is more useful than collecting unrelated sets.',
  'Every winning hand has exactly fourteen tiles, including exposures. Flowers stay in your rack as ordinary card tiles. American kongs and quints are card groups; they do not receive replacement tiles.'
 ],example:{label:'A pair, pung, kong and quint contain 2, 3, 4 and 5 tiles.',groups:[['f1','f2'],['b3','b3','b3'],['dg','dg','dg','dg'],['c5','c5','c5','c5','j']]},tip:'These groups show sizes only, not a complete winning line. All flower designs are interchangeable. No Chinese-style chow claims are used.'},
 {title:'Use jokers where they belong',paragraphs:[
  'A joker can stand for a tile inside an identical group of three or more. It cannot fill a single or a pair. A discarded joker can never be claimed, even to win.',
  'On your turn after drawing or completing a call, you may exchange a matching natural tile for a joker in any exposed group. Make the exchange before discarding. A win completed by exchanging for a joker counts as self-draw.'
 ],example:{label:'This is a valid Bamboo 4 pung using one joker.',groups:[['b4','b4','j']]},quiz:{question:'Can a joker complete a two-tile pair?',choices:['Yes, in any pattern','No, pairs need natural tiles'],correct:1,explanation:'Singles and pairs must use natural tiles. Jokers are reserved for identical groups of at least three.'}},
 {title:'Call a discard carefully',paragraphs:[
  'A latest discard may complete an exposed pung, kong or quint that fits your card line. The called group must include the natural discarded tile. You then discard without drawing.',
  'You may claim a discard for a single or pair only when it completes your entire winning hand. Concealed card lines cannot have earlier exposures, but may take the final winning discard.',
  'Winning claims beat exposure claims. Equal claims use turn order. Choose Pass when a call would force you away from the card line you are building.'
 ],quiz:{question:'Your concealed card hand needs one last tile. Can its discard win?',choices:['Yes, if the full hand matches','No, concealed always means self-draw'],correct:0,explanation:'Concealed means no sets were exposed before winning. The final tile may come from a discard, unless that tile is a joker.'}},
 {title:'Declare your exact hand',paragraphs:[
  'A win must match a complete card pattern, including its suits, numbers, group sizes and exposure restrictions. When the Mahjong! button appears, the app has checked the match.',
  'The card gives a base value. A jokerless winner doubles it, except on the singles-and-pairs lines. On discard, the discarder pays twice the value and the others once. On self-draw, each opponent pays twice.',
  'Start the next round to keep playing and rotate the dealer. With multiple humans, use the privacy handoff screen so everyone’s rack stays private.'
 ],tip:'Finish returns to your table. Keep the House Card nearby and reopen this tutorial whenever you want to review a step.'}
];

function TutorialButton({title,onPress,disabled=false,primary=false}:{title:string;onPress:()=>void;disabled?:boolean;primary?:boolean}){
 const {theme}=useTheme();const focus=useWebFocusRing(theme.colors.focus);
 return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} onFocus={focus.onFocus} onBlur={focus.onBlur} style={({pressed})=>[styles.button,{backgroundColor:primary?theme.colors.primary:theme.colors.surfaceRaised,borderColor:theme.colors.border,opacity:disabled ? .45 : pressed ? .75 : 1},focus.style]}><MahjongText style={{fontWeight:'700',color:primary?theme.colors.onPrimary:theme.colors.text}}>{title}</MahjongText></Pressable>;
}
export function MahjongTutorial({variant,onClose}:{variant:Variant;onClose:()=>void}){
 const {theme}=useTheme();const steps=variant==='american'?AMERICAN_STEPS:HK_STEPS;
 const [index,setIndex]=useState(0),[answer,setAnswer]=useState<number|null>(null);
 const scroll=useRef<ScrollView>(null);const step=steps[index];
 useEffect(()=>{setIndex(0);setAnswer(null);},[variant]);
 useEffect(()=>{setAnswer(null);scroll.current?.scrollTo({y:0,animated:false});},[index]);
 const quiz=step.quiz;
 return <View accessibilityViewIsModal style={[styles.root,{backgroundColor:theme.colors.surface}]}>
  <View style={styles.header}><View style={{flex:1}}><MahjongText variant="caption">{variant==='american'?'American house-card tutorial':'Hong Kong Old Style tutorial'}</MahjongText><MahjongText variant="heading" style={{fontSize:22}}>Learn one step at a time</MahjongText></View><TutorialButton title="Close" onPress={onClose}/></View>
  <View accessibilityRole="progressbar" accessibilityLabel="Tutorial progress" accessibilityValue={{min:1,max:steps.length,now:index+1,text:`Step ${index+1} of ${steps.length}`}} style={styles.progress}><View style={[styles.track,{backgroundColor:theme.colors.surfaceRaised}]}><View style={{width:`${(index+1)/steps.length*100}%`,height:6,borderRadius:3,backgroundColor:theme.colors.primary}}/></View><MahjongText variant="caption">Step {index+1} of {steps.length}</MahjongText></View>
  <ScrollView ref={scroll} style={{flex:1,minHeight:0}} contentContainerStyle={styles.content}>
   <MahjongText accessibilityRole="header" variant="heading" style={{fontSize:23}}>{step.title}</MahjongText>
   {step.paragraphs.map((text,i)=><MahjongText key={i}>{text}</MahjongText>)}
   {step.example&&<View style={[styles.panel,{backgroundColor:theme.colors.surfaceRaised,borderColor:theme.colors.border}]}><View style={styles.examples}>{step.example.groups.map((group,i)=><View key={i} style={styles.group}>{group.map((face,j)=><MahjongTile key={j} face={face} width={38}/>)}</View>)}</View><MahjongText variant="caption">{step.example.label}</MahjongText></View>}
   {quiz&&<View style={[styles.panel,{borderColor:theme.colors.border,backgroundColor:theme.colors.surfaceRaised}]}><MahjongText style={{fontWeight:'700'}}>Try it: {quiz.question}</MahjongText>{quiz.choices.map((choice,i)=><Pressable key={choice} accessibilityRole="button" accessibilityLabel={choice} accessibilityState={{selected:answer===i}} onPress={()=>setAnswer(i)} style={[styles.choice,{borderColor:answer===i?theme.colors.primary:theme.colors.border,backgroundColor:theme.colors.surface}]}><MahjongText>{choice}</MahjongText></Pressable>)}{answer!==null&&<MahjongText accessibilityLiveRegion="polite" style={{fontWeight:'600'}}>{answer===quiz.correct?'Correct. ':'Try another answer. '}{quiz.explanation}</MahjongText>}</View>}
   {step.tip&&<MahjongText style={{color:theme.colors.textMuted}}>{step.tip}</MahjongText>}
  </ScrollView>
  <View style={[styles.footer,{borderTopColor:theme.colors.border}]}><TutorialButton title="Back" disabled={index===0} onPress={()=>setIndex(i=>Math.max(0,i-1))}/><TutorialButton title={index===steps.length-1?'Finish':'Next'} primary onPress={()=>index===steps.length-1?onClose():setIndex(i=>i+1)}/></View>
 </View>;
}
const styles=StyleSheet.create({
 root:{flex:1,minHeight:0,borderRadius:12,padding:12},header:{flexDirection:'row',alignItems:'center',gap:8},progress:{gap:7,marginTop:14,marginBottom:14},track:{height:6,borderRadius:3,overflow:'hidden'},content:{gap:15,paddingBottom:20},panel:{padding:12,borderWidth:1,borderRadius:12,gap:12},examples:{flexDirection:'row',flexWrap:'wrap',gap:10},group:{flexDirection:'row',gap:2},choice:{minHeight:48,borderWidth:2,borderRadius:8,padding:10,justifyContent:'center'},button:{minHeight:46,borderWidth:1,borderRadius:9,paddingVertical:9,paddingHorizontal:16,alignItems:'center',justifyContent:'center'},footer:{paddingTop:12,borderTopWidth:1,flexDirection:'row',justifyContent:'space-between',gap:12}
});
