import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useResponsive } from '../../src/utils/layout';
import { GameShell } from '../../src/components/ui/GameShell';
import { MahjongText as ThemedText } from '../../src/components/games/mahjong/MahjongText';
import { Button } from '../../src/components/ui/Button';
import { MahjongTile, tileName, shortTileName } from '../../src/components/games/mahjong/MahjongTile';
import { MahjongWall } from '../../src/components/games/mahjong/MahjongWall';
import { MahjongTutorial } from '../../src/components/games/mahjong/MahjongTutorial';
import { MahjongGuide } from '../../src/components/games/mahjong/MahjongGuide';
import { createMahjongGame, nextMahjongRound, getLegalActions, applyAction, getPlayerObservation } from '../../src/engines/mahjong';
import { chooseMahjongAction } from '../../src/ai/mahjong-ai';

type State=ReturnType<typeof createMahjongGame>;
type Action=Parameters<typeof applyAction>[1];
type Seat=0|1|2|3;
type Variant='hong-kong'|'american';
const WINDS=['East','South','West','North'];
const SEATS:Seat[]=[0,1,2,3];
const DIRECTIONS=['right','across','left','left','across','right','across'];
const TITLE:Record<Variant,string>={'hong-kong':'Hong Kong Old Style',american:'American · House Card'};
const HONOR_ORDER:Record<string,number>={we:1,ws:2,ww:3,wn:4,dr:10,dg:11,dw:12};
const faceOrder=(face:string)=> ['b','c','d','w','f','j'].indexOf(face[0])*100+(Number(face.slice(1))||(HONOR_ORDER[face]??20));

