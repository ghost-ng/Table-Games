import React,{useRef,useState} from 'react';
import {Platform,Text,View} from 'react-native';
import {useTheme} from '../../../theme/ThemeProvider';
import {clampFloatingPanel,snapFloatingPanel} from '../../../utils/floating-panel';
type Position={x:number;y:number};
export function DraggableAimPanel({bounds,compact,color,children,initialPosition,onPositionChange}:{bounds:{width:number;height:number};compact:boolean;color:string;children:React.ReactNode;initialPosition?:Position;onPositionChange?:(position:Position)=>void}){
 const {theme}=useTheme();
 const [size,setSize]=useState({width:208,height:180}),[position,setPosition]=useState<Position|undefined>(initialPosition);
 const drag=useRef<{x:number;y:number;left:number;top:number;last:Position}|undefined>(undefined);
 const width=Math.min(compact?208:420,Math.max(120,bounds.width-16));
 const actual=clampFloatingPanel(position??{x:bounds.width-width-8,y:bounds.height-size.height-8},bounds,{...size,width});
 const begin=(x:number,y:number)=>{drag.current={x,y,left:actual.x,top:actual.y,last:actual};};
 const move=(x:number,y:number)=>{const start=drag.current;if(!start)return;start.last=clampFloatingPanel({x:start.left+x-start.x,y:start.top+y-start.y},bounds,{...size,width});setPosition(start.last);};
 const finish=()=>{const start=drag.current;if(!start)return;drag.current=undefined;const settled=snapFloatingPanel(start.last,bounds,{...size,width});setPosition(settled);onPositionChange?.(settled);};
 const label=<View pointerEvents="none"><Text style={{fontFamily:theme.fonts.body,fontSize:12,fontWeight:'700',color:theme.colors.textMuted}}>⠿  DRAG TO MOVE</Text></View>;
 const handleStyle={height:32,display:'flex',alignItems:'center',justifyContent:'center',backgroundColor:theme.colors.surfaceSunken,borderBottomWidth:1,borderBottomColor:theme.colors.border};
 const handle=Platform.OS==='web'?React.createElement('div',{
  role:'button',tabIndex:0,'aria-label':'Move aim console','data-aim-drag-handle':true,'aria-description':'Drag the panel header, background or labels over the battlefield. Release to place; edges snap. Arrow keys also move the panel.',
  style:{...handleStyle,boxSizing:'border-box',borderBottomStyle:'solid',cursor:'grab',touchAction:'none',userSelect:'none'},
  onKeyDown:(e:React.KeyboardEvent<HTMLDivElement>)=>{const steps:Record<string,[number,number]>={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]};const step=steps[e.key];if(!step)return;e.preventDefault();e.stopPropagation();const next=clampFloatingPanel({x:actual.x+step[0],y:actual.y+step[1]},bounds,{...size,width});setPosition(next);onPositionChange?.(next);},
 },label):<View accessibilityLabel="Move aim console" accessibilityHint="Drag this header to reposition the aim controls" onStartShouldSetResponder={()=>true} onMoveShouldSetResponder={()=>true} onResponderGrant={e=>begin(e.nativeEvent.pageX,e.nativeEvent.pageY)} onResponderMove={e=>move(e.nativeEvent.pageX,e.nativeEvent.pageY)} onResponderRelease={finish} onResponderTerminate={finish} style={{height:32,alignItems:'center',justifyContent:'center',backgroundColor:theme.colors.surfaceSunken}}>{label}</View>;
 const content=<>{handle}<View style={{padding:8,flexDirection:compact?'row':'column',gap:4}}>{children}</View></>;
 const draggable=Platform.OS==='web'?React.createElement('div',{
  style:{touchAction:'none',userSelect:'none',cursor:'grab'},
  onPointerDown:(e:React.PointerEvent<HTMLDivElement>)=>{
   if(e.button!==0 || drag.current)return;
   const target=e.target as HTMLElement;
   if(target.closest('input,button,select,textarea,a,[role="slider"],[role="button"]:not([data-aim-drag-handle])'))return;
   e.stopPropagation();e.preventDefault();target.closest<HTMLElement>('[data-aim-drag-handle]')?.focus({preventScroll:true});e.currentTarget.setPointerCapture(e.pointerId);begin(e.clientX,e.clientY);
  },
  onPointerMove:(e:React.PointerEvent<HTMLDivElement>)=>{if(!drag.current)return;e.preventDefault();e.stopPropagation();move(e.clientX,e.clientY);},
  onPointerUp:(e:React.PointerEvent<HTMLDivElement>)=>{if(!drag.current)return;e.stopPropagation();finish();if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);},
  onPointerCancel:finish,onLostPointerCapture:finish,
 },content):content;
 return <View testID="aim-overlay" onLayout={e=>{const next=e.nativeEvent.layout;setSize(old=>old.width===next.width&&old.height===next.height?old:{width:next.width,height:next.height});}} style={{position:'absolute',left:actual.x,top:actual.y,width,borderRadius:10,borderWidth:1,borderColor:color,backgroundColor:theme.colors.surfaceRaised,zIndex:10,overflow:'hidden'}}>{draggable}</View>;
}
