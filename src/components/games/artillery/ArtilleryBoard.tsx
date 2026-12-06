import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import type { GestureResponderEvent } from 'react-native';
import { obstacleOutline, obstacleContains } from '../../../engines/artillery-obstacles';
import { terrainHeight, ARTILLERY_START_HEALTH } from '../../../engines/artillery';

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
function NativeCoverShape({ obstacle, scale, scenery, neon, retro, terrain }: {
    obstacle: BoardObstacle;
    terrain: number[];
    scale: number;
    scenery: ArtilleryBoardProps['scenery'];
    neon: boolean;
    retro: boolean;
}) {
    const arcade = arcadePalette(scenery);
    const material = neon ? { ...MATERIALS[scenery], stone: arcade.stone, wall: arcade.stone, light: arcade.light, shade: arcade.ink, window: arcade.window, leaf: arcade.leaf } : retro ? { ...MATERIALS[scenery], stone: '#777799', light: '#aaaaff', shade: '#222244', window: '#ffff55', leaf: '#00aa55' } : MATERIALS[scenery];
    const polygon = obstacleOutline(obstacle.kind);
    const width = obstacle.width * scale, height = obstacle.height * scale;
    const health = Math.max(0, Math.min(1, obstacle.hp / Math.max(1, obstacle.maxHp)));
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
            const tree = obstacle.kind === 'tree', building = obstacle.kind === 'building';
            const snow = (scenery === 'aurora' || scenery === 'alpine') && y < .23 && !building;
            const base = snow ? material.snow : tree ? (y > .76 ? material.bark : material.leaf) : building ? material.wall : material.stone;
            const windows = building && ((y > .34 && y < .43) || (y > .58 && y < .67));
            bands.push(<View key={`${row}-${part}`} style={{ position: 'absolute', left: left * width, top: row * height / rows, width: (right - left) * width, height: height / rows + .3, overflow: 'hidden', backgroundColor: base }}>
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '25%', backgroundColor: snow ? '#FFFFFF44' : material.light, opacity: tree ? .17 : .34 }}/>
        <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: `${24 + Math.sin(y * 7) * 10}%`, backgroundColor: material.shade, opacity: .56 }}/>
        {tree && y < .76 && row % 9 < 2 ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: material.shade, opacity: .3 }}/> : null}
        {!tree && !building && row % 11 === 0 ? <View style={{ position: 'absolute', left: '12%', right: '16%', top: 0, height: Math.max(.5, scale), backgroundColor: material.light, opacity: .32 }}/> : null}
        {building && row % 12 === 0 ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: Math.max(.5, scale), backgroundColor: material.shade, opacity: .3 }}/> : null}
        {windows ? [.25, .6].map(x => <View key={x} style={{ position: 'absolute', left: (x - left) * width, width: width * .13, top: 0, bottom: 0, backgroundColor: material.window, opacity: neon ? .95 : .8 }}/>) : null}
        {building && y > .78 ? <View style={{ position: 'absolute', left: (.43 - left) * width, width: width * .16, top: 0, bottom: 0, backgroundColor: material.shade }}/> : null}
        {health < .99 && y > .16 && y < .85 ? <View style={{ position: 'absolute', left: ((.45 + Math.sin(y * 19) * .06) - left) * width, width: Math.max(1, scale * 1.7), top: 0, bottom: 0, backgroundColor: material.shade }}/> : null}
        {obstacle.kind === 'rubble' ? Array.from({ length: 7 }, (_, brick) => <View key={`brick${brick}`} style={{ position: 'absolute', left: (brick / 7 - left) * width, width: width * .1, top: 0, bottom: 0, backgroundColor: (brick + Math.floor(row / 9)) % 2 ? material.light : material.shade, opacity: .7 }}/>) : null}
      </View>);
        }
    }
    return <View style={{ position: 'absolute', left: (obstacle.x - obstacle.width / 2) * scale, top: obstacle.y * scale, width, height }}>
    {bands}
    {health < .99 ? <View style={{ position: 'absolute', top: -5, left: 0, width, height: 2, backgroundColor: '#101827' }}><View style={{ width: `${health * 100}%`, height: 2, backgroundColor: health > .35 ? material.light : '#FF967F' }}/></View> : null}
  </View>;
}
const NativeCover = React.memo(NativeCoverShape);
export default function ArtilleryBoard({ state, angle, power, shot, practiceShot, selectedWeapon = practiceShot?.weapon, extendedGuide, drone, target, countdown, empStatus, onTarget, progress, scenery, styleMode, backdropUrl, onAim, onTankDoubleTap, disabled, reducedMotion }: ArtilleryBoardProps) {
    const [width, setWidth] = useState(600);
    const scale = width / 1000;
    const tankTap = useRef<{ x: number; y: number; time: number; actor: string; candidate: boolean; moved: boolean } | null>(null);
    const lastTankTap = useRef<{ x: number; y: number; time: number; actor: string } | null>(null);
    const actorKey = `${state.round}:${state.turn}:${state.current}`;
    useEffect(() => { tankTap.current = null; lastTankTap.current = null; }, [disabled, actorKey, selectedWeapon]);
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
        if (selectedWeapon === 'hellfire' || !canAim || !activeTank || width <= 0)
            return;
        const dx = event.nativeEvent.locationX / scale - activeTank.x;
        const dy = activeTank.y - 6 - event.nativeEvent.locationY / scale;
        const nextAngle = Math.max(5, Math.min(175, Math.round(Math.atan2(Math.max(0, dy), dx) * 180 / Math.PI)));
        const nextPower = Math.max(10, Math.min(100, Math.round(Math.hypot(dx, dy) / 4)));
        onAim?.(nextAngle, nextPower);
    };
    const hitsTank = (x: number, y: number) => {
      const tx = activeTank.x * scale, ty = (activeTank.y - 6) * scale;
      return Math.abs(x - tx) <= Math.max(22, 22 * scale) && Math.abs(y - ty) <= Math.max(22, 18 * scale) && state.tanks.every((other, i) => i === state.current || other.hp <= 0 || Math.hypot(x - tx, y - ty) < Math.hypot(x - other.x * scale, y - (other.y - 6) * scale));
    };
    const startGesture = (event: GestureResponderEvent) => {
      if (!canAim) return;
      const { locationX: x, locationY: y } = event.nativeEvent;
      const candidate = hitsTank(x, y);
      tankTap.current = { x, y, time: Date.now(), actor: actorKey, candidate, moved: false };
      if (!candidate) { lastTankTap.current = null; aim(event); }
    };
    const moveGesture = (event: GestureResponderEvent) => {
      if (!canAim) return;
      const tap = tankTap.current;
      if (tap && Math.hypot(event.nativeEvent.locationX - tap.x, event.nativeEvent.locationY - tap.y) > 8) { tap.moved = true; lastTankTap.current = null; }
      if (!tap?.candidate) aim(event);
    };
    const finishGesture = (event: GestureResponderEvent) => {
      const tap = tankTap.current, { locationX: x, locationY: y } = event.nativeEvent;
      if (canAim && tap?.candidate && !tap.moved && tap.actor === actorKey && Date.now() - tap.time <= 350 && Math.hypot(x - tap.x, y - tap.y) <= 8 && hitsTank(x, y)) {
        const previous = lastTankTap.current;
        if (previous && previous.actor === actorKey && Date.now() - previous.time <= 350 && Math.hypot(x - previous.x, y - previous.y) <= 18) { lastTankTap.current = null; onTankDoubleTap?.(); }
        else lastTankTap.current = { x, y, time: Date.now(), actor: actorKey };
      } else { lastTankTap.current = null; if (canAim && tap && !tap.candidate && !tap.moved && tap.actor === actorKey && Date.now() - tap.time <= 500 && Math.hypot(x - tap.x, y - tap.y) <= 8 && selectedWeapon === 'hellfire' && x >= 0 && x <= width && y >= 0 && y <= 560 * scale) onTarget?.({ x: x / scale, y: y / scale }); }
      tankTap.current = null;
    };
    const retro = styleMode === 'retro', neon = styleMode === 'neon', realistic = styleMode === 'realistic';
    const arcade = arcadePalette(scenery);
    const naturalGround = { aurora: '#52665d', sunset: '#967458', crystal: '#726c82', synthwave: '#52665d', forest: '#657350', coast: '#a69e85', alpine: '#858d83', lunar: '#85888c', gasgiant: '#92a9b5', volcanic: '#514644' }[scenery];
    const terrainColor = neon ? arcade.earth : realistic ? naturalGround : retro ? ({ aurora: '#005544', sunset: '#aa5500', crystal: '#550088', synthwave: '#880055', forest: '#005500', coast: '#aaaa55', alpine: '#555577', lunar: '#777777', gasgiant: '#557799', volcanic: '#553333' }[scenery]) : scenery === 'sunset' ? '#865259' : scenery === 'crystal' ? '#555583' : ['forest', 'coast', 'alpine', 'lunar', 'gasgiant', 'volcanic'].includes(scenery) ? naturalGround : '#21575e';
    const weapon = shot?.weapon ?? 'shell';
    const flightEnd = weapon === 'bunker' ? 0.73 : weapon === 'emp' ? 0.55 : 0.78;
    const impactStart = weapon === 'bunker' ? 0.73 : weapon === 'emp' ? 0.55 : 0.8;
    const burrowIndex = Math.max(0, Math.min((shot?.path.length ?? 1) - 1, shot?.burrowStartIndex ?? (shot?.path.length ?? 1) - 1));
    const hasBurrow = weapon === 'bunker' && !!shot?.burrowStart && shot.burrowStartIndex !== undefined;
    const bunkerAt = !hasBurrow ? Math.max(0, Math.min(1, progress / 0.73)) * ((shot?.path.length ?? 1) - 1) : progress < 0.42 ? Math.max(0, progress / 0.42) * burrowIndex : burrowIndex + Math.min(1, (progress - 0.42) / 0.31) * ((shot?.path.length ?? 1) - 1 - burrowIndex);
    const bunkerIndex = Math.floor(bunkerAt);
    const borePrevious = shot?.path[bunkerIndex], boreNext = shot?.path[Math.min(bunkerIndex + 1, shot.path.length - 1)];
    const boreTip = borePrevious && boreNext ? { x: borePrevious.x + (boreNext.x - borePrevious.x) * (bunkerAt - bunkerIndex), y: borePrevious.y + (boreNext.y - borePrevious.y) * (bunkerAt - bunkerIndex) } : undefined;
    const effectColor = { shell: '#ffe1a7', burst: '#c7a2ff', quake: '#d4b47c', heavy: '#ff795e', drill: '#c0d28b', emp: '#75e6ff', ricochet: '#d4f56b', airstrike: '#f6b65f', bunker: '#d6b278', shellshock: '#f4dc66', hellfire: '#ffab65' }[weapon];
    const countdownPosition = target ?? drone;
    const projectileSize = weapon === 'heavy' ? 10 : (weapon === 'drill' || weapon === 'bunker') ? 8 : 6;
    const empDescription = empStatus && empStatus.remainingSeconds > 0 ? state.tanks.filter(tank => tank.hp > 0 && empStatus.disabledIds.includes(tank.id)).map(tank => tank.name).join(', ') : '';
    return <View accessibilityLabel={`Scorch battlefield. Round ${state.round}. ${drone ? 'Drone flyover active. ' : ''} ${empDescription ? `EMP disabled: ${empDescription}, ${Math.ceil(empStatus!.remainingSeconds)} seconds remaining. ` : ''}Cover: ${(state.obstacles ?? []).filter(o => o.hp > 0 && o.kind === 'building').length} buildings, ${(state.obstacles ?? []).filter(o => o.hp > 0 && o.kind === 'rubble').length} rubble piles. Use the angle and power controls to aim.`} onLayout={event => setWidth(event.nativeEvent.layout.width)} onStartShouldSetResponder={() => canAim} onMoveShouldSetResponder={() => canAim} onResponderGrant={startGesture} onResponderMove={moveGesture} onResponderRelease={finishGesture} onResponderTerminate={() => { tankTap.current = null; lastTankTap.current = null; }} style={[styles.board, { aspectRatio: 1000 / 560, borderRadius: retro ? 0 : 14, backgroundColor: retro ? '#00002a' : neon ? arcade.sky : scenery === 'sunset' ? '#472944' : '#112b45' }]}>
    <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
    {backdropUrl ? <Image source={{ uri: backdropUrl }} resizeMode="cover" style={[StyleSheet.absoluteFillObject, { opacity: retro || realistic || neon ? 1 : 0.85 }]}/> : null}
    {!backdropUrl && !realistic ? <View style={[styles.moon, { right: '18%', top: '13%', width: width * 0.075, height: width * 0.075, borderRadius: retro ? 0 : width * 0.075, backgroundColor: retro ? '#ffffaa' : neon ? '#ff55dd' : scenery === 'sunset' ? '#ffd292' : '#a8e2e4' }]}/> : null}
    {Array.from({ length: realistic ? 0 : 24 }, (_, i) => <View key={`star${i}`} style={{ position: 'absolute', width: i % 5 === 0 ? 3 : 1, height: i % 5 === 0 ? 3 : 1, backgroundColor: '#e6faff', opacity: 0.4, left: `${noise(i * 2) * 100}%`, top: `${noise(i * 2 + 1) * 52}%` }}/>)}
    {state.terrain.map((y, i) => <View key={i} style={{ position: 'absolute', left: i * width / (state.terrain.length - 1), top: y * scale, bottom: 0, width: width / (state.terrain.length - 1) + 1, backgroundColor: terrainColor, borderTopWidth: 2, borderTopColor: neon ? arcade.ink : retro ? '#ffffaa' : realistic || ['lunar', 'gasgiant', 'volcanic'].includes(scenery) ? MATERIALS[scenery].light : '#8cd6bc' }}/>)}
    {retro ? Array.from({ length: 100 }, (_, i) => { const x = (i * 97) % 1000; const ground = terrainHeight(state.terrain, x); return <View key={`dither${i}`} style={{ position: 'absolute', left: x * scale, top: (ground + 10 + (i * 31) % Math.max(1, 550 - ground)) * scale, width: 2, height: 2, backgroundColor: '#000022' }}/>; }) : null}
    {(state.obstacles ?? []).filter(obstacle => obstacle.hp > 0).map(obstacle => <NativeCover key={obstacle.id} obstacle={obstacle} scale={scale} scenery={scenery} terrain={state.terrain} neon={neon} retro={retro}/>)}
    {selectedWeapon !== 'airstrike' && selectedWeapon !== 'hellfire' && activeTank?.hp > 0 && !shotInFlight && !disabled && state.phase === 'aim' ? (() => {
      const dots: React.ReactNode[] = [], count = extendedGuide ? 11 : 7, radians = angle * Math.PI / 180;
      for (let step = 1; step <= count; step++) {
        const t = step * .055, x = activeTank.x + Math.cos(radians) * (20 + power * 8 * t) + state.wind * 1.5 * t * t;
        const y = activeTank.y - 6 - Math.sin(radians) * (20 + power * 8 * t) + 110 * t * t;
        if (x < 0 || x > 1000 || y >= terrainHeight(state.terrain, x) || (state.obstacles ?? []).some(o => o.hp > 0 && obstacleContains({ ...o, kind: o.kind ?? 'rock' }, x, y))) break;
        dots.push(<View key={`guide${step}`} style={{ position: 'absolute', left: x * scale - 1.5, top: y * scale - 1.5, width: 3, height: 3, borderRadius: retro ? 0 : 2, backgroundColor: '#e5ffb8', opacity: .85 * (1 - step / (count + 1)) }}/>);
      }
      return dots;
    })() : null}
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
        <View style={{ width: 21, height: 4, position: 'absolute', top: 2, left: 17, backgroundColor: color, transformOrigin: 'left center', transform: [{ rotate: `${-rotation}deg` }] }}/>
        <View style={{ width: 26, height: 11, borderTopLeftRadius: retro ? 0 : 9, borderTopRightRadius: retro ? 0 : 9, backgroundColor: color, borderColor: '#eaffff', borderWidth: neon ? 1 : 0, alignItems: 'center' }}><Text style={{ fontSize: 8, color: '#102131', fontWeight: '800' }}>{i + 1}</Text></View>
        <View style={{ width: 35, height: 9, borderRadius: retro ? 0 : 5, backgroundColor: '#101c30', borderColor: color, borderWidth: neon ? 2 : 1 }}/>
        <Text numberOfLines={1} style={{ color: '#e6f2ff', backgroundColor: '#071225bb', fontSize: 9, width: width < 600 ? 32 : 85, textAlign: 'center', marginTop: 3 }}>{width < 600 ? `${i + 1} ${initials}` : tank.name}</Text>
        {state.teamMode && width >= 600 ? <Text style={{ color, fontSize: 9, fontWeight: '700' }}>TEAM {(tank.team ?? i % 2) + 1}</Text> : null}
      </View>;
        })}
    {empStatus && empStatus.remainingSeconds > 0 ? state.tanks.filter(tank => tank.hp > 0 && empStatus.disabledIds.includes(tank.id)).map(tank => <React.Fragment key={`empStatus${tank.id}`}>
      <View style={{ position: 'absolute', left: tank.x * scale - Math.max(25 * scale, 19), top: (tank.y - 5) * scale - Math.max(17 * scale, 13), width: Math.max(50 * scale, 38), height: Math.max(34 * scale, 26), borderRadius: retro ? 0 : 30, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#89eaff' }}/>
      <Text style={{ position: 'absolute', left: Math.max(2, Math.min(width - 78, tank.x * scale - 38)), top: Math.max(2, tank.y * scale - 72), width: 76, height: 22, fontSize: 12, lineHeight: 20, fontWeight: '800', textAlign: 'center', color: '#b4f4ff', backgroundColor: '#10263eed', borderWidth: 1, borderColor: '#89eaff', borderRadius: retro ? 0 : 3 }}>EMP {Math.ceil(empStatus.remainingSeconds)}s</Text>
    </React.Fragment>) : null}
    {(() => {
      const position = drone;
      const droneScale = Math.max(scale, 28 / 58);
      return position ? <View style={{ position: 'absolute', left: position.x * scale - 29 * droneScale, top: position.y * scale - 12 * droneScale, width: 58 * droneScale, height: 24 * droneScale }}>
        <View style={{ position: 'absolute', left: 0, top: 10 * droneScale, width: 55 * droneScale, height: 8 * droneScale, backgroundColor: neon ? '#efff71' : MATERIALS[scenery].light, borderWidth: 1.25, borderColor: neon ? arcade.ink : '#203c50', borderRadius: retro ? 0 : 6 }}/>
        <View style={{ position: 'absolute', left: 21 * droneScale, top: 0, width: 9 * droneScale, height: 24 * droneScale, backgroundColor: neon ? arcade.window : '#91aab8', borderWidth: 1, borderColor: neon ? arcade.ink : '#203c50', transform: [{ rotate: '-35deg' }] }}/>
      </View> : null;
    })()}
    {selectedWeapon === 'hellfire' && target && !shotInFlight ? <View style={{ position: 'absolute', left: target.x * scale - 12, top: target.y * scale - 12, width: 24, height: 24, borderRadius: retro ? 0 : 12, borderWidth: 2, borderColor: '#ffedb5', backgroundColor: '#15233355' }}>
      {[0, 90, 180, 270].map(rotation => <View key={rotation} style={{ position: 'absolute', left: 9, top: -7, width: 2, height: 34, transform: [{ rotate: `${rotation}deg` }] }}><View style={{ height: 7, backgroundColor: '#ffedb5' }}/></View>)}
    </View> : null}
    {selectedWeapon === 'hellfire' && countdownPosition && !shotInFlight && countdown !== undefined && countdown > 0 ? <Text style={{ position: 'absolute', left: Math.max(0, Math.min(width - 26, countdownPosition.x * scale - 13)), top: Math.max(0, countdownPosition.y * scale + (target ? -43 : 16)), width: 26, height: 24, textAlign: 'center', fontSize: 18, fontWeight: '800', backgroundColor: '#152333', color: '#ffedb5', borderRadius: 4 }}>{Math.ceil(countdown)}</Text> : null}
    {shot && progress < impactStart && !(hasBurrow && progress >= 0.42) ? (() => {
      const paths = shot.paths?.length ? shot.paths : [shot.path], length = Math.max(...paths.map(path => path.length));
      const at = weapon === 'bunker' ? bunkerIndex : Math.floor(Math.min(1, progress / flightEnd) * (length - 1));
      const visible = weapon === 'shellshock' && shot.splitIndex !== undefined && at < shot.splitIndex ? paths.slice(0, 1) : paths;
      return visible.map((path, i) => { const index = Math.min(at, path.length - 1), head = weapon === 'bunker' ? boreTip : path[index]; if (!head) return null; const previous = path[Math.max(0, index - 1)]; const missile = weapon === 'hellfire' || weapon === 'airstrike' || weapon === 'bunker';
        return <View key={`projectile${i}`} style={{ position: 'absolute', left: head.x * scale - (missile ? 7 : 3), top: head.y * scale - 3, width: missile ? 14 : projectileSize, height: 6, borderRadius: retro ? 0 : 3, backgroundColor: effectColor, borderWidth: missile ? 1 : 0, borderColor: '#edf4e8', transform: [{ rotate: `${Math.atan2(head.y - previous.y, head.x - previous.x) * 180 / Math.PI}deg` }] }}>{missile ? <View style={{ position: 'absolute', left: -4, top: 1, width: 4, height: 2, backgroundColor: '#ffd49b' }}/> : null}</View>;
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
        const fieldRadius = blast.radius * scale;
        return <View key={i} style={{ position: 'absolute', left: blast.x * scale - fieldRadius, top: blast.y * scale - fieldRadius, width: fieldRadius * 2, height: fieldRadius * 2, borderRadius: fieldRadius, borderWidth: 1, borderStyle: 'dashed', borderColor: '#adf4ff', backgroundColor: '#67dfff18' }}>
          {[0, 1, 2].map(wave => {
            const fraction = reducedMotion ? 0.3 + wave * 0.3 : Math.max(0, Math.min(1, (t - wave * 0.16) / (0.68 - wave * 0.1)));
            const radius = Math.max(0, fieldRadius - 2) * fraction;
            return fraction > 0 ? <View key={wave} style={{ position: 'absolute', left: fieldRadius - radius - 1, top: fieldRadius - radius - 1, width: radius * 2, height: radius * 2, borderRadius: radius, borderWidth: wave === 0 ? 2 : 1, borderColor: wave === 1 ? '#b6a2ff' : '#75e6ff', opacity: reducedMotion ? 0.75 : 0.9 - fraction * 0.45 }}/> : null;
          })}
          {!reducedMotion ? Array.from({ length: 8 }, (_, spark) => <View key={`spark${spark}`} style={{ position: 'absolute', left: fieldRadius - 2 + Math.cos(spark * Math.PI / 4) * fieldRadius * 0.78, top: fieldRadius - 2 + Math.sin(spark * Math.PI / 4) * fieldRadius * 0.78, width: 3, height: 2, backgroundColor: spark % 2 ? '#b6a2ff' : '#adf4ff', transform: [{ rotate: `${spark * 45}deg` }] }}/>) : null}
        </View>;
      }
      const radius = blast.radius * (0.3 + t * 0.9) * scale;
      return <View key={i} style={{ position: 'absolute', left: blast.x * scale - radius, top: blast.y * scale - radius, width: radius * 2, height: radius * 2, borderRadius: radius, backgroundColor: weapon === 'drill' ? '#a88a6266' : effectColor + '55', borderWidth: weapon === 'drill' ? 0 : 2, borderColor: effectColor, opacity: 1 - t * 0.4 }}>
        {weapon === 'drill' && !reducedMotion ? [0, 1, 2, 3, 4].map(chunk => <View key={chunk} style={{ position: 'absolute', left: radius + Math.cos(Math.PI + chunk * Math.PI / 4) * radius * 0.85, top: radius + Math.sin(Math.PI + chunk * Math.PI / 4) * radius - 3, width: 3, height: 3 + chunk % 2, backgroundColor: chunk % 2 ? '#c5a67b' : '#685945' }}/>) : null}
      </View>;
    }) : null}
    </View>
  </View>;
}
const styles = StyleSheet.create({ board: { width: '100%', borderRadius: 14, overflow: 'hidden' }, moon: { position: 'absolute', opacity: 0.7 } });
