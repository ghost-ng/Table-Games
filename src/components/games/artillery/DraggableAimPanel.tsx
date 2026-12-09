import React,{useRef,useState} from 'react';
import {Platform,Text,View} from 'react-native';
import {useTheme} from '../../../theme/ThemeProvider';
import {clampFloatingPanel} from '../../../utils/floating-panel';
export function DraggableAimPanel({bounds,compact,color,children}:{bounds:{width:number;height:number};compact:boolean;color:string;children:React.ReactNode}){
 const {theme}=useTheme();
 const [size,setSize]=useState({width:208,height:180}),[position,setPosition]=useState<{x:number;y:number}>();
 const drag=useRef<{x:number;y:number;left:number;top:number}|undefined>(undefined);
 const width=Math.min(compact?208:420,Math.max(120,bounds.width-16));
 const actual=clampFloatingPanel(position??{x:bounds.width-width-8,y:bounds.height-size.height-8},bounds,{...size,width});
 const begin=(x:number,y:number)=>{drag.current={x,y,left:actual.x,top:actual.y};};
 const move=(x:number,y:number)=>{const start=drag.current;if(start)setPosition(clampFloatingPanel({x:start.left+x-start.x,y:start.top+y-start.y},bounds,{...size,width}));};
 const handleStyle={height:32,display:'flex',alignItems:'center',justifyContent:'center',backgroundColor:theme.colors.surfaceSunken,borderBottomWidth:1,borderBottomColor:theme.colors.border};
 const label=<Text style={{fontFamily:theme.fonts.body,fontSize:12,fontWeight:'700',color:theme.colors.textMuted}}>⠿  AIM · DRAG</Text>;
 const handle=Platform.OS==='web'?React.createElement('div',{
  role:'button',tabIndex:0,'aria-label':'Move aim console','aria-description':'Drag to reposition, or use arrow keys while focused.',
  style:{...handleStyle,boxSizing:'border-box',borderBottomStyle:'solid',cursor:'grab',touchAction:'none',userSelect:'none'},
  onPointerDown:(e:React.PointerEvent<HTMLDivElement>)=>{if(e.button!==0)return;e.stopPropagation();e.preventDefault();e.currentTarget.focus({preventScroll:true});e.currentTarget.setPointerCapture(e.pointerId);begin(e.clientX,e.clientY);},
  onPointerMove:(e:React.PointerEvent<HTMLDivElement>)=>{if(!drag.current)return;e.preventDefault();e.stopPropagation();move(e.clientX,e.clientY);},
  onPointerUp:(e:React.PointerEvent<HTMLDivElement>)=>{drag.current=undefined;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);},
  onPointerCancel:()=>{drag.current=undefined;},onLostPointerCapture:()=>{drag.current=undefined;},
  onKeyDown:(e:React.KeyboardEvent<HTMLDivElement>)=>{const steps:Record<string,[number,number]>={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]};const step=steps[e.key];if(!step)return;e.preventDefault();e.stopPropagation();setPosition(clampFloatingPanel({x:actual.x+step[0],y:actual.y+step[1]},bounds,{...size,width}));},
 },label):<View accessibilityLabel="Move aim console" accessibilityHint="Drag this header to reposition the aim controls" onStartShouldSetResponder={()=>true} onMoveShouldSetResponder={()=>true} onResponderGrant={e=>begin(e.nativeEvent.pageX,e.nativeEvent.pageY)} onResponderMove={e=>move(e.nativeEvent.pageX,e.nativeEvent.pageY)} onResponderRelease={()=>{drag.current=undefined;}} onResponderTerminate={()=>{drag.current=undefined;}} style={{height:32,alignItems:'center',justifyContent:'center',backgroundColor:theme.colors.surfaceSunken}}>{label}</View>;
 return <View testID="aim-overlay" onLayout={e=>{const next=e.nativeEvent.layout;setSize(old=>old.width===next.width&&old.height===next.height?old:{width:next.width,height:next.height});}} style={{position:'absolute',left:actual.x,top:actual.y,width,borderRadius:10,borderWidth:1,borderColor:color,backgroundColor:theme.colors.surfaceRaised,zIndex:10,overflow:'hidden'}}>{handle}<View style={{padding:8,flexDirection:compact?'row':'column',gap:4}}>{children}</View></View>;
}
