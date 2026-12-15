import {coverDamagePatches,coverDamagePalette} from '../../../utils/artillery-cover-damage';
import {terrainRubbleFragments} from '../../../utils/artillery-terrain-rubble';
import { alienFormation, alienFormationDescription, alienFormationFacets, alienFormationSeams } from '../../../utils/artillery-alien-formations';
import { missileFlamePalette, missileHeading, airstrikeWarningFrame } from '../../../utils/artillery-missile-visuals';
import { tankAppearancePalette, tankAppearanceProfile } from '../../../utils/artillery-tank-appearance';
import {LaunchCountdown} from './LaunchCountdown';
import { structureCollapseFrame } from '../../../utils/artillery-collapse';
import {GuidedMissileOverlay} from './GuidedMissileOverlay';
import {OffscreenProjectiles} from './OffscreenProjectiles';
import {shotIndicatorPoints} from '../../../utils/artillery-offscreen';
import { obstacleDamageMarks, materialDebris } from '../../../engines/artillery-materials';
import { shotDisplayFrame, moonVisualFrame } from '../../../utils/artillery-animation';
import { OVERVIEW_ZOOM, CAMERA_STEP, clampCamera, zoomCamera, sceneryTerrain } from './ArtilleryCamera';
import React, { useEffect, useRef, useState } from 'react';
import { obstacleOutline, obstacleContains } from '../../../engines/artillery-obstacles';
import { ARTILLERY_START_HEALTH } from '../../../engines/artillery';
import { boardEvasionFrame, shieldFailureFrame, empCurrents } from './ArtilleryBoard.types';
import type { ArtilleryBoardProps } from './ArtilleryBoard.types';
export type { ArtilleryBoardProps } from './ArtilleryBoard.types';

function launchCursor(style: ArtilleryBoardProps['styleMode']) {
  const color = { cosmic: '#73E8D0', neon: '#FF73D4', retro: '#FFFF66', realistic: '#FFB568', digital: '#85D7D0' }[style];
  const ring = style === 'retro' ? '<path d="M8 12V8h4m8 0h4v4m0 8v4h-4m-8 0H8v-4"/>' : '<circle cx="16" cy="16" r="9"/>';
  const marks = '<path d="M16 2v8m0 12v8M2 16h8m12 0h8"/>';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><g fill="none" stroke="#092238" stroke-width="4">'+ring+marks+'</g><g fill="none" stroke="'+color+'" stroke-width="2">'+ring+marks+'</g><circle cx="16" cy="16" r="2" fill="'+color+'"/></svg>';
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '") 16 16, crosshair';
}
const W = 1000;
const H = 560;
const COLORS = ['#6cf6d0', '#ffbc62', '#e695ff', '#68b7ff'];
const PALETTES = {
  lunar: { sky: ['#030712', '#17202e'], glow: '#bcc5d1', mountain: '#555d67', earth: ['#85888c', '#42464c'], line: '#c7c9cb' },
  gasgiant: { sky: ['#101c35', '#52657b'], glow: '#e8c38e', mountain: '#5f7688', earth: ['#92a9b5', '#455c6c'], line: '#d3e1e5' },
  volcanic: { sky: ['#140e17', '#4b2829'], glow: '#ed9863', mountain: '#443536', earth: ['#514644', '#242427'], line: '#bb886d' },
  forest: { sky: ['#466b73', '#b3cbb4'], glow: '#b7cca0', mountain: '#496b57', earth: ['#657350', '#343f32'], line: '#bbc2a2' },
  coast: { sky: ['#55889a', '#c6d8d5'], glow: '#e1d7b5', mountain: '#788c88', earth: ['#b0a68b', '#686555'], line: '#d1cbb2' },
  alpine: { sky: ['#507e9b', '#cbdcde'], glow: '#dae7e5', mountain: '#879a9f', earth: ['#858d83', '#454f4e'], line: '#d3dbd2' },
  aurora: { sky: ['#071a35', '#125467'], glow: '#71f7cb', mountain: '#184858', earth: ['#21696b', '#102c43'], line: '#83f3ba' },
  sunset: { sky: ['#351c50', '#df795c'], glow: '#ffcb78', mountain: '#673d65', earth: ['#a45c5b', '#372541'], line: '#ffc27a' },
  crystal: { sky: ['#171c4c', '#554a80'], glow: '#c7a5ff', mountain: '#423d74', earth: ['#7468a0', '#242b55'], line: '#dad2ff' },
  synthwave: { sky: ['#160f35', '#522953'], glow: '#f77acb', mountain: '#38214f', earth: ['#57294f', '#17192f'], line: '#ff8cdb' },
};
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const ARCADE = {
  aurora: { earth: '#69c9ac', deep: '#277f83', light: '#b6f5d7', stone: '#52a6a0', ink: '#183e52', accent: '#e9ffd1', window: '#8df6ed', leaf: '#72d898', sky: '#48bbd4' },
  sunset: { earth: '#df9b46', deep: '#a34c37', light: '#ffd383', stone: '#d8774a', ink: '#4b303b', accent: '#fff0ad', window: '#73d5e5', leaf: '#97b35b', sky: '#f0bd79' },
  crystal: { earth: '#a78bd8', deep: '#63539e', light: '#e0c4ff', stone: '#a88bdb', ink: '#34365b', accent: '#b8fcff', window: '#77eff0', leaf: '#aa96df', sky: '#91dcea' },
  synthwave: { earth: '#875dc5', deep: '#3c3f9c', light: '#bc9aff', stone: '#6967cc', ink: '#212747', accent: '#a7dcff', window: '#55cfff', leaf: '#6491d4', sky: '#638ee0' },
};
const arcadePalette = (scenery: ArtilleryBoardProps['scenery']) => ARCADE[scenery as keyof typeof ARCADE] ?? ARCADE.aurora;
const MATERIALS = {
  lunar: { light: '#b9bcc0', stone: '#83878c', dark: '#454a52', leaf: '#8f969d', leafDark: '#515961', bark: '#72777b', accent: '#d1d3d5', window: '#bacfe0' },
  gasgiant: { light: '#d0dfe3', stone: '#90a7b5', dark: '#475d70', leaf: '#89aeb8', leafDark: '#496e7b', bark: '#927b5a', accent: '#e7c99a', window: '#e6bd78' },
  volcanic: { light: '#928078', stone: '#554b49', dark: '#29282c', leaf: '#78614c', leafDark: '#43392f', bark: '#4c3933', accent: '#db8b58', window: '#ec9b58' },
  forest: { light: '#a2ac92', stone: '#727a68', dark: '#3d493c', leaf: '#587e43', leafDark: '#2f4e2d', bark: '#755b42', accent: '#b6bf99', window: '#d9bb80' },
  coast: { light: '#d4cbb4', stone: '#a29b85', dark: '#686956', leaf: '#87906b', leafDark: '#525c42', bark: '#8b7960', accent: '#e4d9bd', window: '#93b4b7' },
  alpine: { light: '#bfc9c6', stone: '#899491', dark: '#4d5b5b', leaf: '#456b52', leafDark: '#294337', bark: '#75695b', accent: '#e2ebe5', window: '#dbbf87' },
  aurora: { light: '#a3b7b8', stone: '#506a71', dark: '#263b46', leaf: '#3c7a65', leafDark: '#193e39', bark: '#615b4e', accent: '#bfe4e5', window: '#f5d48c' },
  sunset: { light: '#e6bc8b', stone: '#b17e5b', dark: '#67463e', leaf: '#8c9755', leafDark: '#565e37', bark: '#826044', accent: '#e8cd9a', window: '#432f38' },
  crystal: { light: '#c6b9e1', stone: '#86769f', dark: '#403959', leaf: '#b78cc9', leafDark: '#675183', bark: '#77617b', accent: '#d3b8f5', window: '#a8f5d7' },
  synthwave: { light: '#87919a', stone: '#515b68', dark: '#29313d', leaf: '#526b63', leafDark: '#2c4340', bark: '#665d59', accent: '#a0a9b7', window: '#e994c2' },
};

