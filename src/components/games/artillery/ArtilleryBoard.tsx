import {coverDamagePatches,coverDamagePalette,coverDamageSlice} from '../../../utils/artillery-cover-damage';
import {terrainRubbleFragments} from '../../../utils/artillery-terrain-rubble';
import { alienFormation, alienFormationDescription, alienFormationSlice, alienFormationSeamSlice } from '../../../utils/artillery-alien-formations';
import { missileFlamePalette, missileHeading, airstrikeWarningFrame } from '../../../utils/artillery-missile-visuals';
import { MissileFlame } from './MissileFlame';
import { TankAppearanceVisual } from './TankAppearanceVisual';
import {LaunchCountdown} from './LaunchCountdown';
import { structureCollapseFrame, type StructureCollapseFrame } from '../../../utils/artillery-collapse';
import {GuidedMissileOverlay} from './GuidedMissileOverlay';
import {OffscreenProjectiles} from './OffscreenProjectiles';
import {shotIndicatorPoints} from '../../../utils/artillery-offscreen';
import { materialForObstacle, MATERIAL_PROFILES, obstacleDamageMarks } from '../../../engines/artillery-materials';
import { shotDisplayFrame, moonVisualFrame } from '../../../utils/artillery-animation';
import { OVERVIEW_ZOOM, CAMERA_STEP, clampCamera, zoomCamera, sceneryTerrain } from './ArtilleryCamera';
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import { obstacleOutline, obstacleContains } from '../../../engines/artillery-obstacles';
import { terrainHeight, ARTILLERY_START_HEALTH } from '../../../engines/artillery';