export default function MahjongScreen(){
 const router=useRouter();
 const {theme,themeName}=useTheme();
 const {width,height,isLandscape,gameContentMaxWidth}=useResponsive();
 const reducedMotion=useReducedMotion();
 const [variant,setVariant]=useState<Variant>('hong-kong');
 const [humanCount,setHumanCount]=useState(1);
 const [names,setNames]=useState(['You','Player 2','Player 3','Player 4']);
 const [game,setGame]=useState<State|null>(null);
 const [unlockedSeat,setUnlockedSeat]=useState<Seat|null>(0);
 const [selected,setSelected]=useState<string[]>([]);
 const [help,setHelp]=useState(false);
 const [tutorial,setTutorial]=useState(false);
 const [inspect,setInspect]=useState(false);
 const [error,setError]=useState('');


 const actor=game?.actor??0;
 const isHuman=!!game&&game.players[actor].controller==='human';
 const viewer:Seat=humanCount===1?0:actor;
 const handVisible=!!game&&unlockedSeat===viewer&&(humanCount===1||isHuman)&&!help&&!tutorial;
 const observation=useMemo(()=>game?getPlayerObservation(game,viewer):null,[game,viewer]);
 const legal=useMemo(()=>game&&game.phase!=='over'?getLegalActions(game):[],[game]);
 const rack=useMemo(()=>handVisible&&observation?[...observation.players[viewer].hand].sort((a,b)=>faceOrder(a.face)-faceOrder(b.face)||a.id.localeCompare(b.id)):[],[observation,viewer,handVisible]);
 const active=!!game&&isHuman&&handVisible;
 const selectedTile=rack.find(t=>t.id===selected[0]);
 const cardColor=themeName==='arcade'?'#102F36':themeName==='retro'?'#E7E3CD':'#DCECE5';
 const tableColor=themeName==='arcade'?'#123B43':themeName==='retro'?'#477965':'#276B60';
 const compactLandscape=isLandscape&&height<560;
 const scrollingRack=compactLandscape||(width<360&&height<650);
 const contentWidth=Math.min(width-24,gameContentMaxWidth);
 const columns=scrollingRack?14:contentWidth<330?5:contentWidth<700?7:14;
 const tileWidth=Math.max(44,Math.min(58,Math.floor((contentWidth-16-(columns-1)*4)/columns)));

 const dispatch=useCallback((action:Action)=>{
  if(!game)return;
  try{
   const next=applyAction(game,action,game.revision);
   setGame(next);setSelected([]);setError('');
   if(humanCount>1&&next.actor!==game.actor)setUnlockedSeat(null);
  }catch(e){setError(e instanceof Error?e.message:'That move is no longer available.');}
 },[game,humanCount]);
 useEffect(()=>{
  if(!game||game.phase==='over'||game.players[game.actor].controller!=='ai'||help||tutorial)return;
  const timer=setTimeout(()=>{
   const action=chooseMahjongAction(getPlayerObservation(game,game.actor),legal);
   if(action)dispatch(action);
  },reducedMotion?120:420);
  return ()=>clearTimeout(timer);
 },[game,legal,dispatch,reducedMotion,help,tutorial]);
 useEffect(()=>{
  const hide=()=>setUnlockedSeat(null);
  const subscription=AppState.addEventListener('change',state=>{if(state!=='active')hide();});
  const doc=typeof document!=='undefined'?document:null;
  const visibility=()=>{if(doc?.visibilityState==='hidden')hide();};
  doc?.addEventListener('visibilitychange',visibility);
  return ()=>{subscription.remove();doc?.removeEventListener('visibilitychange',visibility);};
 },[]);

 const begin=()=>{
  setGame(createMahjongGame({variant,humanCount,names:names.slice(0,humanCount).map((name,i)=>name.trim()||`Player ${i+1}`)}));
  setUnlockedSeat(humanCount===1?0:null);setSelected([]);setError('');
 };
 const nextRound=()=>{
  if(!game)return;
  setGame(nextMahjongRound(game));setUnlockedSeat(humanCount===1?0:null);setSelected([]);setError('');
 };
 const select=(id:string)=>{
  if(!active||!game)return;
  if(game.phase==='charleston')setSelected(old=>old.includes(id)?old.filter(t=>t!==id):old.length<passCount?[...old,id]:old);
  else setSelected(old=>old[0]===id?[]:[id]);
 };
 const actionName=(action:Action)=>{
  if(action.type==='charleston-vote')return action.accept?'Continue passing':'Stop Charleston';
  if(action.type==='courtesy-vote')return action.count===0?'No courtesy pass':"Offer "+action.count+" tile"+(action.count===1?'':'s');
  if(action.type==='win')return 'Mahjong!';
  if(action.type==='pass')return 'Pass';
  if(action.type==='draw')return 'Draw tile';
  if(action.type==='exchange-joker'){
   const own=observation?.players[viewer].hand.find(t=>t.id===action.tileId);
   return `Exchange ${own?shortTileName(own.face):'tile'} for joker`;
  }
  if('tileIds' in action){
   const tileFaces=action.tileIds.map(id=>observation?.players[viewer].hand.find(t=>t.id===id)?.face).filter((f):f is string=>!!f);
   return `${action.type.charAt(0).toUpperCase()+action.type.slice(1)} ${tileFaces.map(shortTileName).join(' ')}`;
  }
  return action.type;
 };
 const actionButtons=active&&game?legal.filter(a=>!['discard','charleston'].includes(a.type)):[];
 const passAction=actionButtons.find(a=>a.type==='pass');
 const otherActions=actionButtons.filter(a=>a.type!=='pass');
 const discard=legal.find(a=>a.type==='discard'&&a.tileId===selected[0]);
 const passing=game?.phase==='charleston';
 const passCount=game?.charlestonStage===6?game.courtesyCounts[actor]:3;
 const prevailingWind=WINDS[Math.floor((game?.round??0)/4)%4];
 const resultWinner=game?.result?.winner;
 const status=game?.phase==='over'?'Round complete':game?.phase==='charleston-vote'?'Second Charleston?':game?.phase==='courtesy-vote'?'Courtesy pass offer':game?.phase==='charleston'?`Charleston · pass ${DIRECTIONS[game.charlestonStage]??'tiles'}`:game?.phase==='claims'?'Discard claim':game?.phase==='draw'?'Draw a tile':'Choose a discard';

 return <GameShell backgroundImageOpacity={0.05} title="Mahjong" onBack={()=>{if(tutorial)setTutorial(false);else if(help)setHelp(false);else if(router.canGoBack())router.back();else router.replace('/');}} trailingAction={<View style={{flexDirection:'row',gap:4}}><Button title="Learn" onPress={()=>{setTutorial(true);setHelp(false);}} variant="ghost" size="sm" /><Button title={help?'Table':'Rules'} onPress={()=>{setHelp(v=>!v);setTutorial(false);}} variant="ghost" size="sm" /></View>} status={game&&!compactLandscape&&!help&&!tutorial?<View style={styles.status} accessibilityLiveRegion="polite"><View style={{flex:1}}><ThemedText variant="label" style={{fontWeight:'700'}}>{TITLE[variant]}</ThemedText><ThemedText variant="caption">{prevailingWind} round · {status}</ThemedText></View><ThemedText variant="caption">{observation?.wallCount??0} in wall</ThemedText></View>:undefined} footer={game&&!help&&!tutorial&&game.phase==='over'?<View style={styles.buttonRow}><View style={{flex:1}}><Button title="Next round" onPress={nextRound} /></View><Button title="Table setup" onPress={()=>setGame(null)} variant="secondary" /></View>:game&&!help&&!tutorial&&active?<View style={{gap:6}}>
  {error?<ThemedText accessibilityLiveRegion="polite" style={{color:theme.colors.error,fontSize:13}}>{error}</ThemedText>:null}
  {passing?<Button title={passCount===0?'Continue without passing':`Pass ${selected.length}/${passCount} tiles ${DIRECTIONS[game.charlestonStage]??''}`} disabled={selected.length!==passCount} onPress={()=>dispatch({type:'charleston',tileIds:selected} as Action)} />:null}
  {game.phase==='discard'?<Button title={selectedTile?`Discard ${tileName(selectedTile.face)}`:'Select a tile to discard'} disabled={!discard} onPress={()=>{if(discard)dispatch(discard);}} />:null}
  {passAction?<Button title="Pass" onPress={()=>dispatch(passAction)} variant="secondary" />:null}
  {otherActions.length?<ScrollView horizontal style={{height:52,flexGrow:0,flexShrink:0}} contentContainerStyle={{gap:6,paddingBottom:3,alignItems:'center'}} showsHorizontalScrollIndicator>{otherActions.map((action,i)=><Button key={`${action.type}-${i}`} title={actionName(action)} onPress={()=>dispatch(action)} variant={action.type==='win'||action.type==='draw'?'primary':'secondary'} />)}</ScrollView>:null}
 </View>:undefined}>
  {tutorial?<MahjongTutorial variant={variant} onClose={()=>setTutorial(false)} />:help?<MahjongGuide variant={variant} onClose={()=>setHelp(false)} />:!game?<ScrollView contentContainerStyle={{paddingVertical:16,gap:18}}>
   <View style={[styles.welcome,{backgroundColor:tableColor}]}>
    <ThemedText variant="heading" style={{color:'#FFF8E8',fontSize:26}}>A seat at the table</ThemedText>
    <ThemedText style={{color:'#DEEEE4'}}>Four seats. Your friends, or a few clever rivals.</ThemedText>
    <View style={{flexDirection:'row',gap:7,justifyContent:'center',paddingTop:10}}>{['b1','d5','c8','dr','dw'].map(face=><MahjongTile key={face} face={face} width={46} />)}</View>
   </View>
   <View style={{gap:8}}><ThemedText variant="label">Choose your game</ThemedText>
    <Button title="Chinese · Hong Kong Old Style" onPress={()=>setVariant('hong-kong')} variant={variant==='hong-kong'?'primary':'secondary'} />
    <Button title="American · Original House Card" onPress={()=>setVariant('american')} variant={variant==='american'?'primary':'secondary'} />
    <ThemedText variant="caption">{variant==='american'?'Our fixed, original 9-hand card includes Charleston and jokers. Not an NMJL annual card.':'Traditional four-set-and-pair play with a 3-faan minimum, winds, dragons, flowers and kongs.'}</ThemedText>
   </View>
   <View style={{gap:9}}><ThemedText variant="label">Human players</ThemedText><View style={styles.buttonRow}>{[1,2,3,4].map(n=><View key={n} style={{flex:1}}><Button title={String(n)} onPress={()=>setHumanCount(n)} variant={humanCount===n?'primary':'secondary'} /></View>)}</View>
    <ThemedText variant="caption">{humanCount===1?'You + 3 AI players':`${humanCount} humans + ${4-humanCount} AI · pass and play on this device`}</ThemedText>
   </View>
   {names.slice(0,humanCount).map((name,i)=><View key={i} style={{gap:5}}><ThemedText variant="caption">{WINDS[i]} seat</ThemedText><TextInput accessibilityLabel={`Player ${i+1} name`} value={name} onChangeText={text=>setNames(current=>current.map((old,j)=>i===j?text:old))} maxLength={24} style={{minHeight:46,borderWidth:1,borderColor:theme.colors.border,borderRadius:8,padding:12,backgroundColor:theme.colors.surfaceRaised,color:theme.colors.text,fontFamily:theme.fonts.body}} /></View>)}
   <Button title="Start Mahjong" onPress={begin} size="lg" />
  </ScrollView>:<View style={{flex:1,minHeight:0,gap:6}}><ScrollView style={{flex:1,minHeight:0}} contentContainerStyle={{gap:8,paddingVertical:6}}>
   {compactLandscape?<ThemedText variant="caption">{TITLE[variant]} · {prevailingWind} round · {status} · {observation?.wallCount} in wall</ThemedText>:null}
   <View style={[styles.table,{backgroundColor:tableColor,borderColor:themeName==='arcade'?'#437E8B':'#A6B49A'}]}>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12}}>
     <View style={{flex:1}}><ThemedText style={{color:'#FFF7E3',fontWeight:'700',fontSize:17}}>{game.phase==='over'?(resultWinner==null?'Wall exhausted':`${game.players[resultWinner].name} wins`):`${game.players[game.actor].name}${isHuman?' to play':' is thinking…'}`}</ThemedText><ThemedText style={{color:'#D5E7DF',fontSize:12,marginTop:4}}>{game.phase==='over'?game.result?.name:game.phase==='charleston'?"Choose "+passCount+" tiles to pass":game.phase==='charleston-vote'?'A second Charleston needs every seat’s agreement':game.phase==='courtesy-vote'?'Opposite seats exchange the smaller offered count':game.lastDiscard?`${game.players[game.lastDiscard.seat].name} discarded ${tileName(game.lastDiscard.tile.face)}`:'The wall is ready'}</ThemedText></View>
     {game.lastDiscard?<MahjongTile face={game.lastDiscard.tile.face} width={50} testID="mahjong-last-discard" />:<MahjongTile width={50} />}
    </View>
    <MahjongWall wallCount={observation?.wallCount??0} variant={variant} />
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><ThemedText style={{color:'#D5E7DF',fontSize:12}}>Recent discards · {game.discards.length}</ThemedText><Pressable accessibilityRole="button" accessibilityLabel={inspect?'Hide full discard history':'Show full discard history'} onPress={()=>setInspect(v=>!v)} style={{minHeight:44,justifyContent:'center'}}><ThemedText style={{color:'#FFF7E3',fontSize:12,textDecorationLine:'underline'}}>{inspect?'Show less':'View all'}</ThemedText></Pressable></View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{game.discards.slice(inspect?0:-10).map((discard,i)=><MahjongTile key={`${discard.tile.id}-${i}`} face={discard.tile.face} width={inspect?44:26} label={`${tileName(discard.tile.face)}, discarded by ${game.players[discard.seat].name}`} />)}</View>
   </View>
   <View style={styles.seatGrid}>
    {SEATS.map(seat=>{const player=observation!.players[seat];return <View key={seat} testID={`mahjong-seat-${seat}`} style={[styles.seat,{backgroundColor:theme.colors.surfaceRaised,borderColor:game.actor===seat?theme.colors.primary:theme.colors.border,borderWidth:game.actor===seat?2:1}]}>
     <View style={{flexDirection:'row',justifyContent:'space-between',gap:4}}><ThemedText variant="label" numberOfLines={1} style={{flex:1,fontWeight:'700'}}>{player.name}</ThemedText><ThemedText variant="caption">{player.controller==='ai'?'AI':'Human'}</ThemedText></View>
     <ThemedText variant="caption">{WINDS[(seat-game.dealer+4)%4]} · {player.score} pts</ThemedText>
     <View style={{flexDirection:'row',alignItems:'center',gap:4,marginTop:5}}><MahjongTile width={15} /><ThemedText variant="caption">{player.handCount} concealed</ThemedText></View>
     {player.melds.length?<View style={{gap:4,marginTop:7}}>{player.melds.map((meld,m)=><View key={m} accessibilityLabel={`${meld.concealed?'Concealed ':''}${meld.kind}`} style={{flexDirection:'row',gap:2}}>{meld.tiles.map((tile,i)=><MahjongTile key={tile.id} face={meld.concealed&&!(handVisible&&viewer===seat)?undefined:tile.face} width={22} />)}</View>)}</View>:null}
     {player.flowers.length?<View style={{flexDirection:'row',gap:2,marginTop:4,flexWrap:'wrap'}}>{player.flowers.map(tile=><MahjongTile key={tile.id} face={tile.face} width={19} />)}</View>:null}
    </View>;})}
   </View>
   </ScrollView>
   {game.phase==='over'?<ScrollView style={{maxHeight:Math.max(150,height*0.45),flexShrink:1}} contentContainerStyle={[styles.rack,{backgroundColor:theme.colors.surfaceRaised}]}>
    <ThemedText variant="heading" style={{fontSize:22}}>{game.result?.winner===null?'A drawn round':'Mahjong!'}</ThemedText>
    {game.result?.details.map((detail,i)=><ThemedText key={i} style={{fontSize:14}}>{detail}</ThemedText>)}
    {game.result?.winner!==null&&game.result?.winner!==undefined?<><ThemedText variant="label">Winning hand</ThemedText><View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{game.players[game.result.winner].hand.map(tile=><MahjongTile key={tile.id} face={tile.face} width={38} />)}</View>{game.players[game.result.winner].melds.map((meld,index)=><View key={index} style={{gap:4}}><ThemedText variant="caption">{meld.concealed?'Concealed ':'Exposed '}{meld.kind}</ThemedText><View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{meld.tiles.map(tile=><MahjongTile key={tile.id} face={tile.face} width={38} />)}</View></View>)}</>:null}
   </ScrollView>:handVisible?<View testID="mahjong-private-rack" style={[styles.rack,{backgroundColor:cardColor}]}>
    <View style={{flexDirection:'row',justifyContent:'space-between',gap:8}}><ThemedText style={{color:themeName==='arcade'?'#E7F5ED':'#214F45',fontWeight:'700'}}>{game.players[viewer].name==='You'?'Your rack':game.players[viewer].name+'’s rack'}</ThemedText><ThemedText style={{color:themeName==='arcade'?'#C2DCD5':'#214F45',fontSize:12}}>{passing?`${selected.length}/${passCount} selected`:`${rack.length} tiles`}</ThemedText></View>
    <ScrollView horizontal={scrollingRack} scrollEnabled={scrollingRack} style={{flexGrow:0,flexShrink:0}} contentContainerStyle={{flexDirection:'row',flexWrap:scrollingRack?'nowrap':'wrap',gap:4,justifyContent:scrollingRack?'flex-start':'center',paddingTop:7}}>{rack.map(tile=><MahjongTile key={tile.id} face={tile.face} width={tileWidth} selected={selected.includes(tile.id)} disabled={!active||!['discard','charleston'].includes(game.phase)||(passing&&tile.face==='j')} onPress={()=>select(tile.id)} testID={`mahjong-hand-${tile.id}`} label={`${tileName(tile.face)}${passing&&tile.face==='j'?', jokers cannot be passed':''}`} />)}</ScrollView>
    <ThemedText style={{color:themeName==='arcade'?'#C2DCD5':'#214F45',fontSize:12}}>{!isHuman?'Waiting for the other seats.':passing?(passCount===0?'No tiles exchanged with your opposite seat. Continue below.':"Tap "+passCount+" tiles, then confirm. Jokers stay in your rack."):game.phase==='charleston-vote'?'Continue with left, across, right? Every seat must agree.':game.phase==='courtesy-vote'?'Offer 0–3 tiles to the opposite seat. The smaller offer is exchanged.':game.phase==='claims'?(otherActions.length?'Choose a claim, or tap Pass to continue.':'No matching claim. Tap Pass to continue.'):game.phase==='draw'?'Draw from the wall to continue.':'Tap a tile, then confirm your discard below.'}</ThemedText>
   </View>:isHuman?<View testID="mahjong-handoff" style={[styles.rack,{backgroundColor:theme.colors.surfaceRaised,alignItems:'center',paddingVertical:24}]}>
    <View style={{flexDirection:'row',gap:5}}>{[0,1,2].map(i=><MahjongTile key={i} width={32} />)}</View>
    <ThemedText variant="heading" style={{fontSize:22,textAlign:'center'}}>Pass to {game.players[actor].name}</ThemedText>
    <ThemedText style={{textAlign:'center'}}>Only {game.players[actor].name} should view this rack.</ThemedText>
    <Button title="Reveal my rack" onPress={()=>{setUnlockedSeat(actor);setSelected([]);}} />
   </View>:<View style={{padding:12,alignItems:'center'}}><ThemedText variant="caption">AI is considering its next move…</ThemedText></View>}
  </View>}
 </GameShell>;
}
const styles=StyleSheet.create({
 status:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
 welcome:{padding:20,borderRadius:16,gap:8},
 buttonRow:{flexDirection:'row',gap:8,alignItems:'center'},
 seatGrid:{flexDirection:'row',flexWrap:'wrap',gap:6},
 seat:{width:'48%',flexGrow:1,minWidth:130,borderRadius:10,padding:9},
 table:{borderRadius:14,borderWidth:2,padding:12,minHeight:156},
 rack:{borderRadius:12,padding:8,gap:10},
});