export default function ArtilleryBoard(props: ArtilleryBoardProps) {
  // Camera coordinates are world units; input uses the inverse of the draw transform.
  const [camera, setCamera] = useState({ zoom: 1, x: 0, y: 0 });
  const cameraRef = useRef(camera);
  const [panMode, setPanMode] = useState(false);
  const panDrag = useRef<{ pointer: number; x: number; y: number; cameraX: number; cameraY: number } | null>(null);
  cameraRef.current = camera;
  const updateCamera = (zoom: number, x: number, y: number) => {
    const next = clampCamera(zoom, x, y);
    cameraRef.current = next;
    setCamera(next);
    redrawRef.current();
  };
  const changeZoom = (delta: number) => {
    cancelGesture();
    const tank = props.state.tanks[props.state.current];
    const next = zoomCamera(cameraRef.current, delta, tank);
    updateCamera(next.zoom, next.x, next.y);
    if (next.zoom <= OVERVIEW_ZOOM + 1e-8) setPanMode(false);
  };
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const pixelImageRef = useRef<HTMLCanvasElement | null>(null);
  const redrawRef = useRef<() => void>(() => {});
  const dragging = useRef(false);
  const tankTap = useRef<{ x: number; y: number; time: number; actor: string; candidate: boolean; moved: boolean; pointer: number } | null>(null);
  const lastTankTap = useRef<{ x: number; y: number; time: number; actor: string } | null>(null);
  propsRef.current = props;

  useEffect(() => {
    imageRef.current = null;
    pixelImageRef.current = null;
    redrawRef.current();
    if (!props.backdropUrl) { redrawRef.current(); return; }
    const image = new window.Image();
    let mounted = true;
    image.onload = () => { if (mounted) {
      imageRef.current = image;
      const pixels = document.createElement('canvas'); pixels.width = 320; pixels.height = Math.max(1, Math.round(320 * image.height / image.width));
      const pixelContext = pixels.getContext('2d'); if (pixelContext) { pixelContext.imageSmoothingEnabled = false; pixelContext.drawImage(image, 0, 0, pixels.width, pixels.height); pixelImageRef.current = pixels; }
      redrawRef.current();
    } };
    image.src = props.backdropUrl;
    return () => { mounted = false; image.onload = null; };
  }, [props.backdropUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const ditherTile = document.createElement('canvas'); ditherTile.width = 8; ditherTile.height = 16;
    const tileContext = ditherTile.getContext('2d');
    if (tileContext) { tileContext.fillStyle = '#00000055'; tileContext.fillRect(0, 0, 2, 2); tileContext.fillRect(4, 8, 2, 2); }
    const ditherPattern = ctx.createPattern(ditherTile, 'repeat');
    const draw = () => {
      const { state: originalState, angle, power, shot, selectedWeapon: selection, extendedGuide, drone, airDefenseIntercept, target, countdown, empStatus, progress, styleMode, scenery, disabled } = propsRef.current;
      const { state } = boardEvasionFrame(originalState, shot, progress, propsRef.current.reducedMotion);
      const selectedWeapon = selection ?? propsRef.current.practiceShot?.weapon;
      const shotInFlight = !!shot && !((shot.weapon === 'emp' || shot.weapon === 'bunker') && progress >= 1);
      const p = PALETTES[scenery];
      const arcade = arcadePalette(scenery);
      const neon = styleMode === 'neon';
      const retro = styleMode === 'retro';
      const realistic = styleMode === 'realistic';
      const digital = styleMode === 'digital';
      const naturalEarth = scenery === 'sunset' ? ['#ac815e', '#544234'] : ['forest', 'coast', 'alpine', 'lunar', 'gasgiant', 'volcanic'].includes(scenery) ? p.earth : ['#61716a', '#2c3c3a'];
      const retroGround = { aurora: '#005544', sunset: '#aa5500', crystal: '#550088', synthwave: '#880055', forest: '#005500', coast: '#aaaa55', alpine: '#555577', lunar: '#777777', gasgiant: '#557799', volcanic: '#553333' }[scenery];
      const retroLight = { aurora: '#55ff99', sunset: '#ffff55', crystal: '#ff99ff', synthwave: '#ff55aa', forest: '#aaff55', coast: '#ffffaa', alpine: '#aaffff', lunar: '#cccccc', gasgiant: '#aaffff', volcanic: '#ffaa55' }[scenery];
      const cssScale = Math.max(0.1, canvas.getBoundingClientRect().width / W * cameraRef.current.zoom);
      const compactLabels = cssScale < 0.6;
      const nameSize = Math.max(11, (compactLabels ? 9 : 10) / cssScale);
      const teamSize = Math.max(8, 9 / cssScale);
      const seed = state.scene?.seed ?? 1;
      const noise = (index: number) => {
        let value = Math.imul((seed | 0) ^ (index + 1), 0x45d9f3b);
        value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
        return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
      };
      // Draw in missile-local coordinates: exhaust always extends behind the nozzle.
      const flame = (nozzle: number, length = 22, width = 8) => {
        const colors = missileFlamePalette(styleMode);
        ctx.save(); ctx.shadowBlur = 0;
        [1, .68, .35].forEach((fraction, index) => {
          ctx.fillStyle = [colors.outer, colors.inner, colors.core][index];
          if (retro) ctx.fillRect(nozzle - length * fraction, -width * fraction / 2, length * fraction, width * fraction);
          else { ctx.beginPath(); ctx.moveTo(nozzle, -width * fraction / 2); ctx.lineTo(nozzle - length * fraction, 0); ctx.lineTo(nozzle, width * fraction / 2); ctx.closePath(); ctx.fill(); }
        });
        ctx.restore();
      };
      const tankColor = (index: number) => COLORS[state.teamMode ? (state.tanks[index]?.team ?? index % 2) % 2 : index % COLORS.length];
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const camera = cameraRef.current;
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, digital ? '#0c1719' : neon ? arcade.sky : p.sky[0]);
      sky.addColorStop(1, digital ? '#344744' : neon ? arcade.light : p.sky[1]);
      ctx.fillStyle = retro ? '#00002a' : sky;
      ctx.fillRect(-250, -140, 1500, 840);
      const backdrop = imageRef.current;
      if (backdrop) {
        // One continuous backdrop covers the scenic world; no mirrored edge panels.
        const sceneWidth = 1500, sceneHeight = 840;
        const scale = Math.max(sceneWidth / backdrop.width, sceneHeight / backdrop.height);
        ctx.globalAlpha = retro || realistic || neon || digital ? 1 : 0.9;
        ctx.imageSmoothingEnabled = !retro;
        ctx.drawImage(retro && pixelImageRef.current ? pixelImageRef.current : backdrop,
          -250 + (sceneWidth - backdrop.width * scale) / 2,
          -140 + (sceneHeight - backdrop.height * scale) / 2 - sceneHeight * (digital ? 0 : .36),
          backdrop.width * scale, backdrop.height * scale);
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = 1; ctx.filter = 'none';
        const shade = ctx.createLinearGradient(0, 0, 0, H);
        shade.addColorStop(0, neon ? '#00000000' : realistic ? '#080e2400' : '#080e2410'); shade.addColorStop(1, neon ? '#00000000' : retro || realistic ? '#080e2420' : '#080e2470');
        ctx.fillStyle = shade; ctx.fillRect(-250, -140, 1500, 840);
      }

      // Fixed seeded details remain still while aiming and respect reduced motion.
      for (let i = 0; i < (realistic || digital ? 0 : 84); i++) {
        const x = noise(i * 2) * 1500 - 250;
        const y = noise(i * 2 + 1) * 470 - 140;
        ctx.globalAlpha = retro ? 1 : 0.18 + (i % 5) * 0.12;
        ctx.fillStyle = retro ? (i % 3 ? '#5555aa' : '#ffffaa') : neon ? '#aaffff' : '#e6faff';
        ctx.fillRect(retro ? Math.round(x / 4) * 4 : x, retro ? Math.round(y / 4) * 4 : y, retro ? 3 : i % 11 === 0 ? 2.5 : 1.2, retro ? 3 : i % 11 === 0 ? 2.5 : 1.2);
      }
      ctx.globalAlpha = 1;
      if (!backdrop && !realistic && !digital) {
        const halo = ctx.createRadialGradient(760, 130, 10, 760, 130, 160);
        halo.addColorStop(0, p.glow + '55'); halo.addColorStop(1, p.glow + '00');
        if (!retro) { ctx.fillStyle = halo; ctx.fillRect(590, 0, 340, 300); }
        ctx.fillStyle = retro ? '#ffffaa' : p.glow; ctx.globalAlpha = retro ? 1 : 0.8;
        if (retro) { ctx.fillRect(728, 93, 64, 64); ctx.fillRect(720, 105, 80, 40); }
        else { ctx.beginPath(); ctx.arc(760, 125, 46, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1;
        if (neon || scenery === 'synthwave') {
          ctx.fillStyle = p.sky[0];
          for (let i = 0; i < 5; i++) ctx.fillRect(713, 128 + i * 9, 94, 2 + i);
        } else if (!retro) {
          ctx.strokeStyle = p.glow + '66'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(760, 125, 77, 15, -0.3, 0, Math.PI * 2); ctx.stroke();
        }
        for (let layer = 0; layer < 3; layer++) {
          ctx.beginPath(); ctx.moveTo(-250, 700);
          for (let x = -250; x <= 1250; x += 20) {
            const y = 280 + layer * 32 + Math.sin(x * 0.009 + layer * 3 + noise(180) * 6) * 31 + Math.sin(x * 0.025 + layer + noise(181) * 6) * 17;
            if (retro) { ctx.lineTo(x, Math.round(y / 8) * 8); ctx.lineTo(x + 20, Math.round(y / 8) * 8); } else ctx.lineTo(x, y);
          }
          ctx.lineTo(1250, 700); ctx.closePath();
          ctx.fillStyle = retro ? ['#111144', '#222266', '#333377'][layer] : p.mountain; ctx.globalAlpha = retro ? 1 : 0.25 + layer * 0.18; ctx.fill();
          if (neon) { ctx.strokeStyle = p.glow + '35'; ctx.lineWidth = 1; ctx.stroke(); }
        }
        ctx.globalAlpha = 1;
      }
      if (scenery === 'aurora' && !backdrop && !retro && !realistic && !digital) {
        ctx.save(); ctx.globalAlpha = 0.1; ctx.strokeStyle = '#70ffc9'; ctx.lineWidth = 24;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.moveTo(-50, 100 + i * 15); ctx.bezierCurveTo(250, -40 + i * 20, 450, 240, 1050, 30 + i * 24); ctx.stroke();
        }
        ctx.restore();
      }


      const visualTerrain = sceneryTerrain(state.terrain);
      const terrainPath = () => {
        ctx.beginPath(); ctx.moveTo(-250, 700);
        visualTerrain.forEach(({x,y}) => ctx.lineTo(x, y));
        ctx.lineTo(1250, 700); ctx.closePath();
      };
      terrainPath();
      const ground = ctx.createLinearGradient(0, 270, 0, H);
      ground.addColorStop(0, digital ? '#3a4840' : neon ? arcade.earth : realistic ? naturalEarth[0] : p.earth[0]); ground.addColorStop(1, digital ? '#121e22' : neon ? arcade.deep : realistic ? naturalEarth[1] : p.earth[1]);
      ctx.fillStyle = retro ? retroGround : ground; ctx.fill();
      ctx.save(); terrainPath(); ctx.clip();
      for (let j = 0; j < 7; j++) {
        ctx.beginPath();
        visualTerrain.forEach(({x,y}, i) => {
          const sy = y + 25 + j * 34 + Math.sin(i * 0.08 + j) * 11;
          if (i === 0) ctx.moveTo(x, sy); else ctx.lineTo(x, sy);
        });
        ctx.strokeStyle = digital ? '#8bb6a52e' : neon ? '#173b593b' : retro ? '#00000055' : '#a2d2bd18'; ctx.lineWidth = retro ? 3 : j % 2 ? 2 : 1; ctx.stroke();
      }
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = i % 3 === 0 ? (digital ? '#a2b19a30' : p.glow + '3a') : '#06142635';
        ctx.fillRect(noise(200 + i * 2) * W, 285 + noise(201 + i * 2) * 275, i % 4 + 1, 2);
      }
      if (digital) {
        ctx.lineWidth = .7; ctx.strokeStyle = '#80bbb21c';
        for (let x = -250; x <= 1250; x += 50) { ctx.beginPath(); ctx.moveTo(x, -140); ctx.lineTo(x, 700); ctx.stroke(); }
        for (let y = -100; y <= 700; y += 50) { ctx.beginPath(); ctx.moveTo(-250, y); ctx.lineTo(1250, y); ctx.stroke(); }
        ctx.font = '8px monospace'; ctx.fillStyle = '#9bbab283';
        for (let x = 0; x <= 1000; x += 100) { ctx.fillText(String(x).padStart(4, '0'), x + 4, 535); }
      }
      if (retro && ditherPattern) { ctx.fillStyle = ditherPattern; ctx.fillRect(-250, -140, 1500, 840); }
      ctx.restore();
      ctx.beginPath();
      visualTerrain.forEach(({x,y}, i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.strokeStyle = digital ? '#93b8a4' : neon ? arcade.ink : retro ? retroLight : realistic ? (scenery === 'sunset' ? '#ccb394' : ['forest', 'coast', 'alpine', 'lunar', 'gasgiant', 'volcanic'].includes(scenery) ? p.line : '#a3afa2') : p.line; ctx.lineWidth = neon ? 3.5 : realistic || digital ? 1.5 : 2.5;
      ctx.shadowColor = neon ? '#00eeff' : p.glow; ctx.shadowBlur = neon ? 0 : retro || realistic || digital ? 0 : 4; ctx.stroke(); ctx.shadowBlur = 0;

      const earthRubble = terrainRubbleFragments(state.terrain, state.baselineTerrain ?? state.terrain);
      const rubblePalette = digital ? ['#53675c','#8b9c8c','#263b39'] : neon ? [arcade.stone,arcade.light,arcade.ink] : retro ? ['#777799','#aaaacc','#333344'] : [MATERIALS[scenery].stone,MATERIALS[scenery].light,MATERIALS[scenery].dark];
      for (const fragment of earthRubble) {
        ctx.save(); ctx.translate(fragment.x,fragment.y); ctx.rotate(fragment.tilt*Math.PI/180);
        const w=fragment.width,h=fragment.height;
        ctx.fillStyle=rubblePalette[2];ctx.beginPath();ctx.ellipse(0,h*.48,w*.66,h*.27,0,0,Math.PI*2);ctx.fill();
        ctx.fillStyle=rubblePalette[fragment.shade];ctx.beginPath();ctx.moveTo(-w*.5,h*.3);ctx.lineTo(-w*.3,-h*.38);ctx.lineTo(w*.13,-h*.53);ctx.lineTo(w*.52,-h*.08);ctx.lineTo(w*.4,h*.43);ctx.closePath();ctx.fill();
        ctx.fillStyle=rubblePalette[1];ctx.globalAlpha*=retro?1:.43;ctx.beginPath();ctx.moveTo(-w*.3,-h*.38);ctx.lineTo(w*.13,-h*.53);ctx.lineTo(w*.1,-h*.05);ctx.lineTo(-w*.16,h*.02);ctx.closePath();ctx.fill();
        ctx.restore();
      }

      // Shared silhouettes are also the engine's collision polygons. Materials stay clipped inside.
      (state.obstacles ?? []).filter(obstacle => obstacle.hp > 0).flatMap(obstacle => {
        const collapse = structureCollapseFrame(obstacle.kind === 'bridge' || obstacle.kind === 'tower' ? shot : undefined, progress, obstacle.id, propsRef.current.reducedMotion);
        const entries = [{ obstacle, collapse, opacity: collapse.opacity }];
        if (collapse.rubbleOpacity > 0 && (obstacle.kind === 'bridge' || obstacle.kind === 'tower')) {
          const height = Math.max(8, Math.min(84, Math.round(obstacle.height * .35)));
          entries.push({ obstacle: { ...obstacle, kind: 'rubble', material: obstacle.material ?? 'metal', supports: undefined, y: obstacle.y + obstacle.height - height, height, hp: 30, maxHp: 30 }, collapse: structureCollapseFrame(undefined, 0, obstacle.id), opacity: collapse.rubbleOpacity });
        }
        return entries;
      }).forEach(({ obstacle, collapse, opacity }) => {
        const { width, height } = obstacle;
        const kind = obstacle.kind ?? 'rock';
        const material = digital ? { light: '#8b9c8c', stone: '#4d5d52', dark: '#1b2b2c', accent: '#a4b59a', window: '#8bc9c3', leaf: '#3d5846', leafDark: '#213a30', bark: '#4e5141' } : neon ? { ...MATERIALS[scenery], light: arcade.light, stone: arcade.stone, dark: arcade.ink, accent: arcade.accent, window: arcade.window, leaf: arcade.leaf, leafDark: arcade.deep } : retro ? { ...MATERIALS[scenery], light: retroLight, stone: '#777799', dark: '#222244', accent: '#aaaaff', leaf: '#00aa55', leafDark: '#005533', bark: '#aa5500', window: '#ffff55' } : MATERIALS[scenery];
        const alien = alienFormation(scenery, kind);
        const outline = obstacleOutline(kind);
        let salt = 0;
        for (const character of String(obstacle.id)) salt = Math.imul(salt, 31) + character.charCodeAt(0) | 0;
        const grain = (i: number) => noise(salt + i * 97 + 1000);
        const health = clamp(obstacle.hp / Math.max(1, obstacle.maxHp), 0, 1);
        ctx.save(); ctx.translate(obstacle.x - width / 2, obstacle.y);
        ctx.globalAlpha *= opacity;
        ctx.translate(width / 2, height * (1 + collapse.drop)); ctx.rotate(collapse.rotation); ctx.scale(1, collapse.scaleY); ctx.translate(-width / 2, -height);
        const silhouette = () => {
          ctx.beginPath(); outline.forEach((point, i) => { if (i) ctx.lineTo(point.x * width, point.y * height); else ctx.moveTo(point.x * width, point.y * height); }); ctx.closePath();
        };
        const polygon = (points: number[][], fill: string) => {
          ctx.fillStyle = fill; ctx.beginPath(); points.forEach(([x, y], i) => { if (i) ctx.lineTo(x * width, y * height); else ctx.moveTo(x * width, y * height); }); ctx.closePath(); ctx.fill();
        };
        const localGround = (x: number) => {
          const at = clamp((obstacle.x - width / 2 + x) / W * (state.terrain.length - 1), 0, state.terrain.length - 1);
          const left = Math.floor(at), right = Math.min(left + 1, state.terrain.length - 1);
          return state.terrain[left] + (state.terrain[right] - state.terrain[left]) * (at - left) - obstacle.y;
        };
        const shadowStart = kind === 'tree' ? width * 0.31 : -3;
        const shadowEnd = kind === 'tree' ? width * 0.69 : width + 3;
        ctx.fillStyle = '#07132148'; ctx.beginPath();
        for (let x = shadowStart; x <= shadowEnd; x += 2) { if (x === shadowStart) ctx.moveTo(x, localGround(x)); else ctx.lineTo(x, localGround(x)); }
        for (let x = shadowEnd; x >= shadowStart; x -= 2) ctx.lineTo(x, localGround(x) + 4);
        ctx.closePath(); ctx.fill();
        // Terrain conceals the buried side on slopes; no decorative support changes collision bounds.
        ctx.beginPath(); ctx.moveTo(-1, -H); ctx.lineTo(width + 1, -H);
        ctx.lineTo(width + 1, localGround(width + 1));
        for (let x = width; x >= 0; x -= 2) ctx.lineTo(x, localGround(x));
        ctx.lineTo(-1, localGround(-1)); ctx.closePath(); ctx.clip();
        ctx.save(); silhouette(); ctx.clip();
        const stone = ctx.createLinearGradient(0, 0, width, height);
        stone.addColorStop(0, material.light); stone.addColorStop(0.45, material.stone); stone.addColorStop(1, material.dark);
        ctx.fillStyle = retro ? material.stone : stone; ctx.fillRect(0, 0, width, height);
        if (alien) {
          // Distinct shard/monolith/column geometry remains inside the shared collision outline.
          ctx.fillStyle = alien.base; ctx.fillRect(0,0,width,height);
          alienFormationFacets(alien.form).forEach(facet=>polygon(facet.points,alien[facet.tone]));
          ctx.lineWidth=retro?2:alien.form==='basalt'?2.2:1.2; ctx.strokeStyle=alien.seam;
          alienFormationSeams(alien.form).forEach(points=>{
            ctx.beginPath();points.forEach(([x,y],i)=>{if(i===0)ctx.moveTo(x*width,y*height);else ctx.lineTo(x*width,y*height);});ctx.stroke();
          });
          if(alien.form==='spire') {
            // Small mineral pits distinguish weathered strata from straight crystal faces.
            ctx.fillStyle=alien.dark;
            for(let pit=0;pit<9;pit++){const x=width*(.3+grain(pit+120)*.45),y=height*(.2+grain(pit+160)*.7);ctx.fillRect(x,y,Math.max(1,width*.035),Math.max(1,height*.012));}
          }
        } else if (kind === 'tree') {
          ctx.fillStyle = material.bark; ctx.fillRect(0, 0, width, height);
          ctx.fillStyle = '#211d263b'; ctx.fillRect(width * 0.51, 0, width * 0.1, height);
          ctx.strokeStyle = '#dcc8a366'; ctx.lineWidth = 1;
          for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(width * (0.44 + i * 0.025), height); ctx.lineTo(width * (0.43 + i * 0.026), height * 0.55); ctx.stroke(); }
          const canopy = ctx.createLinearGradient(0, 0, width, height * 0.8);
          canopy.addColorStop(0, material.leaf); canopy.addColorStop(1, material.leafDark);
          ctx.fillStyle = retro ? material.leaf : canopy; ctx.fillRect(0, 0, width, height * 0.79);
          for (let layer = 0; layer < 4; layer++) {
            const top = 0.05 + layer * 0.16;
            polygon([[0.48, top], [0.85, top + 0.23], [0.43, top + 0.19], [0.13, top + 0.23]], layer % 2 ? material.leafDark + '77' : material.leaf + '99');
            ctx.strokeStyle = material.accent + (scenery === 'aurora' || scenery === 'alpine' ? 'ad' : '30'); ctx.lineWidth = scenery === 'aurora' || scenery === 'alpine' ? 2 : 1;
            ctx.beginPath(); ctx.moveTo(width * 0.19, height * (top + 0.17)); ctx.lineTo(width * 0.46, height * (top + 0.035)); ctx.lineTo(width * 0.67, height * (top + 0.15)); ctx.stroke();
          }
          ctx.strokeStyle = material.bark; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(width * 0.5, height * 0.85); ctx.lineTo(width * 0.46, height * 0.58); ctx.moveTo(width * 0.5, height * 0.75); ctx.lineTo(width * 0.27, height * 0.64); ctx.moveTo(width * 0.5, height * 0.69); ctx.lineTo(width * 0.73, height * 0.55); ctx.stroke();
          for (let i = 0; i < 35; i++) { ctx.fillStyle = i % 3 === 0 ? material.accent + '70' : material.leafDark + '70'; ctx.fillRect(grain(i) * width, grain(i + 40) * height * 0.76, 1.8, 1); }
        } else if (kind === 'bridge' || kind === 'tower') {
          ctx.fillStyle = '#566e7c'; ctx.fillRect(0, 0, width, height);
          ctx.strokeStyle = '#c3d4d9'; ctx.lineWidth = 2;
          for (let girder = 0; girder < 6; girder++) {
            const y = height * girder / 6;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
          }
          ctx.strokeStyle = '#273b48'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(width, height); ctx.moveTo(width, 0); ctx.lineTo(0, height); ctx.stroke();
          ctx.fillStyle = '#f3c779';
          for (const support of obstacle.supports ?? []) {
            ctx.fillRect((support.x + support.width / 2) * width - 1, support.y * height, 2, 3);
            if (support.hp < support.maxHp) {
              ctx.strokeStyle = '#e99c75'; ctx.lineWidth = 2;
              ctx.beginPath(); ctx.moveTo(support.x * width, (support.y + .12) * height);
              ctx.lineTo((support.x + support.width * .7) * width, (support.y + .2) * height);
              ctx.lineTo((support.x + support.width * .3) * width, (support.y + .25) * height); ctx.stroke();
            }
          }
        } else if (kind === 'wreckage') {
          ctx.fillStyle = neon ? arcade.ink : '#303a40'; ctx.fillRect(0, 0, width, height);
          polygon([[0,.7],[.4,.42],[.66,.57],[1,.77],[.96,.92],[.1,.91]], neon ? '#9acbd6' : '#829096');
          polygon([[.32,.75],[.4,.08],[.54,.05],[.63,.72]], '#596b74');
          ctx.strokeStyle = '#bac9ca'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(width*.12,height*.75); ctx.lineTo(width*.82,height*.72); ctx.stroke();
          ctx.fillStyle = '#101c25'; ctx.fillRect(width*.63,height*.63,width*.17,height*.16);
          ctx.strokeStyle = '#18232a'; ctx.beginPath(); ctx.moveTo(width*.45,height*.25); ctx.lineTo(width*.56,height*.58); ctx.lineTo(width*.43,height*.85); ctx.stroke();
        } else if (kind === 'rubble') {
          ctx.fillStyle = material.dark; ctx.fillRect(0, 0, width, height);
          for (let block = 0; block < 18; block++) {
            const x = grain(block) * width, y = grain(block + 30) * height;
            const fragment = materialDebris({ ...obstacle, kind }, 3 + grain(block + 50) * 5);
            const bw = fragment.width, bh = fragment.height;
            ctx.save(); ctx.translate(x, y); ctx.rotate((grain(block + 90) - 0.5) * 0.7);
            ctx.fillStyle = block % 3 === 0 ? material.light : fragment.color; ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
            ctx.fillStyle = material.light + '70'; ctx.fillRect(-bw / 2, -bh / 2, bw, 1); ctx.restore();
          }
        } else if (kind === 'house') {
          const variant = (obstacle.houseStyle ?? 0) % 8;
          const roof = variant === 2 || variant === 4 ? material.bark : variant === 6 ? material.accent : material.dark;
          ctx.fillStyle = variant === 4 ? material.bark : variant === 5 ? material.light : material.stone;
          ctx.fillRect(0, 0, width, height);
          polygon([[0, .36], [.5, 0], [1, .36], [1, .43], [0, .43]], roof);
          ctx.strokeStyle = material.light + '99'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(0, height * .37); ctx.lineTo(width, height * .37); ctx.stroke();
          const window = (x: number, y: number, w = .16, h = .17, round = false) => {
            ctx.fillStyle = material.dark; ctx.beginPath(); ctx.roundRect(x * width - 1, y * height - 1, w * width + 2, h * height + 2, round ? w * width / 2 : 0); ctx.fill();
            ctx.fillStyle = material.window; ctx.beginPath(); ctx.roundRect(x * width, y * height, w * width, h * height, round ? w * width / 2 : 0); ctx.fill();
            ctx.strokeStyle = material.light; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo((x + w / 2) * width, y * height); ctx.lineTo((x + w / 2) * width, (y + h) * height); ctx.stroke();
          };
          ctx.fillStyle = material.dark; ctx.beginPath(); ctx.roundRect(width * .43, height * .7, width * .16, height * .3, variant === 5 || variant === 6 ? [width * .08, width * .08, 0, 0] : 0); ctx.fill();
          if (variant === 0) { window(.15, .5); window(.69, .5); window(.43, .22, .14, .12, true); }
          if (variant === 1) { window(.1, .54, .28, .2); window(.66, .54, .25, .2); ctx.fillStyle = material.light; ctx.fillRect(0, height * .8, width, 2); }
          if (variant === 2) { polygon([[.08, .85], [.5, .16], [.92, .85], [.82, .85], [.5, .32], [.18, .85]], material.bark); window(.31, .43, .38, .2); }
          if (variant === 3) { window(.15, .44, .17, .14); window(.68, .44, .17, .14); window(.15, .7, .17, .14); window(.68, .7, .17, .14); ctx.fillStyle = material.light; ctx.fillRect(0, height * .64, width, 2); }
          if (variant === 4) { ctx.strokeStyle = material.dark; for (let row = .43; row < 1; row += .1) { ctx.beginPath(); ctx.moveTo(0, height * row); ctx.lineTo(width, height * row); ctx.stroke(); } window(.12, .52, .22, .19); window(.68, .52, .2, .19); }
          if (variant === 5) { window(.12, .47, .21, .26, true); window(.69, .47, .2, .26, true); ctx.fillStyle = material.dark; ctx.fillRect(0, height * .83, width, 1); for (let x = .07; x < 1; x += .14) ctx.fillRect(width * x, height * .8, 1, height * .13); }
          if (variant === 6) { ctx.strokeStyle = material.light; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(width / 2, height * .76, width * .4, height * .4, 0, Math.PI, Math.PI * 2); ctx.stroke(); window(.2, .5, .6, .13, true); }
          if (variant === 7) { ctx.fillStyle = material.dark; ctx.fillRect(0, height * .78, width, height * .22); ctx.fillStyle = material.bark; for (let x = .1; x < 1; x += .25) ctx.fillRect(width * x, height * .77, width * .08, height * .23); window(.14, .47, .22, .22); window(.65, .47, .22, .22); ctx.fillStyle = material.light; ctx.fillRect(0, height * .77, width, 2); }
        } else if (kind === 'building') {
          ctx.fillStyle = material.dark + '88'; ctx.fillRect(width * 0.74, 0, width * 0.26, height);
          for (let row = 1; row < 8; row++) {
            const y = height * row / 8;
            ctx.strokeStyle = material.dark + '65'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
            for (let col = 0; col < 4; col++) { const x = width * (col + (row % 2) * 0.5) / 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + height / 8); ctx.stroke(); }
          }
          ctx.fillStyle = material.dark; ctx.fillRect(width * 0.42, height * 0.69, width * 0.18, height * 0.31);
          ctx.fillStyle = '#101a27'; ctx.fillRect(width * 0.45, height * 0.72, width * 0.12, height * 0.28);
          for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
            const x = width * (0.17 + col * 0.36), y = height * (0.25 + row * 0.26);
            ctx.fillStyle = material.dark; ctx.fillRect(x - 1.5, y - 1.5, width * 0.13 + 3, height * 0.14 + 3);
            ctx.fillStyle = material.window; ctx.fillRect(x, y, width * 0.13, height * 0.14);
            ctx.fillStyle = '#1c293a88'; ctx.fillRect(x + width * 0.06, y, 1, height * 0.14);
            ctx.fillStyle = material.light; ctx.fillRect(x - 2, y + height * 0.14 + 1, width * 0.13 + 4, 1.5);
          }
          ctx.fillStyle = material.light; ctx.fillRect(0, height * 0.12, width, 2);
          ctx.fillStyle = material.dark + '80'; ctx.fillRect(0, height * 0.15, width, 2);
          for (let i = 0; i < 20; i++) { ctx.fillStyle = i % 2 ? material.light + '40' : material.dark + '50'; ctx.fillRect(grain(i) * width, grain(i + 40) * height, 2 + grain(i + 80) * 3, 1); }
        } else {
          if (kind === 'mountain') {
            polygon([[0.46, 0], [0.35, 0.49], [0.21, 0.77], [0.1, 1], [0.78, 1]], material.light + '55');
            polygon([[0.46, 0], [0.61, 0.55], [0.49, 0.69], [0.78, 1], [1, 1]], material.dark + 'a0');
            if (scenery === 'aurora' || scenery === 'alpine') polygon([[0.46, 0], [0.67, 0.32], [0.51, 0.25], [0.42, 0.34], [0.34, 0.22], [0.24, 0.36]], '#dcebea');
          } else {
            polygon([[0.08, 0.18], [0.56, 0.04], [0.72, 0.32], [0.35, 0.55], [0.02, 0.66]], material.light + '55');
            polygon([[0.72, 0.1], [0.6, 0.55], [0.77, 0.8], [0.62, 1], [1, 1], [1, 0]], material.dark + '80');
          }
          for (let layer = 0; layer < 5; layer++) {
            const y = height * (0.25 + layer * 0.16);
            ctx.strokeStyle = (layer % 2 ? material.dark : material.light) + '65'; ctx.lineWidth = layer % 2 ? 1.7 : 0.8;
            ctx.beginPath(); ctx.moveTo(-3, y); ctx.bezierCurveTo(width * 0.3, y - 4, width * 0.7, y + 5, width + 2, y - 3); ctx.stroke();
          }
          for (let i = 0; i < 45; i++) {
            ctx.fillStyle = (i % 3 === 0 ? material.light : material.dark) + '65';
            ctx.fillRect(grain(i) * width, grain(i + 50) * height, 0.7 + grain(i + 100) * 1.5, 0.8);
          }
          // Moss/frost and mineral seams follow the material rather than outlining the hitbox.
          ctx.strokeStyle = scenery === 'crystal' ? '#d4a8ef99' : scenery === 'aurora' || scenery === 'alpine' ? '#c5dfdb99' : material.accent + '50';
          ctx.lineWidth = scenery === 'aurora' || scenery === 'alpine' ? 2.3 : 1;
          ctx.beginPath(); ctx.moveTo(width * 0.12, height * 0.29); ctx.lineTo(width * 0.37, height * 0.18); ctx.lineTo(width * 0.56, height * 0.23); ctx.stroke();
          ctx.strokeStyle = material.dark + 'bb'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(width * 0.63, height * 0.33); ctx.lineTo(width * 0.5, height * 0.49); ctx.lineTo(width * 0.56, height * 0.66); ctx.lineTo(width * 0.43, height * 0.76); ctx.stroke();
        }
        if (digital && ['building', 'house', 'tower', 'bridge', 'wreckage'].includes(kind)) {
          // Panel seams and identification strips stay inside the collision silhouette.
          ctx.fillStyle = '#182a2c66';
          for (let panel = 0; panel < 4; panel++) ctx.fillRect(width * (.07 + panel * .24), height * .32, width * .13, height * .55);
          ctx.strokeStyle = '#98aea263'; ctx.lineWidth = .7;
          for (let row = 1; row < 5; row++) { ctx.beginPath(); ctx.moveTo(0, height * row / 5); ctx.lineTo(width, height * row / 5); ctx.stroke(); }
          ctx.fillStyle = '#c4a16b'; ctx.fillRect(width * .08, height * .72, width * .2, Math.max(1.5, height * .025));
          ctx.fillStyle = '#9bd5cd'; ctx.fillRect(width * .71, height * .46, width * .09, Math.max(1, height * .025));
        }
        for (const mark of (['building','house','tree','mountain','boulder'].includes(kind)?[]:obstacleDamageMarks({ ...obstacle, kind }))) {
          ctx.strokeStyle = mark.style === 'splinter' ? '#352516' : mark.style === 'bend' ? '#d3e5e7' : '#15202e';
          ctx.lineWidth = mark.width + (1-health);
          ctx.beginPath(); mark.points.forEach((point,index) => index === 0 ? ctx.moveTo(point.x*width,point.y*height) : ctx.lineTo(point.x*width,point.y*height)); ctx.stroke();
        }
        const damageColors=coverDamagePalette(material.light,material.dark,material.bark,retro);
        for(const patch of coverDamagePatches({...obstacle,kind})){
          ctx.save();ctx.globalAlpha*=patch.opacity;polygon(patch.points,damageColors[patch.tone]);ctx.restore();
        }
        ctx.restore();
        silhouette(); ctx.strokeStyle = neon ? arcade.ink : retro ? '#000022' : material.dark + 'b0'; ctx.lineWidth = neon || retro ? 1.5 : 0.8; ctx.stroke();
        if (health < 0.99) { ctx.fillStyle = '#071325bb'; ctx.fillRect(0, -7, width, 3); ctx.fillStyle = health > 0.35 ? '#adcbb2' : '#dc9480'; ctx.fillRect(0, -7, width * health, 3); }
        ctx.restore();
      });

      const active = state.tanks[state.current];
      if (selectedWeapon !== 'airstrike' && selectedWeapon !== 'hellfire' && selectedWeapon !== 'guided' && active && active.hp > 0 && !shotInFlight && !disabled && state.phase === 'aim') {
        const radians = angle * Math.PI / 180;
        // Practice previews 1.21 seconds; standard play retains its short opening guide.
        for (let step = 1; step <= (extendedGuide ? 22 : 7); step++) {
          const t = step * 0.055;
          const x = active.x + Math.cos(radians) * (20 + power * 8 * t) + state.wind * 1.5 * t * t;
          const y = active.y - 6 - Math.sin(radians) * (20 + power * 8 * t) + 110 * t * t;
          const groundY = state.terrain[Math.round(clamp(x / W, 0, 1) * (state.terrain.length - 1))];
          const coverHit = (state.obstacles ?? []).some(o => o.hp > 0 && obstacleContains({ ...o, kind: o.kind ?? 'rock' }, x, y));
          if (x < 0 || x > W || y >= groundY || coverHit) break;
          ctx.globalAlpha = 0.85 * (1 - step / (extendedGuide ? 23 : 8)); ctx.fillStyle = tankColor(state.current);
          ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      state.tanks.forEach((tank, index) => {
        const color = tankColor(index);
        const alive = tank.hp > 0;
        const selected = index === state.current && state.phase === 'aim';
        const turretAngle = (selected ? angle : tank.x < W / 2 ? 48 : 132) * Math.PI / 180;
        ctx.save(); ctx.translate(tank.x, tank.y + 6);
        const failure = propsRef.current.shieldFailure;
        const failing = !!failure?.ids.includes(tank.id) && tank.shield === 0;
        if (tank.shield > 0 || failing) {
          const strength = failing ? 1 : clamp(tank.shield / 50, 0, 1);
          const frame = failing ? shieldFailureFrame(failure!.progress, propsRef.current.reducedMotion) : { opacity: .25 + .75 * strength, height: 1 };
          ctx.save(); ctx.globalAlpha = frame.opacity; ctx.shadowColor = color; ctx.shadowBlur = 8 * strength;
          ctx.fillStyle = color + '18'; ctx.strokeStyle = color; ctx.lineWidth = failing ? Math.max(2.4, 1.6 / cssScale) : .7 + 1.7 * strength;
          ctx.beginPath(); ctx.ellipse(0, -8, 32, 32 * frame.height, 0, Math.PI, Math.PI * 2); ctx.stroke(); ctx.fill();
          ctx.restore();
        }
        if (!alive) {
          ctx.fillStyle = '#1e2332'; ctx.fillRect(-16, -6, 32, 7);
          ctx.strokeStyle = '#b8c1c8'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(10, -15); ctx.moveTo(10, -4); ctx.lineTo(-10, -15); ctx.stroke();
          ctx.fillStyle = '#d0d6d8'; ctx.beginPath(); if (retro) ctx.rect(-7, -23, 14, 13); else ctx.ellipse(0, -17, 8, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-4, -12, 8, 4); ctx.fillStyle = '#25303c'; ctx.fillRect(-5, -19, 3, 4); ctx.fillRect(2, -19, 3, 4); ctx.fillRect(-1, -14, 2, 2);
          ctx.restore(); return;
        }
        ctx.fillStyle = '#020a1860'; ctx.beginPath(); ctx.ellipse(0, 3, 28, 6, 0, 0, Math.PI * 2); ctx.fill();
        if (selected) {
          ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-4, -59); ctx.lineTo(4, -59); ctx.lineTo(0, -53); ctx.closePath(); ctx.fill();
          ctx.shadowColor = color; ctx.shadowBlur = realistic || neon || digital ? 0 : 12;
        }
        const profile = tankAppearanceProfile(tank.appearance);
        const paint = tankAppearancePalette(color, styleMode);
        ctx.shadowBlur = 0;
        profile.parts.forEach(part => {
          ctx.fillStyle = paint[part.tone];
          ctx.strokeStyle = part.tone === 'track' ? color : paint.outline;
          ctx.lineWidth = neon ? 1.5 : .8;
          ctx.beginPath(); ctx.roundRect(part.x, part.y - 6, part.width, part.height, retro ? 0 : part.radius ?? 0); ctx.fill();
          if (part.tone === 'body' || part.tone === 'track') ctx.stroke();
        });
        for (const wheel of [-14,-7,0,7,14]) {
          ctx.fillStyle = paint.panel; ctx.beginPath();
          if (retro) ctx.rect(wheel - 1, -4, 2, 2); else ctx.arc(wheel, -3, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = paint.outline; ctx.lineWidth = 7; ctx.lineCap = retro ? 'square' : 'round';
        ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(Math.cos(turretAngle) * 26, -17 - Math.sin(turretAngle) * 26); ctx.stroke();
        ctx.strokeStyle = digital ? paint.panel : color; ctx.lineWidth = 4; ctx.stroke(); ctx.lineCap = 'butt';
        ctx.fillStyle = color; ctx.fillRect(-4, -14, 8, 7);
        ctx.fillStyle = '#102238'; ctx.font = 'bold 7px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(index + 1), 0, -8);
        ctx.fillStyle = '#061322c0'; ctx.fillRect(-23, -45, 46, 5);
        ctx.fillStyle = tank.hp > ARTILLERY_START_HEALTH * 0.3 ? color : '#ff737e'; ctx.fillRect(-23, -45, 46 * clamp(tank.hp / ARTILLERY_START_HEALTH, 0, 1), 5);
        if (tank.shield > 0) { ctx.fillStyle = '#a3eaff'; ctx.fillRect(-23, -37, 46 * clamp(tank.shield / 50, 0, 1), 2); }
        const maxNameLength = Math.max(4, Math.min(16, Math.floor(150 / (nameSize * 0.6)) - 2));
        const shortName = tank.name.length > maxNameLength ? tank.name.slice(0, maxNameLength - 1) + '…' : tank.name;
        ctx.font = `600 ${nameSize}px ${retro ? 'monospace' : 'system-ui, sans-serif'}`; ctx.textAlign = 'center';
        const words = tank.name.trim().split(/\s+/);
        const initials = (words.length > 1 ? words.slice(0, 2).map(word => word[0]).join('') : tank.name.slice(0, 2)).toUpperCase();
        const label = compactLabels ? initials : shortName;
        const labelWidth = ctx.measureText(label).width;
        ctx.fillStyle = '#071225bb'; ctx.fillRect(-labelWidth / 2 - 4, 13, labelWidth + 8, nameSize + 4);
        ctx.fillStyle = '#ecf8ff'; ctx.fillText(label, 0, 13 + nameSize);
        if (state.teamMode && !compactLabels) {
          ctx.font = `600 ${teamSize}px system-ui, sans-serif`;
          const teamLabel = `TEAM ${(tank.team ?? index % 2) + 1}`;
          const teamWidth = ctx.measureText(teamLabel).width;
          ctx.fillStyle = '#071225bb'; ctx.fillRect(-teamWidth / 2 - 4, 18 + nameSize, teamWidth + 8, teamSize + 4);
          ctx.fillStyle = color; ctx.fillText(teamLabel, 0, 18 + nameSize + teamSize);
        }
        ctx.restore();
      });

      if (empStatus && empStatus.remainingTurns > 0) {

        state.tanks.forEach(tank => {
          if (tank.hp <= 0 || !empStatus.disabledIds.includes(tank.id)) return;
          const turns = tank.empTurns ?? empStatus.remainingTurns;
          ctx.save();
          empCurrents(34, Date.now() / 3000, propsRef.current.reducedMotion).forEach((points, index) => {
            ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(tank.x + p.x, tank.y - 8 + p.y * .65) : ctx.moveTo(tank.x + p.x, tank.y - 8 + p.y * .65));
            ctx.strokeStyle = index % 3 ? '#8bf3ff' : '#c5a6ff'; ctx.lineWidth = 1.2; ctx.shadowColor = '#75e6ff'; ctx.shadowBlur = 5; ctx.stroke();
          });
          ctx.shadowBlur = 0;
          const label = `EMP · ${turns} TURN${turns === 1 ? '' : 'S'}`, fontSize = 14 / cssScale;
          ctx.font = `bold ${fontSize}px sans-serif`;
          const badgeWidth = ctx.measureText(label).width + 12 / cssScale, badgeHeight = 28 / cssScale;
          const x = clamp(tank.x, badgeWidth / 2 + 2 / cssScale, W - badgeWidth / 2 - 2 / cssScale);
          const y = Math.min(H - badgeHeight / 2 - 2 / cssScale, tank.y + 32 + badgeHeight / 2);
          ctx.fillStyle = '#75e6ff'; ctx.fillRect(x - badgeWidth / 2, y - badgeHeight / 2, badgeWidth, badgeHeight);
          ctx.strokeStyle = '#082338'; ctx.lineWidth = 2 / cssScale; ctx.strokeRect(x - badgeWidth / 2, y - badgeHeight / 2, badgeWidth, badgeHeight);
          ctx.fillStyle = '#082338'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y); ctx.restore();
        });
      }
      const intercept = airDefenseIntercept;
      const interceptProgress = clamp(intercept?.progress ?? 0, 0, 1);
      const fallingDrone = intercept?.phase === 'falling';
      if (intercept) {
        const d = intercept.drone;
        ctx.save();
        if (fallingDrone) {
          for (let i = 5; i >= 0; i--) {
            const r = 5 + i * 2.2;
            ctx.fillStyle = `rgba(58,65,71,${.32 - i * .035})`;
            ctx.beginPath(); ctx.arc(d.x - i * 4, d.y - i * 9, r, 0, Math.PI * 2); ctx.fill();
          }
          if (interceptProgress < .3 && !propsRef.current.reducedMotion) {
            const flare = 1 - interceptProgress / .3;
            ctx.globalAlpha = flare; ctx.strokeStyle = '#fff0bb'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(d.x, d.y, 8 + interceptProgress * 70, 0, Math.PI * 2); ctx.stroke();
            for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(d.x + Math.cos(a)*12, d.y + Math.sin(a)*12); ctx.lineTo(d.x + Math.cos(a)*27, d.y + Math.sin(a)*27); ctx.stroke(); }
            ctx.globalAlpha = 1;
          }
        } else if (intercept.missile) {
          const m = intercept.missile, a = Math.atan2(d.y-m.y,d.x-m.x);
          ctx.translate(m.x,m.y); ctx.rotate(a);
          const trail = ctx.createLinearGradient(-65,0,-8,0); trail.addColorStop(0,'#ffb75c00'); trail.addColorStop(1,'#ffce83cc');
          ctx.strokeStyle = trail; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-65,0); ctx.lineTo(-8,0); ctx.stroke();
          ctx.fillStyle = '#e6eef2'; ctx.strokeStyle = '#283c4b'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(10,0); ctx.lineTo(3,-3); ctx.lineTo(-9,-3); ctx.lineTo(-12,-6); ctx.lineTo(-11,0); ctx.lineTo(-12,6); ctx.lineTo(-9,3); ctx.lineTo(3,3); ctx.closePath(); ctx.fill(); ctx.stroke();
          flame(-11, 25, 9);
        }
        ctx.restore();
      }
      const dronePosition = intercept?.drone ?? drone;
      if (dronePosition) {
        ctx.save(); ctx.translate(dronePosition.x, dronePosition.y);
        if (fallingDrone) ctx.rotate(propsRef.current.reducedMotion ? .35 : interceptProgress * 2.8);
        const droneScale = Math.max(1, 28 / (54 * cssScale)); ctx.scale(droneScale * (propsRef.current.droneDirection ?? 1), droneScale);
        ctx.fillStyle = digital ? '#61766b' : retro ? '#aaaaaa' : realistic ? MATERIALS[scenery].light : neon ? '#b1efff' : '#a8bdc9';
        ctx.strokeStyle = neon ? arcade.ink : '#3c5263'; ctx.lineWidth = Math.max(1.5, 1.25 / (cssScale * droneScale));
        ctx.beginPath(); ctx.moveTo(24, 1); ctx.lineTo(4, -4); ctx.lineTo(-9, -12); ctx.lineTo(-15, -12); ctx.lineTo(-8, -2); ctx.lineTo(-22, -1); ctx.lineTo(-26, -6); ctx.lineTo(-30, -6); ctx.lineTo(-27, 4); ctx.lineTo(2, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (digital) { ctx.fillStyle='#263b36'; ctx.beginPath(); ctx.moveTo(-15,-2);ctx.lineTo(-25,-18);ctx.lineTo(-17,-18);ctx.lineTo(12,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#88cec7';ctx.fillRect(16,0,4,2); }
        ctx.fillStyle = '#263c4d'; ctx.fillRect(6, -2, 7, 3); ctx.fillStyle = neon ? '#76ffff' : '#efb375'; ctx.fillRect(-7, 5, 10, 3); ctx.restore();
      }
      if (selectedWeapon === 'hellfire' && target && !shotInFlight) {
        const r = Math.max(13, 11 / cssScale), tick = 6 / cssScale;
        ctx.save(); ctx.strokeStyle = digital ? '#83d4cb' : '#ffedb5'; ctx.lineWidth = 2 / cssScale;
        ctx.shadowColor = '#152333'; ctx.shadowBlur = 3;
        ctx.beginPath(); ctx.arc(target.x, target.y, r, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(target.x + Math.cos(a) * (r - tick / 2), target.y + Math.sin(a) * (r - tick / 2)); ctx.lineTo(target.x + Math.cos(a) * (r + tick), target.y + Math.sin(a) * (r + tick)); ctx.stroke(); }

        if (digital) { ctx.lineWidth = 1 / cssScale; ctx.beginPath(); ctx.arc(target.x,target.y,r*1.6,Math.PI*.15,Math.PI*1.65);ctx.stroke(); ctx.beginPath();ctx.moveTo(target.x,target.y);ctx.lineTo(target.x+r*.8,target.y-r*.8);ctx.stroke();ctx.font=`${9/cssScale}px monospace`;ctx.fillStyle='#b5d9ce';ctx.fillText('LOCK',target.x+r*2,target.y); }
        ctx.restore();
      }

      const moon=moonVisualFrame(shot,progress);
      if(moon){
        ctx.save();ctx.font=`900 ${Math.min(24,canvas.getBoundingClientRect().width/18)/cssScale}px ${retro?'monospace':'system-ui'}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=4/cssScale;ctx.strokeStyle='#101827';ctx.strokeText('SHOOTING THE MOON',500,70);ctx.fillStyle='#fff1ac';ctx.fillText('SHOOTING THE MOON',500,70);
        if(moon.falling){
          ctx.translate(moon.x,moon.y);ctx.shadowColor='#dde5ff';ctx.shadowBlur=retro?0:14;ctx.fillStyle='#d7d8e5';ctx.strokeStyle='#7d819b';ctx.lineWidth=2;
          ctx.beginPath();if(retro)ctx.rect(-29,-29,58,58);else ctx.arc(0,0,32,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.shadowBlur=0;
          for(const [x,y,r] of [[-10,-12,8],[12,4,10],[-9,15,5],[10,-18,4]]){ctx.beginPath();if(retro)ctx.rect(x-r,y-r,r*2,r*2);else ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle='#979bb4';ctx.fill();ctx.strokeStyle='#b7bbcf';ctx.stroke();}
        }ctx.restore();
      }
      const displayFrame = shotDisplayFrame(shot, progress);
      airstrikeWarningFrame(displayFrame.shot, displayFrame.progress).forEach(mark => {
        ctx.save(); ctx.strokeStyle = missileFlamePalette(styleMode).inner; ctx.fillStyle = '#cf783322'; ctx.lineWidth = 2;
        ctx.beginPath(); if (retro) ctx.rect(mark.x-mark.radius, mark.y-6, mark.radius*2, 12); else ctx.ellipse(mark.x, mark.y, mark.radius, 7, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(mark.x-5,mark.y); ctx.lineTo(mark.x+5,mark.y); ctx.moveTo(mark.x,mark.y-4); ctx.lineTo(mark.x,mark.y+4); ctx.stroke(); ctx.restore();
      });
      if (displayFrame.shot && displayFrame.shot.path.length) {
        const {shot, progress} = displayFrame;
        const weapon = shot.weapon ?? 'shell';
        const effects = digital ? { core: '#ecf1db', glow: weapon === 'emp' || weapon === 'guided' ? '#86cec9' : '#d4ae74', edge: '#627c78' } : {
          guided:{core:'#e4f8ff',glow:'#91efff',edge:'#5da2bc'},
          shell: { core: '#fff6d9', glow: '#ffc46b', edge: '#ff7470' },
          burst: { core: '#f4edff', glow: '#c7a2ff', edge: '#9863d9' },
          quake: { core: '#f4e4ae', glow: '#d4b47c', edge: '#9c7957' },
          heavy: { core: '#fff1df', glow: '#ff795e', edge: '#d74556' },
          drill: { core: '#e5f0db', glow: '#c0d28b', edge: '#a17b50' },
          emp: { core: '#e2fcff', glow: '#75e6ff', edge: '#8c9bff' },
          ricochet: { core: '#ffffbb', glow: '#d4f56b', edge: '#e4b84e' },
          bunker: { core: '#fff0ce', glow: '#d6b278', edge: '#907253' },
          shellshock: { core: '#fff7cc', glow: '#f4dc66', edge: '#e49c42' },
          hellfire: { core: '#fff1de', glow: '#ffab65', edge: '#ed614c' },
          airstrike: { core: '#e2eef4', glow: '#f6b65f', edge: '#df7654' },
          watermelon: { core: '#f66e91', glow: '#f25a85', edge: '#55b873' }, grenade: { core: '#fff4c7', glow: '#c1cc79', edge: '#c68a4d' },
        }[weapon];
        const flightEnd = weapon === 'bunker' ? 0.73 : weapon === 'emp' ? 0.55 : 0.78;
        const impactStart = weapon === 'bunker' ? 0.73 : weapon === 'emp' ? 0.55 : weapon === 'grenade' ? 0.78 : 0.8;
        const burrowIndex = clamp(shot.burrowStartIndex ?? shot.path.length - 1, 0, shot.path.length - 1);
        const hasBurrow = weapon === 'bunker' && !!shot.burrowStart && shot.burrowStartIndex !== undefined;
        const bunkerAt = !hasBurrow ? clamp(progress / 0.73, 0, 1) * (shot.path.length - 1) : progress < 0.42 ? clamp(progress / 0.42, 0, 1) * burrowIndex : burrowIndex + clamp((progress - 0.42) / 0.31, 0, 1) * (shot.path.length - 1 - burrowIndex);
        const travel = weapon === 'bunker' ? bunkerAt / Math.max(1, shot.path.length - 1) : clamp(progress / flightEnd, 0, 1);
        shot.bounces?.forEach(bounce => {
          let nearest = 0, distance = Infinity;
          shot.path.forEach((point, i) => { const d = Math.hypot(point.x - bounce.x, point.y - bounce.y); if (d < distance) { distance = d; nearest = i; } });
          const age = travel - nearest / Math.max(1, shot.path.length - 1);
          if (age < 0 || age > 0.12 || progress >= 0.8) return;
          ctx.save(); ctx.globalAlpha = 1 - age / 0.12; ctx.strokeStyle = '#e9e59b'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.ellipse(bounce.x, bounce.y, 4 + age * 90, 2 + age * 40, 0, 0, Math.PI * 2); ctx.stroke();
          if (!propsRef.current.reducedMotion) { ctx.fillStyle = '#cfb883'; for (let i = 0; i < 5; i++) ctx.fillRect(bounce.x + (i - 2) * age * 80, bounce.y - Math.sin(i * 0.7) * age * 110, 2, 2); }
          ctx.restore();
        });
        const allPaths = shot.paths?.length ? shot.paths : [shot.path];
        const splitLength = Math.max(...allPaths.map(path => path.length));
        const splitAt = Math.floor(travel * (splitLength - 1));
        const paths = weapon === 'shellshock' && shot.splitIndex !== undefined && splitAt < shot.splitIndex ? [allPaths[0]] : allPaths;
        if (weapon === 'shellshock' && shot.splitPoint && shot.splitIndex !== undefined && splitAt >= shot.splitIndex && splitAt < shot.splitIndex + 10 && progress < impactStart) {
          ctx.save(); ctx.strokeStyle = effects.glow; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(shot.splitPoint.x, shot.splitPoint.y, 5 + (splitAt - shot.splitIndex) * 1.4, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
        if (weapon === 'bunker' && shot.burrowStart && progress >= 0.42) {
          const entry = shot.burrowStart, index = Math.floor(bunkerAt), next = shot.path[Math.min(index + 1, shot.path.length - 1)], previous = shot.path[index];
          const tip = { x: previous.x + (next.x - previous.x) * (bunkerAt - index), y: previous.y + (next.y - previous.y) * (bunkerAt - index) };
          ctx.save(); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(entry.x, entry.y); for (let i = burrowIndex + 1; i <= index; i++) ctx.lineTo(shot.path[i].x, shot.path[i].y); ctx.lineTo(tip.x, tip.y);
          ctx.strokeStyle = '#211d24'; ctx.lineWidth = Math.max(13, 7 / cssScale); ctx.stroke();
          ctx.strokeStyle = '#e9bc7766'; ctx.lineWidth = Math.max(8, 4 / cssScale); ctx.stroke();
          ctx.strokeStyle = '#ffdf9e'; ctx.lineWidth = Math.max(1.5, 1 / cssScale); ctx.setLineDash([4, 6]); ctx.stroke(); ctx.setLineDash([]);
          if (progress < impactStart) {
            ctx.fillStyle = '#fff5d6'; ctx.beginPath(); ctx.arc(tip.x, tip.y, Math.max(5, 3 / cssScale), 0, Math.PI * 2); ctx.fill();
            for (let i = 0; i < 9; i++) { const phase = propsRef.current.reducedMotion ? 0.5 : (progress * 9 + i / 9) % 1; ctx.fillStyle = i % 2 ? '#d7bc91' : '#a78864'; ctx.fillRect(entry.x + (i - 4) * (3 + phase * 3), entry.y - 3 - Math.sin(phase * Math.PI) * (10 + i % 3 * 5), Math.max(3, 2 / cssScale), Math.max(3, 2 / cssScale)); }
          }
          ctx.restore();
        }
        paths.forEach(path => {
        if (!path.length || (hasBurrow && progress >= 0.42)) return;
        const at = Math.min(path.length - 1, Math.floor(travel * (splitLength - 1)));
        const start = Math.max(0, at - 28);
        for (let i = start + 1; i <= at && weapon !== 'grenade' && (weapon !== 'emp' || progress < impactStart); i++) {
          ctx.globalAlpha = (i - start) / Math.max(1, at - start) * 0.85;
          ctx.strokeStyle = effects.glow; ctx.lineWidth = weapon === 'heavy' ? 4 : weapon === 'emp' ? 1.6 : 2.5;
          ctx.beginPath(); ctx.moveTo(path[i - 1].x, path[i - 1].y); ctx.lineTo(path[i].x, path[i].y); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (progress < impactStart) {
          const next = path[Math.min(at + 1, path.length - 1)];
          const head = weapon === 'bunker' ? { x: path[at].x + (next.x - path[at].x) * (bunkerAt - at), y: path[at].y + (next.y - path[at].y) * (bunkerAt - at) } : path[at]; ctx.fillStyle = effects.core; ctx.shadowColor = effects.glow; ctx.shadowBlur = propsRef.current.reducedMotion ? 5 : 16;
          if (weapon === 'watermelon') {
            const r=Math.max(5,3/cssScale);ctx.save();ctx.translate(head.x,head.y);ctx.rotate(progress*16);
            ctx.shadowBlur=0;ctx.fillStyle='#287b42';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
            ctx.strokeStyle='#82bc65';ctx.lineWidth=1;for(const offset of [-.4,.4]){ctx.beginPath();ctx.ellipse(offset*r,0,r*.36,r,0,0,Math.PI*2);ctx.stroke();}
            ctx.fillStyle='#ed5c78';ctx.beginPath();ctx.arc(0,0,r*.53,0,Math.PI*2);ctx.fill();ctx.restore();
          } else if (weapon === 'grenade') {
            let distance = 0; for (let step = 1; step <= at; step++) distance += Math.hypot(path[step].x - path[step - 1].x, path[step].y - path[step - 1].y);
            const r = Math.max(5, 3 / cssScale);
            ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(propsRef.current.reducedMotion ? 0 : distance / 6); ctx.shadowBlur = 0;
            ctx.fillStyle = '#718047'; ctx.strokeStyle = '#273b26'; ctx.lineWidth = Math.max(1, .7 / cssScale);
            ctx.beginPath(); ctx.roundRect(-r, -r * 1.1, r * 2, r * 2.2, retro ? 0 : r * .6); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.moveTo(-r, -r * .35); ctx.lineTo(r, -r * .35); ctx.moveTo(-r, r * .35); ctx.lineTo(r, r * .35); ctx.stroke();
            ctx.fillStyle = '#c1c2a3'; ctx.fillRect(-r * .4, -r * 1.5, r * .8, r * .5);
            ctx.strokeStyle = '#d7dbc7'; ctx.beginPath(); ctx.arc(r * .5, -r * 1.55, r * .3, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = '#f6cb79'; ctx.fillRect(-r * .1, -r * 1.8, r * .3, r * .3); ctx.restore();
            const remaining = Math.max(0, (shot.fuseDurationMs ?? 5000) * (1 - travel) / 1000).toFixed(1) + 's';
            ctx.save(); ctx.shadowBlur = 0; ctx.font = `700 ${10 / cssScale}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
            const textWidth = ctx.measureText(remaining).width, labelY = head.y - r * 2 - 3 / cssScale;
            ctx.fillStyle = '#15221ce6'; ctx.fillRect(head.x - textWidth / 2 - 2 / cssScale, labelY - 11 / cssScale, textWidth + 4 / cssScale, 12 / cssScale);
            ctx.fillStyle = '#f6e8b4'; ctx.fillText(remaining, head.x, labelY); ctx.restore();
          } else if (weapon === 'airstrike' || weapon === 'hellfire' || weapon === 'guided') {
            const previous = path[Math.max(0, at - 1)];
            ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(missileHeading(path, at));
            ctx.shadowBlur = propsRef.current.reducedMotion ? 0 : 5;
            ctx.fillStyle = '#dbe7ec'; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(2, -3); ctx.lineTo(-6, -3); ctx.lineTo(-6, 3); ctx.lineTo(2, 3); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#738ca0'; ctx.fillRect(-5, -5, 3, 10); ctx.fillStyle = '#d96e43'; ctx.fillRect(1, -2.5, 2, 5);
            flame(-6);
            ctx.restore();
          } else if (weapon === 'heavy' || weapon === 'drill' || weapon === 'bunker') {
            const previous = path[Math.max(0, at - 1)];
            ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(missileHeading(path, at));
            ctx.beginPath(); ctx.moveTo(weapon === 'heavy' ? 8 : 10, 0); ctx.lineTo(3, -4); ctx.lineTo(-6, -4); ctx.lineTo(-6, 4); ctx.lineTo(3, 4); ctx.closePath(); ctx.fill();
            ctx.shadowBlur = 0; ctx.strokeStyle = effects.edge; ctx.lineWidth = 1.5;
            if (weapon === 'drill' || weapon === 'bunker') { for (let stripe = -4; stripe < 4; stripe += 3) { ctx.beginPath(); ctx.moveTo(stripe - 1, -3); ctx.lineTo(stripe + 2, 3); ctx.stroke(); } }
            else { ctx.fillStyle = effects.glow; ctx.fillRect(-5, -3, 5, 6); }
            ctx.restore();
          } else { ctx.beginPath(); if (retro) ctx.rect(head.x - 4, head.y - 4, 8, 8); else ctx.arc(head.x, head.y, 4, 0, Math.PI * 2); ctx.fill(); }
          ctx.shadowBlur = 0;
          if (weapon === 'emp') { ctx.strokeStyle = effects.glow; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(head.x, head.y, 8, 0, Math.PI * 2); ctx.stroke(); }
          // Keep true world coordinates: offscreen shots disappear, then return with their arc.
          // A projectile-colored marker along the top edge looked like a physical ceiling.
        }
        });
        if (progress >= impactStart) {
          const t = clamp((progress - flightEnd) / (1 - flightEnd), 0, 1);
          shot.shockwaves?.forEach(wave => {
            const still = propsRef.current.reducedMotion;
            const shake = still ? 0 : Math.sin(t * 32) * (1 - t) * 1.6;
            ctx.save(); ctx.beginPath(); ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2); ctx.clip();
            ctx.save(); terrainPath(); ctx.clip(); ctx.translate(shake, 0);
            for (let ring = 0; ring < 3; ring++) {
              const fraction = still ? 0.35 + ring * 0.3 : clamp(t * 1.4 - ring * 0.19, 0, 1);
              ctx.strokeStyle = ring % 2 ? '#e9c68caa' : '#756149bb'; ctx.lineWidth = 2;
              ctx.beginPath(); ctx.ellipse(wave.x, wave.y + 3, wave.radius * fraction, wave.radius * fraction * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.strokeStyle = '#292722cc'; ctx.lineWidth = 2;
            for (let crack = 0; crack < 5; crack++) {
              const dx = (crack - 2) * wave.radius * 0.33;
              ctx.beginPath(); ctx.moveTo(wave.x, wave.y + 1); ctx.lineTo(wave.x + dx * 0.45 + shake, wave.y + 10 + crack * 2); ctx.lineTo(wave.x + dx * 0.7, wave.y + 18); ctx.lineTo(wave.x + dx, wave.y + 25 + crack % 2 * 9); ctx.stroke();
            }
            ctx.restore();
            if (!still) for (let dust = 0; dust < 12; dust++) {
              const x = wave.x + (dust / 11 - 0.5) * wave.radius * 1.8;
              const terrainIndex = clamp(x / W * (state.terrain.length - 1), 0, state.terrain.length - 1);
              const groundY = state.terrain[Math.floor(terrainIndex)];
              ctx.fillStyle = dust % 2 ? '#ccb68b99' : '#8b785a99'; ctx.fillRect(x + shake, groundY - 3 - Math.sin(t * Math.PI) * (5 + dust % 4 * 3), 3, 2);
            }
            ctx.restore();
          });
          shot.explosions.forEach((blast, blastIndex) => {
            const radius = blast.radius * (0.3 + t * 0.9);
            if (weapon === 'watermelon') {
              ctx.save();ctx.globalAlpha=Math.max(.12,1-t*.65);
              ctx.fillStyle='#ef5b7b';ctx.beginPath();ctx.arc(blast.x,blast.y,radius*.68,0,Math.PI*2);ctx.fill();
              ctx.strokeStyle='#66b65f';ctx.lineWidth=4;ctx.beginPath();ctx.arc(blast.x,blast.y,radius*.75,0,Math.PI*2);ctx.stroke();
              for(let seed=0;seed<11;seed++){const a=seed*2.399;const d=radius*(.2+seed%3*.2);ctx.fillStyle=seed%3?'#213b2b':'#f7e4bd';ctx.beginPath();ctx.ellipse(blast.x+Math.cos(a)*d,blast.y+Math.sin(a)*d,2.2,1.2,a,0,Math.PI*2);ctx.fill();}
              ctx.restore();return;
            }
            if (weapon === 'emp') {
              const still = propsRef.current.reducedMotion;
              ctx.save();
              ctx.globalAlpha = still ? .8 : Math.max(0, 1 - t * .85);
              ctx.shadowColor = '#75e6ff'; ctx.shadowBlur = 12;
              empCurrents(blast.radius, t, still).forEach((points, index) => {
                ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(blast.x + p.x, blast.y + p.y) : ctx.moveTo(blast.x + p.x, blast.y + p.y));
                ctx.strokeStyle = index % 3 ? '#75e6ff' : '#c5a6ff'; ctx.lineWidth = 3; ctx.stroke();
                ctx.strokeStyle = '#e8fcff'; ctx.lineWidth = .8; ctx.stroke();
              });
              for (let wisp = 0; wisp < 7; wisp++) {
                const a = wisp * Math.PI * 2 / 7 + (still ? 0 : t * .6);
                ctx.beginPath(); ctx.strokeStyle = wisp % 2 ? '#a59bff' : '#8bf3ff'; ctx.lineWidth = 1.3;
                ctx.arc(blast.x, blast.y, blast.radius * (.7 + wisp % 3 * .1), a, a + .3); ctx.stroke();
              }
              ctx.restore(); return;
            }
            if (weapon === 'bunker') {
              const still = propsRef.current.reducedMotion, phase = still ? 0.55 : t;
              const r = blast.radius * (0.35 + phase * 0.8);
              ctx.save(); ctx.globalAlpha = still ? 1 : 1 - t * 0.45;
              const flash = ctx.createRadialGradient(blast.x, blast.y, 0, blast.x, blast.y, r);
              flash.addColorStop(0, '#fffbe9'); flash.addColorStop(0.25, '#ffe5a8'); flash.addColorStop(0.6, '#ee9a4cbb'); flash.addColorStop(1, '#d76c3500');
              ctx.fillStyle = flash; ctx.beginPath(); ctx.arc(blast.x, blast.y, r, 0, Math.PI * 2); ctx.fill();
              for (let ring = 0; ring < 3; ring++) { const rr = blast.radius * (0.3 + phase * 0.75 - ring * 0.13); if (rr <= 0) continue; ctx.strokeStyle = ring % 2 ? '#e8a764' : '#fff0c1'; ctx.lineWidth = Math.max(1.6, 1.2 / cssScale); ctx.beginPath(); ctx.ellipse(blast.x, blast.y, rr, rr * 0.8, 0, 0, Math.PI * 2); ctx.stroke(); }
              for (let i = 0; i < 12; i++) { const a = i * 2.399, reach = r * (0.7 + i % 3 * 0.22), x = blast.x + Math.cos(a) * reach, y = blast.y + Math.sin(a) * reach; ctx.fillStyle = i % 2 ? '#ffe0a0' : '#b08052'; ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 5, y + 2); ctx.lineTo(x - 3, y + 4); ctx.closePath(); ctx.fill(); }
              const entry = shot.burrowStart ?? blast;
              for (let i = 0; i < 7; i++) { const rise = (still ? 0.6 : Math.sin(t * Math.PI / 2)) * (20 + i % 3 * 16); ctx.fillStyle = i % 2 ? '#ddc39aaa' : '#a68a67bb'; ctx.beginPath(); ctx.ellipse(entry.x + (i - 3) * (5 + phase * 4), entry.y - rise, 9 + phase * 7, 11 + phase * 12, (i - 3) * 0.15, 0, Math.PI * 2); ctx.fill(); }
              ctx.restore(); return;
            }
            if (weapon === 'drill') {
              const dust = ctx.createRadialGradient(blast.x, blast.y, 0, blast.x, blast.y, Math.max(1, radius));
              dust.addColorStop(0, '#dbc69799'); dust.addColorStop(0.5, '#a88a6266'); dust.addColorStop(1, '#80614500');
              ctx.globalAlpha = 1 - t * 0.4; ctx.fillStyle = dust; ctx.beginPath(); ctx.ellipse(blast.x, blast.y, radius * 0.8, radius, 0, 0, Math.PI * 2); ctx.fill();
              if (!propsRef.current.reducedMotion) for (let debris = 0; debris < 20; debris++) {
                const a = Math.PI + debris / 19 * Math.PI;
                const r = radius * (0.6 + debris % 4 * 0.21);
                const x = blast.x + Math.cos(a) * r, y = blast.y + Math.sin(a) * r - 12 + t * t * 27;
                ctx.fillStyle = debris % 2 ? '#c5a67b' : '#685945'; ctx.fillRect(x, y, 3 + debris % 3, 2 + debris % 4);
              }
              ctx.globalAlpha = 1; return;
            }
            const fire = ctx.createRadialGradient(blast.x, blast.y, 0, blast.x, blast.y, Math.max(1, radius));
            fire.addColorStop(0, effects.core + 'cc'); fire.addColorStop(0.4, effects.glow + '99'); fire.addColorStop(1, effects.edge + '00');
            ctx.globalAlpha = 1 - t * 0.6; ctx.fillStyle = fire; ctx.beginPath(); ctx.arc(blast.x, blast.y, radius, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = effects.glow; ctx.lineWidth = (weapon === 'heavy' ? 4 : 2.5) * (1 - t) + 0.5;
            ctx.beginPath(); ctx.arc(blast.x, blast.y, radius, 0, Math.PI * 2); ctx.stroke();
            for (let particle = 0; particle < (propsRef.current.reducedMotion ? 0 : weapon === 'airstrike' ? 8 : 15); particle++) {
              const a = particle * 2.399 + blastIndex;
              const r = radius * (0.7 + (particle % 4) * 0.22);
              ctx.fillStyle = particle % 2 ? effects.glow : effects.core;
              ctx.fillRect(blast.x + Math.cos(a) * r, blast.y + Math.sin(a) * r + t * t * 22, 3, 3);
            }
            ctx.globalAlpha = 1;
          });
        }
      }
      const vignette = ctx.createLinearGradient(0, 645, 0, 700);
      vignette.addColorStop(0, '#06112100'); vignette.addColorStop(1, '#06112177');
      if (!retro && !neon) { ctx.fillStyle = vignette; ctx.fillRect(-250, 645, 1500, 55); }
    };
    redrawRef.current = draw;
    const resize = () => {
      const width = canvas.getBoundingClientRect().width;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(width * H / W * dpr));
      draw();
    };
    const observer = new ResizeObserver(resize); observer.observe(canvas); resize();
    return () => { observer.disconnect(); redrawRef.current = () => {}; };
  }, []);

  useEffect(() => { redrawRef.current(); }, [props.shieldFailure, props.state, props.angle, props.power, props.shot, props.practiceShot, props.selectedWeapon, props.extendedGuide, props.drone, props.airDefenseIntercept, props.target, props.countdown, props.empStatus, props.progress, props.styleMode, props.scenery, props.disabled, props.reducedMotion]);

  const hasEMP = !!props.empStatus?.disabledIds.length;
  useEffect(() => {
    if (!hasEMP || props.reducedMotion) return;
    const timer = setInterval(() => redrawRef.current(), 80);
    return () => clearInterval(timer);
  }, [hasEMP, props.reducedMotion]);

  const worldPoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect(), camera = cameraRef.current;
    return { x: camera.x + (event.clientX - rect.left) / rect.width * W / camera.zoom,
      y: camera.y + (event.clientY - rect.top) / rect.height * H / camera.zoom };
  };
  const aim = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (props.selectedWeapon === 'hellfire' || props.disabled || !props.onAim || props.state.phase !== 'aim' || (props.shot && !((props.shot.weapon === 'emp' || props.shot.weapon === 'bunker') && props.progress >= 1))) return;
    const tank = props.state.tanks[props.state.current];
    if (!tank?.human || tank.hp <= 0) return;
    const point = worldPoint(event);
    const dx = point.x - tank.x;
    const dy = tank.y - 6 - point.y;
    const angle = clamp(Math.round(Math.atan2(Math.max(0, dy), dx) * 180 / Math.PI), 5, 175);
    const power = clamp(Math.round(Math.hypot(dx, dy) / 4), 10, 100);
    props.onAim(angle, power);
  };
  const canInteract = !props.disabled && props.state.phase === 'aim' && !!props.state.tanks[props.state.current]?.human && props.state.tanks[props.state.current].hp > 0 && !(props.shot && !((props.shot.weapon === 'emp' || props.shot.weapon === 'bunker') && props.progress >= 1));
  const actorKey = `${props.state.round}:${props.state.turn}:${props.state.current}`;
  const hitsActiveTank = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect(), camera = cameraRef.current;
    const sx = rect.width / W * camera.zoom, sy = rect.height / H * camera.zoom;
    const { x, y } = worldPoint(event);
    const tank = props.state.tanks[props.state.current];
    const tx = tank.x, ty = tank.y - 6;
    return Math.abs(x - tx) <= Math.max(22 / sx, 22) && Math.abs(y - ty) <= Math.max(22 / sy, 18) && props.state.tanks.every((other, index) => index === props.state.current || other.hp <= 0 || Math.hypot((x - tx) * sx, (y - ty) * sy) < Math.hypot((x - other.x) * sx, (y - (other.y - 6)) * sy));
  };
  const cancelGesture = () => { panDrag.current = null; dragging.current = false; tankTap.current = null; lastTankTap.current = null; };
  useEffect(() => { cancelGesture(); }, [props.disabled, actorKey, props.selectedWeapon]);
  useEffect(() => { cancelGesture(); updateCamera(1, 0, 0); setPanMode(false); }, [props.state.round, props.state.scene?.seed]);
  const dodgeDescription = boardEvasionFrame(props.state, props.shot, props.progress, props.reducedMotion).description;
  useEffect(() => { if (props.targeting || props.selectedWeapon==='guided') { cancelGesture(); setPanMode(false); } }, [props.targeting,props.selectedWeapon]);
  const empDescription = props.empStatus && props.empStatus.remainingTurns > 0 ? props.state.tanks.filter(tank => tank.hp > 0 && props.empStatus!.disabledIds.includes(tank.id)).map(tank => tank.name).join(', ') : '';
  const controlStyle: React.CSSProperties = { width: 32, height: 32, minWidth: 32, minHeight: 32, padding: 0, border: '1px solid #7193a5', borderRadius: 7, background: '#102538', color: '#e7f8ff', fontSize: 18, fontWeight: 700, cursor: 'pointer', touchAction: 'manipulation' };
  return <div style={{ position: 'relative', width: '100%' }}>
    <canvas ref={canvasRef} role="img" aria-label={`Scorch battlefield, ${props.scenery} landscape. Round ${props.state.round}. ${alienFormationDescription(props.scenery,props.state.obstacles)}${dodgeDescription} ${props.drone ? 'Drone flyover active. ' : ''} ${props.airDefenseIntercept ? props.airDefenseIntercept.phase === 'incoming' ? 'Air defense interceptor incoming.' : 'Drone falling.' : ''} ${empDescription ? `EMP disabled: ${empDescription}, ${props.state.tanks.filter(t => props.empStatus!.disabledIds.includes(t.id)).map(t => `${t.name}: ${t.empTurns ?? props.empStatus!.remainingTurns} turns remaining`).join("; ")}. ` : ''} ${props.state.tanks.map(t => `${t.name}: ${t.hp > 0 ? `${t.hp} health` : 'out'}`).join('. ')}. Cover: ${(props.state.obstacles ?? []).filter(o => o.hp > 0 && o.kind === 'building' && !alienFormation(props.scenery,o.kind)).length} buildings, ${(props.state.obstacles ?? []).filter(o => o.hp > 0 && o.kind === 'rubble').length} rubble piles, ${(props.state.obstacles ?? []).filter(o => o.hp > 0 && o.kind === 'house' && !alienFormation(props.scenery,o.kind)).length} houses, ${(props.state.obstacles ?? []).filter(o => o.hp > 0 && o.kind === 'wreckage').length} wreckage pieces. Use the angle and power controls to aim.`}
    style={{ display: 'block', width: '100%', aspectRatio: '1000 / 560', borderRadius: 14, touchAction: !!props.onGuidance || panMode || !props.disabled ? 'none' : 'auto', cursor: panMode ? 'grab' : props.onGuidance ? 'crosshair' : props.disabled ? 'default' : props.targeting ? launchCursor(props.styleMode) : props.selectedWeapon === 'hellfire' ? 'default' : 'crosshair' }}
    onPointerDown={event => { if(!panMode && props.onGuidance && props.selectedWeapon==='guided' && event.button===0){event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);props.onGuidance(worldPoint(event));return;} if (event.button !== 0 || !event.isPrimary) return; if (panMode && cameraRef.current.zoom > OVERVIEW_ZOOM + 1e-8) { cancelGesture(); panDrag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, cameraX: cameraRef.current.x, cameraY: cameraRef.current.y }; event.currentTarget.setPointerCapture(event.pointerId); return; } if (!canInteract || event.button !== 0 || dragging.current) return; dragging.current = true; event.currentTarget.setPointerCapture(event.pointerId); const candidate = !props.targeting && hitsActiveTank(event); tankTap.current = { x: event.clientX, y: event.clientY, time: Date.now(), actor: actorKey, candidate, moved: false, pointer: event.pointerId }; if (!candidate) { lastTankTap.current = null; aim(event); } }}
    onPointerMove={event => { if(!panMode && props.onGuidance && props.selectedWeapon==='guided'){props.onGuidance(worldPoint(event));return;} const pan = panDrag.current; if (pan && pan.pointer === event.pointerId) { const rect = event.currentTarget.getBoundingClientRect(); const zoom = cameraRef.current.zoom; updateCamera(zoom, pan.cameraX - (event.clientX - pan.x) / rect.width * W / zoom, pan.cameraY - (event.clientY - pan.y) / rect.height * H / zoom); return; } if (!dragging.current || !canInteract || tankTap.current?.pointer !== event.pointerId) return; const tap = tankTap.current; if (tap && event.pointerId === tap.pointer && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 8) { tap.moved = true; lastTankTap.current = null; } if (!tap?.candidate) aim(event); }}
    onPointerUp={event => { if(!panMode && props.onGuidance && props.selectedWeapon==='guided'){props.onGuidance(worldPoint(event));if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);return;} if (panDrag.current?.pointer === event.pointerId) { cancelGesture(); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); return; } const tap = tankTap.current; if (!tap || tap.pointer !== event.pointerId) return; if (canInteract && !tap.moved && tap.candidate && tap.actor === actorKey && Date.now() - tap.time <= 350 && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 8 && hitsActiveTank(event)) { const previous = lastTankTap.current; if (previous && previous.actor === actorKey && Date.now() - previous.time <= 350 && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) <= 18) { lastTankTap.current = null; props.onTankDoubleTap?.(); } else lastTankTap.current = { x: event.clientX, y: event.clientY, time: Date.now(), actor: actorKey }; } else { lastTankTap.current = null; if (canInteract && !tap.candidate && !tap.moved && tap.actor === actorKey && Date.now() - tap.time <= 500 && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 8 && props.selectedWeapon === 'hellfire') { const { x, y } = worldPoint(event); if (x >= 0 && x <= W && y >= 0 && y <= H) props.onTarget?.({ x, y }); } } dragging.current = false; tankTap.current = null; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
    onPointerCancel={cancelGesture} onLostPointerCapture={() => { if (dragging.current || panDrag.current) cancelGesture(); }}
  />
    <LaunchCountdown weapon='hellfire' count={props.selectedWeapon==='hellfire'?props.countdown:undefined} x={props.state.tanks[props.state.current].x} y={props.state.tanks[props.state.current].y-43} bounds={{x:camera.x,y:camera.y,width:W/camera.zoom,height:H/camera.zoom}}/>
    <GuidedMissileOverlay guided={props.guided} bounds={{x:camera.x,y:camera.y,width:W/camera.zoom,height:H/camera.zoom}} retro={props.styleMode==='retro'} styleMode={props.styleMode} reducedMotion={props.reducedMotion}/>
    <OffscreenProjectiles bounds={{x:camera.x,y:camera.y,width:W/camera.zoom,height:H/camera.zoom}} points={props.guided?.phase==='flight'?[{id:'guided-live',x:props.guided.x,y:props.guided.y,label:'Guided Missile',color:'#91efff'}]:shotIndicatorPoints(props.shot,props.progress)}/>
    <div role="group" aria-label="Battlefield view" style={{ position: 'absolute', top: props.viewControlsOffset?.top ?? 8, left: props.viewControlsOffset?.left ?? 8, display: 'flex', gap: 3, alignItems: 'center', zIndex: 5 }}>
      <button type="button" aria-label="Zoom out" disabled={camera.zoom <= OVERVIEW_ZOOM + 1e-8} onClick={() => changeZoom(-CAMERA_STEP)} style={{ ...controlStyle, opacity: camera.zoom <= OVERVIEW_ZOOM + 1e-8 ? 0.45 : 1 }}>−</button>
      <button type="button" aria-label="Zoom in" disabled={camera.zoom >= 2.5} onClick={() => changeZoom(CAMERA_STEP)} style={{ ...controlStyle, opacity: camera.zoom >= 2.5 ? 0.45 : 1 }}>+</button>
      <button type="button" aria-label="Fit whole battlefield" onClick={() => { cancelGesture(); updateCamera(1, 0, 0); setPanMode(false); }} style={controlStyle}>⛶</button>
      <button type="button" aria-label="Pan battlefield; turn off to aim" aria-pressed={panMode} disabled={camera.zoom <= OVERVIEW_ZOOM + 1e-8} onClick={() => { cancelGesture(); setPanMode(value => !value); }} style={{ ...controlStyle, opacity: camera.zoom <= OVERVIEW_ZOOM + 1e-8 ? 0.45 : 1, background: panMode ? '#75e6ff' : '#102538', color: panMode ? '#082338' : '#e7f8ff' }}>↔</button>
      <span aria-live="polite" style={{ color: '#e7f8ff', fontSize: 10, minWidth: 28, textAlign: 'center', textShadow: '0 1px 3px #000' }}>{Math.round(camera.zoom / OVERVIEW_ZOOM * 100)}%</span>
    </div>
    {panMode ? <div style={{ position: 'absolute', top: (props.viewControlsOffset?.top ?? 8) + 36, left: props.viewControlsOffset?.left ?? 8, padding: '3px 5px', borderRadius: 5, background: '#071724e8', color: '#e7f8ff', fontSize: 12, pointerEvents: 'none' }}>Drag to pan · turn Pan off to aim</div> : null}
  </div>;
}