import { boardEvasionFrame, shieldFailureFrame, empCurrents } from './ArtilleryBoard.types';
import type { ArtilleryBoardProps, BoardObstacle } from './ArtilleryBoard.types';
export type { ArtilleryBoardProps } from './ArtilleryBoard.types';
const COLORS = ['#6cf6d0', '#ffbc62', '#e695ff', '#68b7ff'];
const ARCADE = {
  aurora: { earth: '#69c9ac', deep: '#277f83', light: '#b6f5d7', stone: '#52a6a0', ink: '#183e52', accent: '#e9ffd1', window: '#8df6ed', leaf: '#72d898', sky: '#48bbd4' },
  sunset: { earth: '#df9b46', deep: '#a34c37', light: '#ffd383', stone: '#d8774a', ink: '#4b303b', accent: '#fff0ad', window: '#73d5e5', leaf: '#97b35b', sky: '#f0bd79' },
  crystal: { earth: '#a78bd8', deep: '#63539e', light: '#e0c4ff', stone: '#a88bdb', ink: '#34365b', accent: '#b8fcff', window: '#77eff0', leaf: '#aa96df', sky: '#91dcea' },
  synthwave: { earth: '#875dc5', deep: '#3c3f9c', light: '#bc9aff', stone: '#6967cc', ink: '#212747', accent: '#a7dcff', window: '#55cfff', leaf: '#6491d4', sky: '#638ee0' },
};
const arcadePalette = (scenery: ArtilleryBoardProps['scenery']) => ARCADE[scenery as keyof typeof ARCADE] ?? ARCADE.aurora;
const MATERIALS = {
    lunar: { stone: '#83878C', light: '#B9BCC0', shade: '#454A52', snow: '#D1D3D5', leaf: '#8F969D', bark: '#72777B', wall: '#969BA0', window: '#BACFE0' },
    gasgiant: { stone: '#90A7B5', light: '#D0DFE3', shade: '#475D70', snow: '#E0EAE9', leaf: '#89AEB8', bark: '#927B5A', wall: '#A0B1BB', window: '#E6BD78' },
    volcanic: { stone: '#554B49', light: '#928078', shade: '#29282C', snow: '#A69384', leaf: '#78614C', bark: '#4C3933', wall: '#655451', window: '#EC9B58' },
    forest: { stone: '#727A68', light: '#A2AC92', shade: '#3D493C', snow: '#B6BF99', leaf: '#587E43', bark: '#755B42', wall: '#8B8871', window: '#D9BB80' },
    coast: { stone: '#A29B85', light: '#D4CBB4', shade: '#686956', snow: '#E4D9BD', leaf: '#87906B', bark: '#8B7960', wall: '#C2BBA6', window: '#93B4B7' },
    alpine: { stone: '#899491', light: '#BFC9C6', shade: '#4D5B5B', snow: '#E2EBE5', leaf: '#456B52', bark: '#75695B', wall: '#9FABA7', window: '#DBBF87' },
    aurora: { stone: '#596B7A', light: '#A7BBC6', shade: '#303F54', snow: '#D5EEF0', leaf: '#326660', bark: '#6A5142', wall: '#6D8292', window: '#EFC780' },
    sunset: { stone: '#A86C48', light: '#E1AB73', shade: '#754832', snow: '#E7BD88', leaf: '#78865A', bark: '#785239', wall: '#C18B61', window: '#48382F' },
    crystal: { stone: '#79619C', light: '#CCADEB', shade: '#4E3F71', snow: '#E5D3F5', leaf: '#8274B1', bark: '#655578', wall: '#8F7CA3', window: '#9DE5D9' },
    synthwave: { stone: '#50546A', light: '#8990A2', shade: '#303248', snow: '#B2B4CD', leaf: '#415B60', bark: '#55505B', wall: '#4C5267', window: '#E691C9' },
};
/** Horizontal slices follow the engine polygon, so visual cover matches collision. */
function NativeCoverShape({ obstacle, scale, scenery, neon, retro, digital, terrain, collapse, opacity = 1 }: {
    collapse?: StructureCollapseFrame; opacity?: number;
    obstacle: BoardObstacle;
    terrain: number[];
    scale: number;
    scenery: ArtilleryBoardProps['scenery'];
    neon: boolean;
    retro: boolean;
    digital: boolean;
}) {
    const arcade = arcadePalette(scenery);
    const material = digital ? { stone: '#4d5d52', light: '#8b9c8c', shade: '#1b2b2c', snow: '#a4b5aa', leaf: '#3d5846', bark: '#4e5141', wall: '#55675c', window: '#8bc9c3' } : neon ? { ...MATERIALS[scenery], stone: arcade.stone, wall: arcade.stone, light: arcade.light, shade: arcade.ink, window: arcade.window, leaf: arcade.leaf } : retro ? { ...MATERIALS[scenery], stone: '#777799', light: '#aaaaff', shade: '#222244', window: '#ffff55', leaf: '#00aa55' } : MATERIALS[scenery];
    const alien = alienFormation(scenery,obstacle.kind);
    const polygon = obstacleOutline(obstacle.kind);
    const width = obstacle.width * scale, height = obstacle.height * scale;
    const health = Math.max(0, Math.min(1, obstacle.hp / Math.max(1, obstacle.maxHp)));
    const substance = materialForObstacle({ ...obstacle, kind: obstacle.kind ?? 'rock' });
    const damageMarks = ['building','house','tree','mountain','boulder'].includes(obstacle.kind??'')?[]:obstacleDamageMarks({ ...obstacle, kind: obstacle.kind ?? 'rock' });
    const damagePatches=coverDamagePatches(obstacle),damageColors=coverDamagePalette(material.light,material.shade,material.bark,retro);
    const structural = !alien && (obstacle.kind === 'bridge' || obstacle.kind === 'tower');
    const rows = 48;
    const bands: React.ReactNode[] = [];
    for (let row = 0; row < rows; row++) {
        const y = (row + .5) / rows;
        const intersections: number[] = [];
        for (let i = 0; i < polygon.length; i++) {
            const a = polygon[i], b = polygon[(i + 1) % polygon.length];
            if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y))
                intersections.push(a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y));
        }
        intersections.sort((a, b) => a - b);
        // Keep only the parts of this slice above the ground. Sample in world
        // coordinates so clipping remains stable at every device size.
        const visible: number[] = [];
        const worldY = obstacle.y + (row + 1) * obstacle.height / rows;
        for (let part = 0; part + 1 < intersections.length; part += 2) {
            const from = intersections[part], to = intersections[part + 1];
            const count = Math.max(1, Math.ceil((to - from) * obstacle.width / 2));
            let run: number | null = null;
            for (let step = 0; step < count; step++) {
                const x0 = from + (to - from) * step / count;
                const x1 = from + (to - from) * (step + 1) / count;
                const worldX = obstacle.x - obstacle.width / 2 + (x0 + x1) * .5 * obstacle.width;
                const exposed = worldY < terrainHeight(terrain, worldX);
                if (exposed && run === null) run = x0;
                if (!exposed && run !== null) { visible.push(run, x0); run = null; }
                if (step === count - 1 && run !== null) visible.push(run, x1);
            }
        }
        for (let part = 0; part + 1 < visible.length; part += 2) {
            const left = visible[part], right = visible[part + 1];
            const tree = !alien && obstacle.kind === 'tree', building = !alien && obstacle.kind === 'building', house = !alien && obstacle.kind === 'house';
            const houseStyle = (obstacle.houseStyle ?? 0) % 8;
            const snow = (scenery === 'aurora' || scenery === 'alpine') && y < .23 && !building;
            const base = alien ? alien.base : structural ? (digital ? '#4f645e' : '#657d8b') : obstacle.kind === 'rubble' ? MATERIAL_PROFILES[substance].color : obstacle.kind === 'wreckage' ? (y < .55 ? '#596b74' : '#829096') : house ? (y < .4 ? houseStyle === 6 ? material.light : houseStyle === 2 || houseStyle === 4 ? material.bark : material.shade : houseStyle === 4 ? material.bark : houseStyle === 5 ? material.light : material.wall) : snow ? material.snow : tree ? (y > .76 ? material.bark : material.leaf) : building ? material.wall : material.stone;
            const windows = building && ((y > .34 && y < .43) || (y > .58 && y < .67));
            bands.push(<View key={`${row}-${part}`} style={{ position: 'absolute', left: left * width, top: row * height / rows, width: (right - left) * width, height: height / rows + .3, overflow: 'hidden', backgroundColor: base }}>
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '25%', backgroundColor: alien ? alien.light : snow ? '#FFFFFF44' : material.light, opacity: alien ? .65 : tree ? .17 : .34 }}/>
        <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: `${24 + Math.sin(y * 7) * 10}%`, backgroundColor: alien ? alien.dark : material.shade, opacity: .56 }}/>
        {!alien && tree && y < .76 && row % 9 < 2 ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: material.shade, opacity: .3 }}/> : null}
        {!alien && !tree && !building && row % 11 === 0 ? <View style={{ position: 'absolute', left: '12%', right: '16%', top: 0, height: Math.max(.5, scale), backgroundColor: material.light, opacity: .32 }}/> : null}
        {alien ? <>
          {alienFormationSlice(alien.form,y).map((span,i)=><View key={`facet${i}`} style={{position:'absolute',left:(span.left-left)*width,top:0,bottom:0,width:(span.right-span.left)*width,backgroundColor:alien[span.tone]}}/>)}
          {alienFormationSeamSlice(alien.form,y).map((x,i)=><View key={`vein${i}`} style={{position:'absolute',left:(x-left)*width,width:Math.max(1,scale*(alien.form==='basalt'?2.2:1.2)),top:0,bottom:0,backgroundColor:alien.seam}}/>)}
          {alien.form==='spire'&&row%7===3?<View style={{position:'absolute',left:(.33+(row%3)*.12-left)*width,width:Math.max(1,width*.035),top:0,bottom:0,backgroundColor:alien.dark}}/>:null}
        </> : null}
        {building && row % 12 === 0 ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: Math.max(.5, scale), backgroundColor: material.shade, opacity: .3 }}/> : null}
        {windows ? [.25, .6].map(x => <View key={x} style={{ position: 'absolute', left: (x - left) * width, width: width * .13, top: 0, bottom: 0, backgroundColor: material.window, opacity: neon ? .95 : .8 }}/>) : null}
        {building && y > .78 ? <View style={{ position: 'absolute', left: (.43 - left) * width, width: width * .16, top: 0, bottom: 0, backgroundColor: material.shade }}/> : null}
        {structural && row % 8 < 2 ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#b6cbd3' }}/> : null}
        {digital && (building || house || structural || obstacle.kind === 'wreckage') ? <>
          {[.08,.33,.58,.83].map(x => <View key={`panel${x}`} style={{position:'absolute',left:(x-left)*width,width:width*.05,top:0,bottom:0,backgroundColor:'#172a2c',opacity:.45}}/>)}
          {row === 34 || row === 35 ? <View style={{position:'absolute',left:(.08-left)*width,width:width*.2,top:0,bottom:0,backgroundColor:'#c4a16b'}}/> : null}
          {row === 22 ? <View style={{position:'absolute',left:(.71-left)*width,width:width*.1,top:0,bottom:0,backgroundColor:'#9bd5cd'}}/> : null}
        </> : null}
        {damageMarks.flatMap((mark, markIndex) => mark.points.slice(1).flatMap((point, segment) => {
          const start = mark.points[segment];
          if (y < Math.min(start.y, point.y) || y > Math.max(start.y, point.y) || start.y === point.y) return [];
          const x = start.x + (point.x - start.x) * (y-start.y)/(point.y-start.y);
          return [<View key={`scar-${markIndex}-${segment}`} style={{ position: 'absolute', left: (x-left)*width, width: Math.max(1,mark.width*scale), top: 0, bottom: 0, backgroundColor: mark.style === 'bend' ? '#d3e5e7' : mark.style === 'splinter' ? '#352516' : '#15202e' }}/>];
        }))}
        {(obstacle.supports ?? []).filter(support => support.hp < support.maxHp && y > support.y && y < support.y + support.height).map(support => <View key={`support-${support.id}`} style={{ position: 'absolute', left: (support.x + support.width*.5 + Math.sin(y*45)*.035-left)*width, width: Math.max(1,scale*2), top: 0, bottom: 0, backgroundColor: '#e99c75' }}/>)}
        {obstacle.kind === 'wreckage' && y > .6 && y < .8 ? <View style={{ position: 'absolute', left: (.63-left)*width, width: width*.17, top: 0, bottom: 0, backgroundColor: '#15222c' }}/> : null}
        {obstacle.kind === 'rubble' ? Array.from({ length: 7 }, (_, brick) => <View key={`brick${brick}`} style={{ position: 'absolute', left: (brick / 7 - left) * width, width: width * .1, top: 0, bottom: 0, backgroundColor: (brick + Math.floor(row / (substance === 'wood' ? 4 : 9))) % 2 ? MATERIAL_PROFILES[substance].color : material.shade, opacity: .7 }}/>) : null}
        {house ? <>
          {((houseStyle === 0 && y > .52 && y < .7) || (houseStyle === 1 && y > .54 && y < .75) || (houseStyle === 2 && y > .43 && y < .65) || (houseStyle === 3 && ((y > .44 && y < .58) || (y > .7 && y < .84))) || (houseStyle === 4 && y > .52 && y < .72) || (houseStyle === 5 && y > .47 && y < .75) || (houseStyle === 6 && y > .5 && y < .64) || (houseStyle === 7 && y > .47 && y < .7)) ? (houseStyle === 2 || houseStyle === 6 ? [.3] : [.15, .67]).map(x => <View key={x} style={{ position: 'absolute', left: (x - left) * width, width: width * (houseStyle === 2 ? .4 : houseStyle === 6 ? .45 : houseStyle === 1 ? .25 : .18), top: 0, bottom: 0, backgroundColor: material.window }}/>) : null}
          {houseStyle === 0 && y > .22 && y < .34 ? <View style={{ position: 'absolute', left: (.44 - left) * width, width: width * .12, top: 0, bottom: 0, backgroundColor: material.window }}/> : null}
          {houseStyle === 4 && y > .42 && row % 5 === 0 ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: material.shade }}/> : null}
          {(houseStyle === 1 && y > .79 && y < .84) || (houseStyle === 3 && y > .63 && y < .67) || (houseStyle === 5 && y > .82 && y < .86) || (houseStyle === 7 && y > .76 && y < .8) ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: material.light }}/> : null}
          {houseStyle === 7 && y > .8 ? [.1, .35, .6, .85].map(x => <View key={x} style={{ position: 'absolute', left: (x - left) * width, width: width * .08, top: 0, bottom: 0, backgroundColor: material.bark }}/>) : null}
          {y > .72 && houseStyle !== 7 ? <View style={{ position: 'absolute', left: (.43 - left) * width, width: width * .16, top: 0, bottom: 0, backgroundColor: material.shade }}/> : null}
        </> : null}
        {coverDamageSlice(damagePatches,y).map((patch,i)=><View key={`detail-${i}`} style={{position:'absolute',left:(patch.left-left)*width,width:(patch.right-patch.left)*width,top:0,bottom:0,backgroundColor:damageColors[patch.tone],opacity:patch.opacity}}/>)}
      </View>);
        }
    }
    return <View style={{ position: 'absolute', left: (obstacle.x - obstacle.width / 2) * scale, top: obstacle.y * scale, width, height, opacity, transform: collapse ? [{ translateY: height * ((1 - collapse.scaleY) / 2 + collapse.drop) }, { rotate: `${collapse.rotation}rad` }, { scaleY: collapse.scaleY }] : undefined }}>
    {bands}
    {health < .99 ? <View style={{ position: 'absolute', top: -5, left: 0, width, height: 2, backgroundColor: '#101827' }}><View style={{ width: `${health * 100}%`, height: 2, backgroundColor: health > .35 ? material.light : '#FF967F' }}/></View> : null}
  </View>;
}
const NativeCover = React.memo(NativeCoverShape);
export default function ArtilleryBoard({ guided, onGuidance, state: originalState, angle, power, shot: fullShot, practiceShot, selectedWeapon = practiceShot?.weapon, extendedGuide, drone, droneDirection = 1, airDefenseIntercept, target, targeting, shieldFailure, countdown, empStatus, onTarget, progress: fullProgress, scenery, styleMode, backdropUrl, onAim, onTankDoubleTap, disabled, reducedMotion, viewControlsOffset }: ArtilleryBoardProps) {
    const [electricPhase, setElectricPhase] = useState(0);
    const hasEMP = !!empStatus?.disabledIds.length;
    useEffect(() => {
      if (!hasEMP || reducedMotion) return;
      const timer = setInterval(() => setElectricPhase(Date.now() / 3000), 80);
      return () => clearInterval(timer);
    }, [hasEMP, reducedMotion]);

    const { state, description: dodgeDescription } = boardEvasionFrame(originalState, fullShot, fullProgress, reducedMotion);
    const {shot,progress} = shotDisplayFrame(fullShot,fullProgress);
    const moon=moonVisualFrame(fullShot,fullProgress);
    const [viewportWidth, setWidth] = useState(600);
    const [camera, setCamera] = useState({ zoom: 1, x: 0, y: 0 });
    const [panMode, setPanMode] = useState(false);
    const panDrag = useRef<{ x: number; y: number; cameraX: number; cameraY: number } | null>(null);
    const width = viewportWidth * camera.zoom, scale = width / 1000;
    const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
    const updateCamera = (zoom: number, x: number, y: number) => setCamera(clampCamera(zoom, x, y));
    const clearGesture = () => { panDrag.current = null; tankTap.current = null; lastTankTap.current = null; };
    const changeZoom = (delta: number) => {
      clearGesture();
      const next = zoomCamera(camera, delta, state.tanks[state.current]);
      updateCamera(next.zoom, next.x, next.y);
      if (next.zoom <= OVERVIEW_ZOOM + 1e-8) setPanMode(false);
    };
    const tankTap = useRef<{ x: number; y: number; time: number; actor: string; candidate: boolean; moved: boolean } | null>(null);
    const lastTankTap = useRef<{ x: number; y: number; time: number; actor: string } | null>(null);
    const actorKey = `${state.round}:${state.turn}:${state.current}`;
    useEffect(() => { clearGesture(); }, [disabled, actorKey, selectedWeapon]);
    useEffect(() => { clearGesture(); updateCamera(1, 0, 0); setPanMode(false); }, [state.round, state.scene?.seed]);
    const seed = state.scene?.seed ?? 1;
    const noise = (index: number) => {
        let value = Math.imul((seed | 0) ^ (index + 1), 0x45d9f3b);
        value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
        return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
    };
    const activeTank = state.tanks[state.current];
    const shotInFlight = !!shot && !((shot.weapon === 'emp' || shot.weapon === 'bunker') && progress >= 1);
    const canAim = !!(onAim || onTankDoubleTap || onTarget) && !disabled && !shotInFlight && state.phase === 'aim' && !!activeTank?.human && activeTank.hp > 0;
    const aim = (event: GestureResponderEvent) => {
        if (selectedWeapon === 'hellfire' || selectedWeapon === 'guided' || !canAim || !activeTank || width <= 0)
            return;
        const dx = camera.x + event.nativeEvent.locationX / scale - activeTank.x;
        const dy = activeTank.y - 6 - camera.y - event.nativeEvent.locationY / scale;
        const nextAngle = Math.max(5, Math.min(175, Math.round(Math.atan2(Math.max(0, dy), dx) * 180 / Math.PI)));
        const nextPower = Math.max(10, Math.min(100, Math.round(Math.hypot(dx, dy) / 4)));
        onAim?.(nextAngle, nextPower);
    };
    const hitsTank = (x: number, y: number) => {
      const tx = (activeTank.x - camera.x) * scale, ty = (activeTank.y - 6 - camera.y) * scale;
      return Math.abs(x - tx) <= Math.max(22, 22 * scale) && Math.abs(y - ty) <= Math.max(22, 18 * scale) && state.tanks.every((other, i) => i === state.current || other.hp <= 0 || Math.hypot(x - tx, y - ty) < Math.hypot(x - (other.x - camera.x) * scale, y - (other.y - 6 - camera.y) * scale));
    };
    const startGesture = (event: GestureResponderEvent) => {
      if(onGuidance&&!panMode){onGuidance({x:camera.x+event.nativeEvent.locationX/scale,y:camera.y+event.nativeEvent.locationY/scale});return;}
      if (panMode && camera.zoom > OVERVIEW_ZOOM + 1e-8) { clearGesture(); panDrag.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, cameraX: camera.x, cameraY: camera.y }; return; }
      if (!canAim) return;
      const { locationX: x, locationY: y } = event.nativeEvent;
      const candidate = !targeting && hitsTank(x, y);
      tankTap.current = { x, y, time: Date.now(), actor: actorKey, candidate, moved: false };
      if (!candidate) { lastTankTap.current = null; aim(event); }
    };
    const moveGesture = (event: GestureResponderEvent) => {
      if(onGuidance&&!panMode){onGuidance({x:camera.x+event.nativeEvent.locationX/scale,y:camera.y+event.nativeEvent.locationY/scale});return;}
      const pan = panDrag.current;
      if (pan) { updateCamera(camera.zoom, pan.cameraX - (event.nativeEvent.pageX - pan.x) / scale, pan.cameraY - (event.nativeEvent.pageY - pan.y) / scale); return; }
      if (!canAim) return;
      const tap = tankTap.current;
      if (tap && Math.hypot(event.nativeEvent.locationX - tap.x, event.nativeEvent.locationY - tap.y) > 8) { tap.moved = true; lastTankTap.current = null; }
      if (!tap?.candidate) aim(event);
    };
    const finishGesture = (event: GestureResponderEvent) => {
      if (panDrag.current) { clearGesture(); return; }
      const tap = tankTap.current, { locationX: x, locationY: y } = event.nativeEvent;
      if (canAim && tap?.candidate && !tap.moved && tap.actor === actorKey && Date.now() - tap.time <= 350 && Math.hypot(x - tap.x, y - tap.y) <= 8 && hitsTank(x, y)) {
        const previous = lastTankTap.current;
        if (previous && previous.actor === actorKey && Date.now() - previous.time <= 350 && Math.hypot(x - previous.x, y - previous.y) <= 18) { lastTankTap.current = null; onTankDoubleTap?.(); }
        else lastTankTap.current = { x, y, time: Date.now(), actor: actorKey };
      } else { lastTankTap.current = null; if (canAim && tap && !tap.candidate && !tap.moved && tap.actor === actorKey && Date.now() - tap.time <= 500 && Math.hypot(x - tap.x, y - tap.y) <= 8 && selectedWeapon === 'hellfire' && x >= 0 && x <= viewportWidth && y >= 0 && y <= viewportWidth * 560 / 1000) { const worldX = camera.x + x / scale, worldY = camera.y + y / scale; if (worldX >= 0 && worldX <= 1000 && worldY >= 0 && worldY <= 560) onTarget?.({ x: worldX, y: worldY }); } }
      tankTap.current = null;
    };
    const retro = styleMode === 'retro', neon = styleMode === 'neon', realistic = styleMode === 'realistic', digital = styleMode === 'digital';
    const arcade = arcadePalette(scenery);
    const naturalGround = { aurora: '#52665d', sunset: '#967458', crystal: '#726c82', synthwave: '#52665d', forest: '#657350', coast: '#a69e85', alpine: '#858d83', lunar: '#85888c', gasgiant: '#92a9b5', volcanic: '#514644' }[scenery];
    const terrainColor = digital ? '#35453c' : neon ? arcade.earth : realistic ? naturalGround : retro ? ({ aurora: '#005544', sunset: '#aa5500', crystal: '#550088', synthwave: '#880055', forest: '#005500', coast: '#aaaa55', alpine: '#555577', lunar: '#777777', gasgiant: '#557799', volcanic: '#553333' }[scenery]) : scenery === 'sunset' ? '#865259' : scenery === 'crystal' ? '#555583' : ['forest', 'coast', 'alpine', 'lunar', 'gasgiant', 'volcanic'].includes(scenery) ? naturalGround : '#21575e';
    const earthRubble = terrainRubbleFragments(state.terrain, state.baselineTerrain ?? state.terrain);
    const earthRubblePalette = digital ? ['#53675c','#8b9c8c','#263b39'] : neon ? [arcade.stone,arcade.light,arcade.ink] : retro ? ['#777799','#aaaacc','#333344'] : [MATERIALS[scenery].stone,MATERIALS[scenery].light,MATERIALS[scenery].shade];
    const weapon = shot?.weapon ?? 'shell';
    const flightEnd = weapon === 'bunker' ? 0.73 : weapon === 'emp' ? 0.55 : 0.78;
    const impactStart = weapon === 'bunker' ? 0.73 : weapon === 'emp' ? 0.55 : weapon === 'grenade' ? 0.78 : 0.8;
    const burrowIndex = Math.max(0, Math.min((shot?.path.length ?? 1) - 1, shot?.burrowStartIndex ?? (shot?.path.length ?? 1) - 1));
    const hasBurrow = weapon === 'bunker' && !!shot?.burrowStart && shot.burrowStartIndex !== undefined;
    const bunkerAt = !hasBurrow ? Math.max(0, Math.min(1, progress / 0.73)) * ((shot?.path.length ?? 1) - 1) : progress < 0.42 ? Math.max(0, progress / 0.42) * burrowIndex : burrowIndex + Math.min(1, (progress - 0.42) / 0.31) * ((shot?.path.length ?? 1) - 1 - burrowIndex);
    const bunkerIndex = Math.floor(bunkerAt);
    const borePrevious = shot?.path[bunkerIndex], boreNext = shot?.path[Math.min(bunkerIndex + 1, shot.path.length - 1)];
    const boreTip = borePrevious && boreNext ? { x: borePrevious.x + (boreNext.x - borePrevious.x) * (bunkerAt - bunkerIndex), y: borePrevious.y + (boreNext.y - borePrevious.y) * (bunkerAt - bunkerIndex) } : undefined;
    const effectColor = digital ? (weapon === 'emp' || weapon === 'guided' ? '#86cec9' : '#d4ae74') : { guided:'#91efff', shell: '#ffe1a7', burst: '#c7a2ff', quake: '#d4b47c', heavy: '#ff795e', drill: '#c0d28b', emp: '#75e6ff', ricochet: '#d4f56b', airstrike: '#f6b65f', bunker: '#d6b278', shellshock: '#f4dc66', hellfire: '#ffab65', grenade: '#c1cc79', watermelon: '#f66e91' }[weapon];

    const projectileSize = weapon === 'heavy' ? 10 : (weapon === 'drill' || weapon === 'bunker') ? 8 : 6;
    useEffect(() => { if (targeting || selectedWeapon==='guided') { clearGesture(); setPanMode(false); } }, [targeting,selectedWeapon]);
    const empDescription = empStatus && empStatus.remainingTurns > 0 ? state.tanks.filter(tank => tank.hp > 0 && empStatus.disabledIds.includes(tank.id)).map(tank => tank.name).join(', ') : '';
    return <View accessibilityLabel={`Scorch battlefield. Round ${state.round}. ${alienFormationDescription(scenery,state.obstacles)}${dodgeDescription} ${drone ? 'Drone flyover active. ' : ''} ${airDefenseIntercept ? airDefenseIntercept.phase === 'incoming' ? 'Air defense interceptor incoming.' : 'Drone falling.' : ''} ${empDescription ? `EMP disabled: ${empDescription}, ${Math.ceil(empStatus!.remainingTurns)} turns remaining. ` : ''}Cover: ${(state.obstacles ?? []).filter(o => o.hp > 0 && o.kind === 'building' && !alienFormation(scenery,o.kind)).length} buildings, ${(state.obstacles ?? []).filter(o => o.hp > 0 && o.kind === 'rubble').length} rubble piles, ${(state.obstacles ?? []).filter(o => o.hp > 0 && o.kind === 'house' && !alienFormation(scenery,o.kind)).length} houses, ${(state.obstacles ?? []).filter(o => o.hp > 0 && o.kind === 'wreckage').length} wreckage pieces. Use the angle and power controls to aim.`} onLayout={event => setWidth(event.nativeEvent.layout.width)} onStartShouldSetResponder={() => !!onGuidance || canAim || panMode} onMoveShouldSetResponder={() => !!onGuidance || canAim || panMode} onResponderGrant={startGesture} onResponderMove={moveGesture} onResponderRelease={finishGesture} onResponderTerminate={clearGesture} style={[styles.board, { aspectRatio: 1000 / 560, borderRadius: retro ? 0 : 14, backgroundColor: digital ? '#0c1719' : retro ? '#00002a' : neon ? arcade.sky : scenery === 'sunset' ? '#472944' : '#112b45' }]}>
    <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, { overflow: 'hidden', borderRadius: retro ? 0 : 14 }]}><View pointerEvents="none" style={{ position: 'absolute', width, height: 560 * scale, left: -camera.x * scale, top: -camera.y * scale }}>
    <View style={{position:'absolute',left:-250*scale,top:-140*scale,width:1500*scale,height:840*scale,backgroundColor:digital?'#0c1719':retro?'#00002a':neon?arcade.sky:'#112b45'}}/>
    {backdropUrl ? <Image source={{uri:backdropUrl}} resizeMode="cover" style={{position:'absolute',left:-250*scale,top:(-140-840*(digital?0:.36))*scale,width:1500*scale,height:840*scale,opacity:retro||realistic||neon||digital?1:.85}}/> : null}
    {!backdropUrl && !realistic && !digital ? <View style={[styles.moon, { right: '18%', top: '13%', width: width * 0.075, height: width * 0.075, borderRadius: retro ? 0 : width * 0.075, backgroundColor: retro ? '#ffffaa' : neon ? '#ff55dd' : scenery === 'sunset' ? '#ffd292' : '#a8e2e4' }]}/> : null}
    {Array.from({ length: realistic || digital ? 0 : 24 }, (_, i) => <View key={`star${i}`} style={{ position: 'absolute', width: i % 5 === 0 ? 3 : 1, height: i % 5 === 0 ? 3 : 1, backgroundColor: '#e6faff', opacity: 0.4, left: `${noise(i * 2) * 100}%`, top: `${noise(i * 2 + 1) * 52}%` }}/>)}
    {sceneryTerrain(state.terrain).map(({x,y}, i) => <View key={i} style={{ position: 'absolute', left: x * scale, top: y * scale, height: (700-y)*scale, width: width / (state.terrain.length - 1) + 1, backgroundColor: terrainColor, borderTopWidth: 2, borderTopColor: digital ? '#93b8a4' : neon ? arcade.ink : retro ? '#ffffaa' : realistic || ['lunar', 'gasgiant', 'volcanic'].includes(scenery) ? MATERIALS[scenery].light : '#8cd6bc' }}/>)}
    {earthRubble.map((fragment,i)=><View key={`earth-rubble-${i}`} pointerEvents="none" style={{position:'absolute',left:(fragment.x-fragment.width*.5)*scale,top:(fragment.y-fragment.height*.5)*scale,width:fragment.width*scale,height:fragment.height*scale,backgroundColor:earthRubblePalette[fragment.shade],borderTopWidth:Math.max(.5,fragment.height*scale*.22),borderTopColor:earthRubblePalette[1],borderBottomWidth:Math.max(.5,fragment.height*scale*.18),borderBottomColor:earthRubblePalette[2],borderRadius:Math.max(1,fragment.height*scale*.2),transform:[{rotate:`${fragment.tilt}deg`}]}}/>)}
    {digital ? <>

      {Array.from({length:26},(_,i)=>{ const x=-250+i*60, ground=terrainHeight(state.terrain,Math.max(0,Math.min(1000,x))); return <View key={`grid${i}`} style={{position:'absolute',left:x*scale,top:ground*scale,width:Math.max(.5,scale*.7),height:(700-ground)*scale,backgroundColor:'#80bbb21c'}}/>; })}
      {sceneryTerrain(state.terrain).filter((_,i)=>i%3===0).flatMap(({x,y},i)=>[20,48,76,110,150,196].map(depth=><View key={`contour${i}-${depth}`} style={{position:'absolute',left:x*scale,top:(y+depth)*scale,width:width/(state.terrain.length-1)*3+1,height:Math.max(.5,scale),backgroundColor:'#8bb6a52e'}}/>))}
      {Array.from({length:10},(_,i)=><Text key={`coord${i}`} style={{position:'absolute',left:(i*100+4)*scale,top:532*scale,color:'#9bbab283',fontSize:8*scale,fontFamily:'monospace'}}>{String(i*100).padStart(4,'0')}</Text>)}
    </> : null}
    {retro ? Array.from({ length: 100 }, (_, i) => { const x = (i * 97) % 1000; const ground = terrainHeight(state.terrain, x); return <View key={`dither${i}`} style={{ position: 'absolute', left: x * scale, top: (ground + 10 + (i * 31) % Math.max(1, 550 - ground)) * scale, width: 2, height: 2, backgroundColor: '#000022' }}/>; }) : null}
    {(state.obstacles ?? []).filter(obstacle => obstacle.hp > 0).map(obstacle => {
      const collapse = structureCollapseFrame(obstacle.kind === 'bridge' || obstacle.kind === 'tower' ? fullShot : undefined, fullProgress, obstacle.id, reducedMotion);
      const rubbleHeight = Math.max(8, Math.min(84, Math.round(obstacle.height * .35)));
      return <React.Fragment key={obstacle.id}>
        <NativeCover obstacle={obstacle} scale={scale} scenery={scenery} terrain={state.terrain} neon={neon} retro={retro} digital={digital} collapse={collapse} opacity={collapse.opacity}/>
        {collapse.rubbleOpacity > 0 && (obstacle.kind === 'bridge' || obstacle.kind === 'tower') ? <NativeCover obstacle={{ ...obstacle, kind: 'rubble', material: obstacle.material ?? 'metal', supports: undefined, y: obstacle.y + obstacle.height - rubbleHeight, height: rubbleHeight, hp: 30, maxHp: 30 }} scale={scale} scenery={scenery} terrain={state.terrain} neon={neon} retro={retro} digital={digital} opacity={collapse.rubbleOpacity}/> : null}
      </React.Fragment>;
    })}
    {selectedWeapon !== 'airstrike' && selectedWeapon !== 'hellfire' && selectedWeapon !== 'guided' && activeTank?.hp > 0 && !shotInFlight && !disabled && state.phase === 'aim' ? (() => {
      const dots: React.ReactNode[] = [], count = extendedGuide ? 22 : 7, radians = angle * Math.PI / 180;
      for (let step = 1; step <= count; step++) {
        const t = step * .055, x = activeTank.x + Math.cos(radians) * (20 + power * 8 * t) + state.wind * 1.5 * t * t;
        const y = activeTank.y - 6 - Math.sin(radians) * (20 + power * 8 * t) + 110 * t * t;
        if (x < 0 || x > 1000 || y >= terrainHeight(state.terrain, x) || (state.obstacles ?? []).some(o => o.hp > 0 && obstacleContains({ ...o, kind: o.kind ?? 'rock' }, x, y))) break;
        dots.push(<View key={`guide${step}`} style={{ position: 'absolute', left: x * scale - 1.5, top: y * scale - 1.5, width: 3, height: 3, borderRadius: retro ? 0 : 2, backgroundColor: '#e5ffb8', opacity: .85 * (1 - step / (count + 1)) }}/>);
      }
      return dots;
    })() : null}
    {state.tanks.map((tank, i) => {
      const failing = !!shieldFailure?.ids.includes(tank.id) && tank.shield === 0;
      if (tank.shield <= 0 && !failing) return null;
      const color = COLORS[state.teamMode ? (tank.team ?? i % 2) % 2 : i % COLORS.length];
      const frame = failing ? shieldFailureFrame(shieldFailure!.progress, reducedMotion) : { opacity: .25 + .75 * tank.shield / 50, height: 1 };
      const height = 40 * frame.height;
      return <View key={`shield-${tank.id}`} pointerEvents="none" style={{ position: 'absolute', left: tank.x * scale - 32, top: tank.y * scale + 1 - height, width: 60, height, borderTopLeftRadius: 32, borderTopRightRadius: 32, borderWidth: failing ? 2 : 1 + tank.shield / 50, borderBottomWidth: 0, borderColor: color, backgroundColor: color + '18', opacity: frame.opacity }}/>;
    })}
    {state.tanks.map((tank, i) => {
            const color = tank.hp > 0 ? COLORS[state.teamMode ? (tank.team ?? i % 2) % 2 : i % COLORS.length] : '#596273';
            const rotation = i === state.current ? angle : tank.x < 500 ? 45 : 135;
            const words = tank.name.trim().split(/\s+/);
            const initials = (words.length > 1 ? words.slice(0, 2).map(word => word[0]).join('') : tank.name.slice(0, 2)).toUpperCase();
            if (tank.hp <= 0) return <View key={tank.id} accessibilityLabel={`${tank.name}: out`} style={{ position: 'absolute', left: tank.x * scale - 12, top: tank.y * scale - 22, width: 24, height: 24 }}>
              {[-32, 32].map(rotate => <View key={rotate} style={{ position: 'absolute', left: 1, top: 16, width: 22, height: 3, borderRadius: 2, backgroundColor: '#b8c1c8', transform: [{ rotate: `${rotate}deg` }] }}/>)}
              <View style={{ position: 'absolute', left: 5, top: 1, width: 14, height: 13, borderRadius: retro ? 0 : 6, backgroundColor: '#d0d6d8' }}><View style={{ left: 3, top: 5, width: 3, height: 4, backgroundColor: '#25303c', position: 'absolute' }}/><View style={{ right: 3, top: 5, width: 3, height: 4, backgroundColor: '#25303c', position: 'absolute' }}/><View style={{ left: 4, top: 11, width: 6, height: 4, backgroundColor: '#d0d6d8', position: 'absolute' }}/></View>
            </View>;
            return <View key={tank.id} style={{ position: 'absolute', left: tank.x * scale - 20, top: tank.y * scale - 17, width: 40, alignItems: 'center' }}>
        {i === state.current && tank.hp > 0 ? <Text style={{ color, fontSize: 11, position: 'absolute', top: -33 }}>▼</Text> : null}
        <View style={{ width: 35, height: 4, backgroundColor: '#101c30', position: 'absolute', top: -14 }}><View style={{ width: `${Math.max(0, Math.min(100, tank.hp / ARTILLERY_START_HEALTH * 100))}%`, height: 4, backgroundColor: tank.hp > ARTILLERY_START_HEALTH * 0.3 ? color : '#ff737e' }}/></View>
        <View style={{ width: 64, height: 24, marginTop: -4, alignItems: 'center' }}>
          <View style={{ position: 'absolute', top: -12 }}><TankAppearanceVisual appearance={tank.appearance} color={color} styleMode={styleMode} angle={rotation}/></View>
          <Text style={{ position: 'absolute', top: 9, fontSize: 7, color: '#102238', backgroundColor: color, fontWeight: '800' }}>{i + 1}</Text>
        </View>
        <Text numberOfLines={1} style={{ color: '#e6f2ff', backgroundColor: '#071225bb', fontSize: 9, width: width < 600 ? 32 : 85, textAlign: 'center', marginTop: 3 }}>{width < 600 ? initials : tank.name}</Text>
        {state.teamMode && width >= 600 ? <Text style={{ color, fontSize: 9, fontWeight: '700' }}>TEAM {(tank.team ?? i % 2) + 1}</Text> : null}
      </View>;
        })}
    {empStatus && empStatus.remainingTurns > 0 ? state.tanks.filter(tank => tank.hp > 0 && empStatus.disabledIds.includes(tank.id)).map(tank => <React.Fragment key={`empStatus${tank.id}`}>
      {empCurrents(34, electricPhase, reducedMotion).flatMap((points, strand) => points.slice(1).map((p, segment) => {
        const start = points[segment], dx = (p.x - start.x) * scale, dy = (p.y - start.y) * scale * .65, length = Math.hypot(dx, dy);
        return <View key={`${strand}-${segment}`} pointerEvents="none" style={{ position: 'absolute', left: (tank.x + start.x) * scale + dx / 2 - length / 2, top: (tank.y - 8 + start.y * .65) * scale + dy / 2, width: length, height: 1.2, backgroundColor: strand % 3 ? '#8bf3ff' : '#c5a6ff', transform: [{ rotate: `${Math.atan2(dy, dx) * 180 / Math.PI}deg` }] }}/>;
      }))}
      <Text style={{ position: 'absolute', left: Math.max(2, Math.min(width - 122, tank.x * scale - 60)), top: Math.min(width * 560 / 1000 - 32, (tank.y + 32) * scale), width: 120, height: 30, fontSize: 14, lineHeight: 27, fontWeight: '800', textAlign: 'center', color: '#082338', backgroundColor: '#75e6ff', borderWidth: 2, borderColor: '#082338', borderRadius: retro ? 0 : 3 }}>EMP · {tank.empTurns ?? empStatus.remainingTurns} TURN{(tank.empTurns ?? empStatus.remainingTurns) === 1 ? '' : 'S'}</Text>
    </React.Fragment>) : null}
    {airDefenseIntercept ? (() => {
      const { drone: d, missile: m, phase } = airDefenseIntercept;
      const t = Math.max(0, Math.min(1, airDefenseIntercept.progress));
      if (phase === 'falling') return <>
        {Array.from({length: 6}, (_,i) => { const r = (5+i*2.2)*scale; return <View key={`interceptSmoke${i}`} style={{position:'absolute',left:(d.x-i*4)*scale-r,top:(d.y-i*9)*scale-r,width:r*2,height:r*2,borderRadius:retro?0:r,backgroundColor:'#3a4147',opacity:.32-i*.035}}/>; })}
        {!reducedMotion && t < .3 ? <View style={{position:'absolute',left:d.x*scale-(8+t*70)*scale,top:d.y*scale-(8+t*70)*scale,width:(8+t*70)*scale*2,height:(8+t*70)*scale*2,borderRadius:100,borderWidth:2,borderColor:'#fff0bb',opacity:1-t/.3}}/> : null}
      </>;
      if (!m) return null;
      const a = Math.atan2(d.y-m.y,d.x-m.x)*180/Math.PI;
      return <View style={{position:'absolute',left:m.x*scale-65*scale,top:m.y*scale-6*scale,width:75*scale,height:12*scale,transformOrigin:`${65*scale}px ${6*scale}px`,transform:[{rotate:`${a}deg`}]}}>
        <View style={{position:'absolute',left:0,top:5*scale,width:55*scale,height:2*scale,backgroundColor:'#ffce83',opacity:.6}}/>
        <MissileFlame styleMode={styleMode} left={31*scale} top={1.5*scale} length={25*scale} width={9*scale}/><View style={{position:'absolute',left:53*scale,top:2*scale,width:6*scale,height:8*scale,backgroundColor:'#8297a4'}}/>
        <View style={{position:'absolute',left:56*scale,top:3*scale,width:19*scale,height:6*scale,borderRadius:retro?0:4*scale,backgroundColor:'#e6eef2',borderWidth:1,borderColor:'#283c4b'}}/>
      </View>;
    })() : null}
    {(() => {
      const position = airDefenseIntercept?.drone ?? drone;
      const droneScale = Math.max(scale, 28 / 58);
      return position ? <View style={{ position: 'absolute', left: position.x * scale - 29 * droneScale, top: position.y * scale - 12 * droneScale, width: 58 * droneScale, height: 24 * droneScale, transform: [{ scaleX: droneDirection }, { rotate: `${airDefenseIntercept?.phase === 'falling' ? reducedMotion ? 20 : Math.max(0, Math.min(1, airDefenseIntercept.progress)) * 160 : 0}deg` }] }}>
        <View style={{ position: 'absolute', left: 0, top: 10 * droneScale, width: 55 * droneScale, height: 8 * droneScale, backgroundColor: digital ? '#61766b' : neon ? '#efff71' : MATERIALS[scenery].light, borderWidth: 1.25, borderColor: neon ? arcade.ink : '#203c50', borderRadius: retro || digital ? 0 : 6 }}/>
        <View style={{ position: 'absolute', left: 21 * droneScale, top: 0, width: 9 * droneScale, height: 24 * droneScale, backgroundColor: digital ? '#263b36' : neon ? arcade.window : '#91aab8', borderWidth: 1, borderColor: neon ? arcade.ink : '#203c50', transform: [{ rotate: '-35deg' }] }}/>
        {digital ? <><View style={{position:'absolute',left:9*droneScale,top:1*droneScale,width:8*droneScale,height:21*droneScale,backgroundColor:'#263b36',borderWidth:1,borderColor:'#71877b',transform:[{rotate:'-55deg'}]}}/><View style={{position:'absolute',right:4*droneScale,top:12*droneScale,width:4*droneScale,height:2*droneScale,backgroundColor:'#88cec7'}}/></>:null}
      </View> : null;
    })()}
    {selectedWeapon === 'hellfire' && target && !shotInFlight ? <View style={{ position: 'absolute', left: target.x * scale - 12, top: target.y * scale - 12, width: 24, height: 24, borderRadius: retro ? 0 : 12, borderWidth: 2, borderColor: digital ? '#83d4cb' : '#ffedb5', backgroundColor: '#15233355' }}>
      {[0, 90, 180, 270].map(rotation => <View key={rotation} style={{ position: 'absolute', left: 9, top: -7, width: 2, height: 34, transform: [{ rotate: `${rotation}deg` }] }}><View style={{ height: 7, backgroundColor: digital ? '#83d4cb' : '#ffedb5' }}/></View>)}
      {digital ? <><View style={{position:'absolute',left:-9,top:-9,width:38,height:38,borderRadius:19,borderWidth:1,borderColor:'#83d4cb',borderRightColor:'transparent'}}/><View style={{position:'absolute',left:10,top:1,width:1,height:12,backgroundColor:'#83d4cb',transform:[{rotate:'45deg'}]}}/><Text style={{position:'absolute',left:34,top:4,width:36,fontSize:9,fontFamily:'monospace',color:'#b5d9ce'}}>LOCK</Text></>:null}
    </View> : null}

    {moon ? <><Text pointerEvents="none" style={{position:'absolute',top:40*scale,left:0,width,fontSize:Math.min(24,viewportWidth/18),fontWeight:'900',textAlign:'center',color:'#fff1ac',textShadowColor:'#101827',textShadowRadius:3}}>SHOOTING THE MOON</Text>{moon.falling?<View pointerEvents="none" style={{position:'absolute',left:(moon.x-32)*scale,top:(moon.y-32)*scale,width:64*scale,height:64*scale,borderRadius:retro?0:32*scale,backgroundColor:'#d7d8e5',borderColor:'#7d819b',borderWidth:2}}>{[[-10,-12,8],[12,4,10],[-9,15,5],[10,-18,4]].map(([x,y,r],i)=><View key={i} style={{position:'absolute',left:(32+x-r)*scale,top:(32+y-r)*scale,width:r*2*scale,height:r*2*scale,borderRadius:retro?0:r*scale,backgroundColor:'#979bb4'}}/>)}</View>:null}</> : null}
    {airstrikeWarningFrame(shot,progress).map((mark,i)=><View key={`warning${i}`} testID="airstrike-ground-warning" accessibilityLabel="Incoming airstrike impact" pointerEvents="none" style={{position:'absolute',left:(mark.x-mark.radius)*scale,top:(mark.y-7)*scale,width:mark.radius*2*scale,height:14*scale,borderWidth:2,borderColor:missileFlamePalette(styleMode).inner,backgroundColor:'#cf783322',borderRadius:retro?0:mark.radius*scale}}/>)}
    {shot && progress < impactStart && !(hasBurrow && progress >= 0.42) ? (() => {
      const paths = shot.paths?.length ? shot.paths : [shot.path], length = Math.max(...paths.map(path => path.length));
      const at = weapon === 'bunker' ? bunkerIndex : Math.floor(Math.min(1, progress / flightEnd) * (length - 1));
      const visible = weapon === 'shellshock' && shot.splitIndex !== undefined && at < shot.splitIndex ? paths.slice(0, 1) : paths;
      return visible.map((path, i) => { const index = Math.min(at, path.length - 1), head = weapon === 'bunker' ? boreTip : path[index]; if (!head) return null; const previous = path[Math.max(0, index - 1)]; const missile = weapon === 'hellfire' || weapon === 'guided' || weapon === 'airstrike' || weapon === 'bunker';
        if(weapon==='watermelon')return <View key={`watermelon${i}`} style={{position:'absolute',left:head.x*scale-6,top:head.y*scale-6,width:12,height:12,borderRadius:retro?0:6,backgroundColor:'#2e9e5d',borderWidth:2,borderColor:'#115b36',alignItems:'center',justifyContent:'center'}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:'#f45f85'}}/></View>;
        if (weapon === 'grenade') {
          let distance = 0; for (let step = 1; step <= index; step++) distance += Math.hypot(path[step].x - path[step - 1].x, path[step].y - path[step - 1].y);
          const remaining = Math.max(0, (shot.fuseDurationMs ?? 5000) * (1 - Math.min(1, progress / flightEnd)) / 1000).toFixed(1);
          return <View key={`grenade${i}`} style={{ position: 'absolute', left: head.x * scale - 4, top: head.y * scale - 5, width: 8, height: 10 }}>
            <View style={{ width: 8, height: 10, borderRadius: retro ? 0 : 3, backgroundColor: '#718047', borderColor: '#273b26', borderWidth: 1, transform: [{ rotate: `${reducedMotion ? 0 : distance / 6 * 180 / Math.PI}deg` }] }}>
              <View style={{ position: 'absolute', top: 2, left: 0, right: 0, height: 1, backgroundColor: '#273b26' }}/><View style={{ position: 'absolute', top: 5, left: 0, right: 0, height: 1, backgroundColor: '#273b26' }}/><View style={{ position: 'absolute', top: 0, bottom: 0, left: 3, width: 1, backgroundColor: '#273b26' }}/>
              <View style={{ position: 'absolute', top: -3, left: 2, width: 3, height: 3, backgroundColor: '#c1c2a3' }}/><View style={{ position: 'absolute', top: -5, left: 4, width: 3, height: 3, borderRadius: 2, borderWidth: 1, borderColor: '#d7dbc7' }}/>
            </View>
            <Text style={{ position: 'absolute', top: -21, left: -12, width: 32, textAlign: 'center', fontSize: 10, lineHeight: 13, fontWeight: '700', backgroundColor: '#15221ce6', color: '#f6e8b4' }}>{remaining}s</Text>
          </View>;
        }
        return <View key={`projectile${i}`} style={{ position: 'absolute', left: head.x * scale - (missile ? 7 : 3), top: head.y * scale - 3, width: missile ? 14 : projectileSize, height: 6, borderRadius: retro ? 0 : 3, backgroundColor: effectColor, borderWidth: missile ? 1 : 0, borderColor: '#edf4e8', transform: [{ rotate: `${missileHeading(path,index) * 180 / Math.PI}deg` }] }}>{missile ? <MissileFlame styleMode={styleMode} left={-20} top={-1} length={20} width={8}/> : null}</View>;
      });
    })() : null}
    {shot?.weapon === 'shellshock' && shot.splitPoint && shot.splitIndex !== undefined && progress < impactStart && Math.abs(Math.floor(Math.min(1, progress / flightEnd) * (Math.max(...(shot.paths ?? [shot.path]).map(path => path.length)) - 1)) - shot.splitIndex - 4) <= 4 ? <View style={{ position: 'absolute', left: shot.splitPoint.x * scale - 7, top: shot.splitPoint.y * scale - 7, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: effectColor }}/> : null}
    {weapon === 'bunker' && shot?.burrowStart && boreTip && progress >= 0.42 ? (() => {
      const entry = shot.burrowStart, dx = (boreTip.x - entry.x) * scale, dy = (boreTip.y - entry.y) * scale;
      const length = Math.hypot(dx, dy), rotation = Math.atan2(dy, dx) * 180 / Math.PI;
      return <React.Fragment>
        <View style={{ position: 'absolute', left: entry.x * scale + dx / 2 - length / 2, top: entry.y * scale + dy / 2 - 4, width: length, height: 8, backgroundColor: '#211d24', borderWidth: 1, borderColor: '#dfb473', borderRadius: 4, transform: [{ rotate: `${rotation}deg` }] }}><View style={{ position: 'absolute', left: 0, right: 0, top: 2, height: 2, backgroundColor: '#e9bc7788' }}/></View>
        {progress < impactStart ? <React.Fragment>
          <View style={{ position: 'absolute', left: boreTip.x * scale - 4, top: boreTip.y * scale - 4, width: 8, height: 8, borderRadius: retro ? 0 : 4, backgroundColor: '#fff5d6', borderColor: '#d9a460', borderWidth: 1 }}/>
          {Array.from({ length: 7 }, (_, i) => { const phase = reducedMotion ? 0.5 : (progress * 9 + i / 7) % 1; return <View key={i} style={{ position: 'absolute', left: (entry.x + (i - 3) * (4 + phase * 3)) * scale, top: (entry.y - 3 - Math.sin(phase * Math.PI) * (10 + i % 3 * 5)) * scale, width: 3, height: 3, backgroundColor: i % 2 ? '#d7bc91' : '#a78864' }}/>; })}
        </React.Fragment> : null}
      </React.Fragment>;
    })() : null}
    {shot && progress < 0.8 ? shot.bounces?.map((bounce, i) => {
      let nearest = 0, distance = Infinity;
      shot.path.forEach((position, index) => { const d = Math.hypot(position.x - bounce.x, position.y - bounce.y); if (d < distance) { distance = d; nearest = index; } });
      const age = Math.min(1, progress / 0.78) - nearest / Math.max(1, shot.path.length - 1);
      if (age < 0 || age > 0.12) return null;
      const radius = (4 + age * 90) * scale;
      return <View key={`bounce${i}`} style={{ position: 'absolute', left: bounce.x * scale - radius, top: bounce.y * scale - radius / 2, width: radius * 2, height: radius, borderRadius: radius, borderWidth: 1, borderColor: '#e9e59b', opacity: 1 - age / 0.12 }}/>;
    }) : null}
    {shot && progress >= impactStart ? shot.shockwaves?.map((wave, i) => {
      const t = Math.max(0, Math.min(1, (progress - flightEnd) / (1 - flightEnd)));
      const shake = reducedMotion ? 0 : Math.sin(t * 32) * (1 - t) * 1.6 * scale;
      return <View key={`shock${i}`} style={{ position: 'absolute', left: (wave.x - wave.radius) * scale, top: wave.y * scale, width: wave.radius * 2 * scale, height: wave.radius * .5 * scale, overflow: 'hidden' }}>
        {[0, 1, 2].map(ring => { const fraction = reducedMotion ? .35 + ring * .3 : Math.max(0, Math.min(1, t * 1.4 - ring * .19)); const r = wave.radius * scale * fraction; return <View key={ring} style={{ position: 'absolute', left: wave.radius * scale - r + shake, top: -r * .22, width: r * 2, height: r * .7, borderRadius: r, borderWidth: 1, borderColor: ring % 2 ? '#e9c68caa' : '#756149bb' }}/>; })}
        {[0, 1, 2, 3, 4].map(crack => <View key={`crack${crack}`} style={{ position: 'absolute', left: (wave.radius + (crack - 2) * wave.radius * .28) * scale + shake, top: 2, width: 2, height: (15 + crack % 2 * 10) * scale, backgroundColor: '#292722aa', transform: [{ rotate: `${(crack - 2) * 14}deg` }] }}/>) }
      </View>;
    }) : null}
    {shot?.weapon==='watermelon'&&progress>=impactStart?shot.explosions.map((blast,i)=><View key={`melon-splash-${i}`} style={{position:'absolute',left:(blast.x-blast.radius*.6)*scale,top:(blast.y-blast.radius*.6)*scale,width:blast.radius*1.2*scale,height:blast.radius*1.2*scale,borderRadius:blast.radius*scale,backgroundColor:'#ee5e80ba',borderWidth:3,borderColor:'#67b55d'}}/>):null}
    {shot && progress >= impactStart ? shot.explosions.map((blast, i) => {
      const t = Math.max(0, Math.min(1, (progress - flightEnd) / (1 - flightEnd)));
      if (weapon === 'bunker') {
        const phase = reducedMotion ? 0.55 : t, r = blast.radius * (0.35 + phase * 0.8) * scale, entry = shot.burrowStart ?? blast;
        return <React.Fragment key={i}>
          <View style={{ position: 'absolute', left: blast.x * scale - r, top: blast.y * scale - r, width: r * 2, height: r * 2, borderRadius: retro ? 0 : r, backgroundColor: '#ee9a4c77', opacity: reducedMotion ? 1 : 1 - t * 0.45 }}>
            <View style={{ position: 'absolute', left: r * 0.6, top: r * 0.6, width: r * 0.8, height: r * 0.8, borderRadius: retro ? 0 : r, backgroundColor: '#fff3ce' }}/>
            {[0, 1, 2].map(ring => { const rr = blast.radius * (0.3 + phase * 0.75 - ring * 0.13) * scale; return rr > 0 ? <View key={ring} style={{ position: 'absolute', left: r - rr, top: r - rr * 0.8, width: rr * 2, height: rr * 1.6, borderRadius: retro ? 0 : rr, borderWidth: 1.5, borderColor: ring % 2 ? '#e8a764' : '#fff0c1' }}/> : null; })}
            {Array.from({ length: 12 }, (_, j) => { const a = j * 2.399, reach = r * (0.7 + j % 3 * 0.22); return <View key={`shard${j}`} style={{ position: 'absolute', left: r + Math.cos(a) * reach - 2, top: r + Math.sin(a) * reach - 2, width: 4, height: 3, backgroundColor: j % 2 ? '#ffe0a0' : '#b08052', transform: [{ rotate: `${j * 38}deg` }] }}/>; })}
          </View>
          {Array.from({ length: 7 }, (_, j) => { const rise = (reducedMotion ? 0.6 : Math.sin(t * Math.PI / 2)) * (20 + j % 3 * 16), rx = (9 + phase * 7) * scale, ry = (11 + phase * 12) * scale; return <View key={`plume${j}`} style={{ position: 'absolute', left: (entry.x + (j - 3) * (5 + phase * 4)) * scale - rx, top: (entry.y - rise) * scale - ry, width: rx * 2, height: ry * 2, borderRadius: retro ? 0 : ry, backgroundColor: j % 2 ? '#ddc39aaa' : '#a68a67bb', opacity: reducedMotion ? 1 : 1 - t * 0.35 }}/>; })}
        </React.Fragment>;
      }
      if (weapon === 'emp') {
        return <React.Fragment key={i}>{empCurrents(blast.radius, t, reducedMotion).flatMap((points, strand) => points.slice(1).map((point, segment) => {
          const start = points[segment], dx = (point.x - start.x) * scale, dy = (point.y - start.y) * scale, length = Math.hypot(dx, dy);
          return <View key={`${strand}-${segment}`} pointerEvents="none" style={{ position: 'absolute', left: (blast.x + start.x) * scale + dx / 2 - length / 2, top: (blast.y + start.y) * scale + dy / 2, width: length, height: 2, backgroundColor: strand % 3 ? '#96f4ff' : '#c5a6ff', opacity: reducedMotion ? .8 : 1 - t * .85, transform: [{ rotate: `${Math.atan2(dy, dx) * 180 / Math.PI}deg` }] }}/>;
        }))}</React.Fragment>;
      }

      const radius = blast.radius * (0.3 + t * 0.9) * scale;
      return <View key={i} style={{ position: 'absolute', left: blast.x * scale - radius, top: blast.y * scale - radius, width: radius * 2, height: radius * 2, borderRadius: radius, backgroundColor: weapon === 'drill' ? '#a88a6266' : effectColor + '55', borderWidth: weapon === 'drill' ? 0 : 2, borderColor: effectColor, opacity: 1 - t * 0.4 }}>
        {weapon === 'drill' && !reducedMotion ? [0, 1, 2, 3, 4].map(chunk => <View key={chunk} style={{ position: 'absolute', left: radius + Math.cos(Math.PI + chunk * Math.PI / 4) * radius * 0.85, top: radius + Math.sin(Math.PI + chunk * Math.PI / 4) * radius - 3, width: 3, height: 3 + chunk % 2, backgroundColor: chunk % 2 ? '#c5a67b' : '#685945' }}/>) : null}
      </View>;
    }) : null}
    </View>
    </View>
    <LaunchCountdown weapon='hellfire' count={selectedWeapon==='hellfire'?countdown:undefined} x={originalState.tanks[originalState.current].x} y={originalState.tanks[originalState.current].y-43} bounds={{x:camera.x,y:camera.y,width:1000/camera.zoom,height:560/camera.zoom}}/>
    <GuidedMissileOverlay guided={guided} bounds={{x:camera.x,y:camera.y,width:1000/camera.zoom,height:560/camera.zoom}} retro={retro} styleMode={styleMode} reducedMotion={reducedMotion}/>
    <OffscreenProjectiles bounds={{x:camera.x,y:camera.y,width:1000/camera.zoom,height:560/camera.zoom}} points={guided?.phase==='flight'?[{id:'guided-live',x:guided.x,y:guided.y,label:'Guided Missile',color:'#91efff'}]:shotIndicatorPoints(fullShot,fullProgress)}/>
    <View style={{ position: 'absolute', left: viewControlsOffset?.left ?? 8, top: viewControlsOffset?.top ?? 8, flexDirection: 'row', gap: 3, alignItems: 'center', zIndex: 5 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Zoom out" disabled={camera.zoom <= OVERVIEW_ZOOM + 1e-8} onPress={() => changeZoom(-CAMERA_STEP)} style={[styles.viewControl, { opacity: camera.zoom <= OVERVIEW_ZOOM + 1e-8 ? 0.45 : 1 }]}><Text style={styles.viewControlText}>−</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Zoom in" disabled={camera.zoom >= 2.5} onPress={() => changeZoom(CAMERA_STEP)} style={[styles.viewControl, { opacity: camera.zoom >= 2.5 ? 0.45 : 1 }]}><Text style={styles.viewControlText}>+</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Fit whole battlefield" onPress={() => { clearGesture(); updateCamera(1, 0, 0); setPanMode(false); }} style={styles.viewControl}><Text style={styles.viewControlText}>⛶</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Pan battlefield; turn off to aim" accessibilityState={{ selected: panMode, disabled: camera.zoom <= OVERVIEW_ZOOM + 1e-8 }} disabled={camera.zoom <= OVERVIEW_ZOOM + 1e-8} onPress={() => { clearGesture(); setPanMode(value => !value); }} style={[styles.viewControl, { opacity: camera.zoom <= OVERVIEW_ZOOM + 1e-8 ? 0.45 : 1, backgroundColor: panMode ? '#75e6ff' : '#102538' }]}><Text style={[styles.viewControlText, { color: panMode ? '#082338' : '#e7f8ff' }]}>↔</Text></Pressable>
      <Text accessibilityLiveRegion="polite" style={{ color: '#e7f8ff', fontSize: 10, minWidth: 28, textAlign: 'center' }}>{Math.round(camera.zoom / OVERVIEW_ZOOM * 100)}%</Text>
    </View>
    {panMode ? <Text pointerEvents="none" style={{ position: 'absolute', top: (viewControlsOffset?.top ?? 8) + 36, left: viewControlsOffset?.left ?? 8, padding: 3, borderRadius: 5, backgroundColor: '#071724ed', color: '#e7f8ff', fontSize: 12 }}>Drag to pan · turn Pan off to aim</Text> : null}
  </View>;
}
const styles = StyleSheet.create({ viewControl: { width: 32, height: 32, minWidth: 32, minHeight: 32, paddingHorizontal: 0, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#7193a5', borderRadius: 7, backgroundColor: '#102538' }, viewControlText: { color: '#e7f8ff', fontSize: 18, fontWeight: '700' }, board: { width: '100%', borderRadius: 14, overflow: 'visible' }, moon: { position: 'absolute', opacity: 0.7 } });
