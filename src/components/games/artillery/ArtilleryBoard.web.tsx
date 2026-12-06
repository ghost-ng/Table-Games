import React, { useEffect, useRef } from 'react';
import { obstacleOutline, obstacleContains } from '../../../engines/artillery-obstacles';
import { ARTILLERY_START_HEALTH } from '../../../engines/artillery';
import type { ArtilleryBoardProps } from './ArtilleryBoard.types';
export type { ArtilleryBoardProps } from './ArtilleryBoard.types';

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
      const { state, angle, power, shot, selectedWeapon: selection, extendedGuide, drone, target, countdown, empStatus, progress, styleMode, scenery, disabled } = propsRef.current;
      const selectedWeapon = selection ?? propsRef.current.practiceShot?.weapon;
      const shotInFlight = !!shot && !((shot.weapon === 'emp' || shot.weapon === 'bunker') && progress >= 1);
      const p = PALETTES[scenery];
      const arcade = arcadePalette(scenery);
      const neon = styleMode === 'neon';
      const retro = styleMode === 'retro';
      const realistic = styleMode === 'realistic';
      const naturalEarth = scenery === 'sunset' ? ['#ac815e', '#544234'] : ['forest', 'coast', 'alpine', 'lunar', 'gasgiant', 'volcanic'].includes(scenery) ? p.earth : ['#61716a', '#2c3c3a'];
      const retroGround = { aurora: '#005544', sunset: '#aa5500', crystal: '#550088', synthwave: '#880055', forest: '#005500', coast: '#aaaa55', alpine: '#555577', lunar: '#777777', gasgiant: '#557799', volcanic: '#553333' }[scenery];
      const retroLight = { aurora: '#55ff99', sunset: '#ffff55', crystal: '#ff99ff', synthwave: '#ff55aa', forest: '#aaff55', coast: '#ffffaa', alpine: '#aaffff', lunar: '#cccccc', gasgiant: '#aaffff', volcanic: '#ffaa55' }[scenery];
      const cssScale = Math.max(0.1, canvas.getBoundingClientRect().width / W);
      const compactLabels = cssScale < 0.6;
      const nameSize = Math.max(11, (compactLabels ? 9 : 10) / cssScale);
      const teamSize = Math.max(8, 9 / cssScale);
      const seed = state.scene?.seed ?? 1;
      const noise = (index: number) => {
        let value = Math.imul((seed | 0) ^ (index + 1), 0x45d9f3b);
        value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
        return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
      };
      const tankColor = (index: number) => COLORS[state.teamMode ? (state.tanks[index]?.team ?? index % 2) % 2 : index % COLORS.length];
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, neon ? arcade.sky : p.sky[0]);
      sky.addColorStop(1, neon ? arcade.light : p.sky[1]);
      ctx.fillStyle = retro ? '#00002a' : sky;
      ctx.fillRect(0, 0, W, H);
      const backdrop = imageRef.current;
      if (backdrop) {
        const scale = Math.max(W / backdrop.width, H / backdrop.height);
        ctx.globalAlpha = retro || realistic || neon ? 1 : 0.9;
        ctx.imageSmoothingEnabled = !retro;
        ctx.drawImage(retro && pixelImageRef.current ? pixelImageRef.current : backdrop, (W - backdrop.width * scale) / 2, (H - backdrop.height * scale) / 2 - H * 0.36, backdrop.width * scale, backdrop.height * scale);
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = 1; ctx.filter = 'none';
        const shade = ctx.createLinearGradient(0, 0, 0, H);
        shade.addColorStop(0, neon ? '#00000000' : realistic ? '#080e2400' : '#080e2410'); shade.addColorStop(1, neon ? '#00000000' : retro || realistic ? '#080e2420' : '#080e2470');
        ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
      }

      // Fixed seeded details remain still while aiming and respect reduced motion.
      for (let i = 0; i < (realistic ? 0 : 84); i++) {
        const x = noise(i * 2) * W;
        const y = noise(i * 2 + 1) * 330;
        ctx.globalAlpha = retro ? 1 : 0.18 + (i % 5) * 0.12;
        ctx.fillStyle = retro ? (i % 3 ? '#5555aa' : '#ffffaa') : neon ? '#aaffff' : '#e6faff';
        ctx.fillRect(retro ? Math.round(x / 4) * 4 : x, retro ? Math.round(y / 4) * 4 : y, retro ? 3 : i % 11 === 0 ? 2.5 : 1.2, retro ? 3 : i % 11 === 0 ? 2.5 : 1.2);
      }
      ctx.globalAlpha = 1;
      if (!backdrop && !realistic) {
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
          ctx.beginPath(); ctx.moveTo(0, H);
          for (let x = 0; x <= W; x += 20) {
            const y = 280 + layer * 32 + Math.sin(x * 0.009 + layer * 3 + noise(180) * 6) * 31 + Math.sin(x * 0.025 + layer + noise(181) * 6) * 17;
            if (retro) { ctx.lineTo(x, Math.round(y / 8) * 8); ctx.lineTo(x + 20, Math.round(y / 8) * 8); } else ctx.lineTo(x, y);
          }
          ctx.lineTo(W, H); ctx.closePath();
          ctx.fillStyle = retro ? ['#111144', '#222266', '#333377'][layer] : p.mountain; ctx.globalAlpha = retro ? 1 : 0.25 + layer * 0.18; ctx.fill();
          if (neon) { ctx.strokeStyle = p.glow + '35'; ctx.lineWidth = 1; ctx.stroke(); }
        }
        ctx.globalAlpha = 1;
      }
      if (scenery === 'aurora' && !backdrop && !retro && !realistic) {
        ctx.save(); ctx.globalAlpha = 0.1; ctx.strokeStyle = '#70ffc9'; ctx.lineWidth = 24;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath(); ctx.moveTo(-50, 100 + i * 15); ctx.bezierCurveTo(250, -40 + i * 20, 450, 240, 1050, 30 + i * 24); ctx.stroke();
        }
        ctx.restore();
      }

      const terrainPath = () => {
        ctx.beginPath(); ctx.moveTo(0, H);
        state.terrain.forEach((y, i) => ctx.lineTo(i * W / (state.terrain.length - 1), y));
        ctx.lineTo(W, H); ctx.closePath();
      };
      terrainPath();
      const ground = ctx.createLinearGradient(0, 270, 0, H);
      ground.addColorStop(0, neon ? arcade.earth : realistic ? naturalEarth[0] : p.earth[0]); ground.addColorStop(1, neon ? arcade.deep : realistic ? naturalEarth[1] : p.earth[1]);
      ctx.fillStyle = retro ? retroGround : ground; ctx.fill();
      ctx.save(); terrainPath(); ctx.clip();
      for (let j = 0; j < 7; j++) {
        ctx.beginPath();
        state.terrain.forEach((y, i) => {
          const x = i * W / (state.terrain.length - 1);
          const sy = y + 25 + j * 34 + Math.sin(i * 0.08 + j) * 11;
          if (i === 0) ctx.moveTo(x, sy); else ctx.lineTo(x, sy);
        });
        ctx.strokeStyle = neon ? '#173b593b' : retro ? '#00000055' : '#a2d2bd18'; ctx.lineWidth = retro ? 3 : j % 2 ? 2 : 1; ctx.stroke();
      }
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = i % 3 === 0 ? p.glow + '3a' : '#06142635';
        ctx.fillRect(noise(200 + i * 2) * W, 285 + noise(201 + i * 2) * 275, i % 4 + 1, 2);
      }
      if (retro && ditherPattern) { ctx.fillStyle = ditherPattern; ctx.fillRect(0, 0, W, H); }
      ctx.restore();
      ctx.beginPath();
      state.terrain.forEach((y, i) => { const x = i * W / (state.terrain.length - 1); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.strokeStyle = neon ? arcade.ink : retro ? retroLight : realistic ? (scenery === 'sunset' ? '#ccb394' : ['forest', 'coast', 'alpine', 'lunar', 'gasgiant', 'volcanic'].includes(scenery) ? p.line : '#a3afa2') : p.line; ctx.lineWidth = neon ? 3.5 : realistic ? 1.5 : 2.5;
      ctx.shadowColor = neon ? '#00eeff' : p.glow; ctx.shadowBlur = neon ? 0 : retro || realistic ? 0 : 4; ctx.stroke(); ctx.shadowBlur = 0;

      // Shared silhouettes are also the engine's collision polygons. Materials stay clipped inside.
      (state.obstacles ?? []).filter(obstacle => obstacle.hp > 0).forEach(obstacle => {
        const { width, height } = obstacle;
        const kind = obstacle.kind ?? 'rock';
        const material = neon ? { ...MATERIALS[scenery], light: arcade.light, stone: arcade.stone, dark: arcade.ink, accent: arcade.accent, window: arcade.window, leaf: arcade.leaf, leafDark: arcade.deep } : retro ? { ...MATERIALS[scenery], light: retroLight, stone: '#777799', dark: '#222244', accent: '#aaaaff', leaf: '#00aa55', leafDark: '#005533', bark: '#aa5500', window: '#ffff55' } : MATERIALS[scenery];
        const outline = obstacleOutline(kind);
        let salt = 0;
        for (const character of String(obstacle.id)) salt = Math.imul(salt, 31) + character.charCodeAt(0) | 0;
        const grain = (i: number) => noise(salt + i * 97 + 1000);
        const health = clamp(obstacle.hp / Math.max(1, obstacle.maxHp), 0, 1);
        ctx.save(); ctx.translate(obstacle.x - width / 2, obstacle.y);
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
        if (kind === 'tree') {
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
        } else if (kind === 'rubble') {
          ctx.fillStyle = material.dark; ctx.fillRect(0, 0, width, height);
          for (let block = 0; block < 18; block++) {
            const x = grain(block) * width, y = grain(block + 30) * height;
            const bw = 5 + grain(block + 50) * 10, bh = 3 + grain(block + 70) * 4;
            ctx.save(); ctx.translate(x, y); ctx.rotate((grain(block + 90) - 0.5) * 0.7);
            ctx.fillStyle = block % 3 === 0 ? material.light : material.stone; ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
            ctx.fillStyle = material.light + '70'; ctx.fillRect(-bw / 2, -bh / 2, bw, 1); ctx.restore();
          }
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
        if (health < 0.99) {
          ctx.strokeStyle = '#081423'; ctx.lineWidth = 1.5 + (1 - health) * 2;
          ctx.beginPath(); ctx.moveTo(width * 0.44, 0); ctx.lineTo(width * 0.53, height * 0.22); ctx.lineTo(width * 0.38, height * 0.42); ctx.lineTo(width * 0.57, height * 0.63);
          if (health < 0.5) { ctx.lineTo(width * 0.43, height); ctx.moveTo(width * 0.38, height * 0.42); ctx.lineTo(0, height * 0.51); }
          ctx.stroke();
        }
        ctx.restore();
        silhouette(); ctx.strokeStyle = neon ? arcade.ink : retro ? '#000022' : material.dark + 'b0'; ctx.lineWidth = neon || retro ? 1.5 : 0.8; ctx.stroke();
        if (health < 0.99) { ctx.fillStyle = '#071325bb'; ctx.fillRect(0, -7, width, 3); ctx.fillStyle = health > 0.35 ? '#adcbb2' : '#dc9480'; ctx.fillRect(0, -7, width * health, 3); }
        ctx.restore();
      });

      const active = state.tanks[state.current];
      if (selectedWeapon !== 'airstrike' && selectedWeapon !== 'hellfire' && active && active.hp > 0 && !shotInFlight && !disabled && state.phase === 'aim') {
        const radians = angle * Math.PI / 180;
        // Only the opening fraction of a second is shown; landing still requires judgment.
        for (let step = 1; step <= (extendedGuide ? 11 : 7); step++) {
          const t = step * 0.055;
          const x = active.x + Math.cos(radians) * (20 + power * 8 * t) + state.wind * 1.5 * t * t;
          const y = active.y - 6 - Math.sin(radians) * (20 + power * 8 * t) + 110 * t * t;
          const groundY = state.terrain[Math.round(clamp(x / W, 0, 1) * (state.terrain.length - 1))];
          const coverHit = (state.obstacles ?? []).some(o => o.hp > 0 && obstacleContains({ ...o, kind: o.kind ?? 'rock' }, x, y));
          if (x < 0 || x > W || y >= groundY || coverHit) break;
          ctx.globalAlpha = 0.85 * (1 - step / (extendedGuide ? 12 : 8)); ctx.fillStyle = tankColor(state.current);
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
        if (!alive) {
          ctx.fillStyle = '#1e2332'; ctx.fillRect(-16, -6, 32, 7);
          ctx.strokeStyle = '#b8c1c8'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(10, -15); ctx.moveTo(10, -4); ctx.lineTo(-10, -15); ctx.stroke();
          ctx.fillStyle = '#d0d6d8'; ctx.beginPath(); if (retro) ctx.rect(-7, -23, 14, 13); else ctx.ellipse(0, -17, 8, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-4, -12, 8, 4); ctx.fillStyle = '#25303c'; ctx.fillRect(-5, -19, 3, 4); ctx.fillRect(2, -19, 3, 4); ctx.fillRect(-1, -14, 2, 2);
          ctx.restore(); return;
        }
        ctx.fillStyle = '#020a1860'; ctx.beginPath(); ctx.ellipse(0, 3, 28, 6, 0, 0, Math.PI * 2); ctx.fill();
        if (tank.shield > 0) {
          ctx.fillStyle = color + '0e'; ctx.strokeStyle = color + '80'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(0, -8, 32, Math.PI, Math.PI * 2); ctx.stroke(); ctx.fill();
        }
        if (selected) {
          ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-4, -59); ctx.lineTo(4, -59); ctx.lineTo(0, -53); ctx.closePath(); ctx.fill();
          ctx.shadowColor = color; ctx.shadowBlur = realistic || neon ? 0 : 12;
        }
        ctx.fillStyle = neon ? '#061024' : retro ? '#000022' : '#101b2d'; ctx.strokeStyle = color; ctx.lineWidth = neon ? 2.5 : 1.4;
        ctx.shadowColor = color; ctx.shadowBlur = 0;
        ctx.beginPath(); ctx.roundRect(-20, -9, 40, 13, retro ? 0 : 6); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
        for (let wheel = -12; wheel <= 12; wheel += 8) {
          ctx.fillStyle = retro ? '#aaaaaa' : neon ? '#a3cbeb' : '#4b6475'; ctx.beginPath(); if (retro) ctx.rect(wheel - 3, -5, 6, 6); else ctx.arc(wheel, -2, 3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#131d2c'; ctx.beginPath(); ctx.arc(wheel, -2, 1, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = color; ctx.beginPath(); if (retro) { ctx.rect(-18, -15, 36, 6); ctx.rect(-12, -20, 24, 5); } else { ctx.moveTo(-19, -10); ctx.lineTo(-12, -19); ctx.lineTo(11, -19); ctx.lineTo(20, -10); ctx.closePath(); } ctx.fill();
        if (neon) { ctx.strokeStyle = '#e6ffff'; ctx.lineWidth = 1.5; ctx.stroke(); }
        ctx.fillStyle = '#ffffff70'; ctx.fillRect(-10, -18, 17, 2);
        ctx.strokeStyle = '#102238'; ctx.lineWidth = 8; ctx.lineCap = retro ? 'square' : 'round';
        ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(Math.cos(turretAngle) * 26, -17 - Math.sin(turretAngle) * 26); ctx.stroke();
        ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.stroke(); ctx.lineCap = 'butt';
        ctx.fillStyle = color; ctx.beginPath(); if (retro) ctx.rect(-8, -25, 16, 8); else ctx.arc(0, -17, 8, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0b1a2d'; ctx.font = 'bold 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(String(index + 1), 0, -9);
        ctx.fillStyle = '#061322c0'; ctx.fillRect(-23, -45, 46, 5);
        ctx.fillStyle = tank.hp > ARTILLERY_START_HEALTH * 0.3 ? color : '#ff737e'; ctx.fillRect(-23, -45, 46 * clamp(tank.hp / ARTILLERY_START_HEALTH, 0, 1), 5);
        if (tank.shield > 0) { ctx.fillStyle = '#a3eaff'; ctx.fillRect(-23, -37, 46 * clamp(tank.shield / 50, 0, 1), 2); }
        const maxNameLength = Math.max(4, Math.min(16, Math.floor(150 / (nameSize * 0.6)) - 2));
        const shortName = tank.name.length > maxNameLength ? tank.name.slice(0, maxNameLength - 1) + '…' : tank.name;
        ctx.font = `600 ${nameSize}px ${retro ? 'monospace' : 'system-ui, sans-serif'}`; ctx.textAlign = 'center';
        const words = tank.name.trim().split(/\s+/);
        const initials = (words.length > 1 ? words.slice(0, 2).map(word => word[0]).join('') : tank.name.slice(0, 2)).toUpperCase();
        const label = `${index + 1} ${compactLabels ? initials : shortName}`;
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

      if (empStatus && empStatus.remainingSeconds > 0) {
        const seconds = Math.ceil(empStatus.remainingSeconds);
        state.tanks.forEach(tank => {
          if (tank.hp <= 0 || !empStatus.disabledIds.includes(tank.id)) return;
          ctx.save();
          ctx.strokeStyle = '#89eaff'; ctx.lineWidth = 1.5 / cssScale; ctx.setLineDash([4 / cssScale, 3 / cssScale]);
          ctx.beginPath(); ctx.ellipse(tank.x, tank.y - 5, Math.max(25, 19 / cssScale), Math.max(17, 13 / cssScale), 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
          const label = `EMP ${seconds}s`, fontSize = Math.max(12, 12 / cssScale);
          ctx.font = `bold ${fontSize}px sans-serif`;
          const badgeWidth = ctx.measureText(label).width + 12 / cssScale, badgeHeight = 20 / cssScale;
          const x = clamp(tank.x, badgeWidth / 2 + 2 / cssScale, W - badgeWidth / 2 - 2 / cssScale);
          const y = Math.max(badgeHeight / 2 + 2 / cssScale, tank.y - 62 / cssScale);
          ctx.fillStyle = '#10263eed'; ctx.fillRect(x - badgeWidth / 2, y - badgeHeight / 2, badgeWidth, badgeHeight);
          ctx.strokeStyle = '#89eaff'; ctx.lineWidth = 1 / cssScale; ctx.strokeRect(x - badgeWidth / 2, y - badgeHeight / 2, badgeWidth, badgeHeight);
          ctx.fillStyle = '#b4f4ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y); ctx.restore();
        });
      }
      const dronePosition = drone;
      if (dronePosition) {
        ctx.save(); ctx.translate(dronePosition.x, dronePosition.y);
        const droneScale = Math.max(1, 28 / (54 * cssScale)); ctx.scale(droneScale, droneScale);
        ctx.fillStyle = retro ? '#aaaaaa' : realistic ? MATERIALS[scenery].light : neon ? '#b1efff' : '#a8bdc9';
        ctx.strokeStyle = neon ? arcade.ink : '#3c5263'; ctx.lineWidth = Math.max(1.5, 1.25 / (cssScale * droneScale));
        ctx.beginPath(); ctx.moveTo(24, 1); ctx.lineTo(4, -4); ctx.lineTo(-9, -12); ctx.lineTo(-15, -12); ctx.lineTo(-8, -2); ctx.lineTo(-22, -1); ctx.lineTo(-26, -6); ctx.lineTo(-30, -6); ctx.lineTo(-27, 4); ctx.lineTo(2, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#263c4d'; ctx.fillRect(6, -2, 7, 3); ctx.fillStyle = neon ? '#76ffff' : '#efb375'; ctx.fillRect(-7, 5, 10, 3); ctx.restore();
      }
      if (selectedWeapon === 'hellfire' && target && !shotInFlight) {
        const r = Math.max(13, 11 / cssScale), tick = 6 / cssScale;
        ctx.save(); ctx.strokeStyle = '#ffedb5'; ctx.lineWidth = 2 / cssScale;
        ctx.shadowColor = '#152333'; ctx.shadowBlur = 3;
        ctx.beginPath(); ctx.arc(target.x, target.y, r, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(target.x + Math.cos(a) * (r - tick / 2), target.y + Math.sin(a) * (r - tick / 2)); ctx.lineTo(target.x + Math.cos(a) * (r + tick), target.y + Math.sin(a) * (r + tick)); ctx.stroke(); }
        if (countdown !== undefined && countdown > 0) {
          const x = clamp(target.x, 22 / cssScale, W - 22 / cssScale), y = clamp(target.y - r - 20 / cssScale, 16 / cssScale, H - 16 / cssScale);
          ctx.fillStyle = '#152333'; ctx.fillRect(x - 13 / cssScale, y - 12 / cssScale, 26 / cssScale, 24 / cssScale);
          ctx.font = `bold ${18 / cssScale}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffedb5'; ctx.fillText(String(Math.ceil(countdown)), x, y);
        }
        ctx.restore();
      }
      if (selectedWeapon === 'hellfire' && !target && drone && !shotInFlight && countdown !== undefined && countdown > 0) {
        const x = clamp(drone.x, 18 / cssScale, W - 18 / cssScale), y = clamp(drone.y + 24 / cssScale, 16 / cssScale, H - 16 / cssScale);
        ctx.save(); ctx.fillStyle = '#152333'; ctx.fillRect(x - 13 / cssScale, y - 12 / cssScale, 26 / cssScale, 24 / cssScale);
        ctx.font = `bold ${18 / cssScale}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffedb5'; ctx.fillText(String(Math.ceil(countdown)), x, y); ctx.restore();
      }
      if (shot && shot.path.length) {
        const weapon = shot.weapon ?? 'shell';
        const effects = {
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
        }[weapon];
        const flightEnd = weapon === 'bunker' ? 0.73 : weapon === 'emp' ? 0.55 : 0.78;
        const impactStart = weapon === 'bunker' ? 0.73 : weapon === 'emp' ? 0.55 : 0.8;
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
        for (let i = start + 1; i <= at && (weapon !== 'emp' || progress < impactStart); i++) {
          ctx.globalAlpha = (i - start) / Math.max(1, at - start) * 0.85;
          ctx.strokeStyle = effects.glow; ctx.lineWidth = weapon === 'heavy' ? 4 : weapon === 'emp' ? 1.6 : 2.5;
          ctx.beginPath(); ctx.moveTo(path[i - 1].x, path[i - 1].y); ctx.lineTo(path[i].x, path[i].y); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (progress < impactStart) {
          const next = path[Math.min(at + 1, path.length - 1)];
          const head = weapon === 'bunker' ? { x: path[at].x + (next.x - path[at].x) * (bunkerAt - at), y: path[at].y + (next.y - path[at].y) * (bunkerAt - at) } : path[at]; ctx.fillStyle = effects.core; ctx.shadowColor = effects.glow; ctx.shadowBlur = propsRef.current.reducedMotion ? 5 : 16;
          if (weapon === 'airstrike' || weapon === 'hellfire') {
            const previous = path[Math.max(0, at - 1)];
            ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(Math.atan2(head.y - previous.y, head.x - previous.x));
            ctx.shadowBlur = propsRef.current.reducedMotion ? 0 : 5;
            ctx.fillStyle = '#dbe7ec'; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(2, -3); ctx.lineTo(-6, -3); ctx.lineTo(-6, 3); ctx.lineTo(2, 3); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#738ca0'; ctx.fillRect(-5, -5, 3, 10); ctx.fillStyle = '#d96e43'; ctx.fillRect(1, -2.5, 2, 5);
            ctx.fillStyle = '#ffd28c'; ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(-12, 0); ctx.lineTo(-7, 2); ctx.closePath(); ctx.fill();
            ctx.restore();
          } else if (weapon === 'heavy' || weapon === 'drill' || weapon === 'bunker') {
            const previous = path[Math.max(0, at - 1)];
            ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(Math.atan2(head.y - previous.y, head.x - previous.x));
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
            if (weapon === 'emp') {
              const still = propsRef.current.reducedMotion;
              const fieldRadius = blast.radius;
              ctx.save(); ctx.fillStyle = '#67dfff28';
              ctx.beginPath(); ctx.arc(blast.x, blast.y, fieldRadius, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = '#adf4ff'; ctx.lineWidth = Math.max(1.4, 1.2 / cssScale); ctx.setLineDash([4, 5]);
              ctx.beginPath(); ctx.arc(blast.x, blast.y, fieldRadius, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
              // Three non-looping waves stay inside the actual gameplay radius.
              for (let wave = 0; wave < 3; wave++) {
                const fraction = still ? 0.3 + wave * 0.3 : clamp((t - wave * 0.16) / (0.68 - wave * 0.1), 0, 1);
                if (fraction <= 0) continue;
                ctx.strokeStyle = wave === 1 ? '#b6a2ff' : '#75e6ff';
                ctx.globalAlpha = still ? 0.75 : 0.9 - fraction * 0.45;
                ctx.lineWidth = Math.max(wave === 0 ? 2.4 : 1.6, (wave === 0 ? 1.7 : 1.2) / cssScale);
                ctx.beginPath(); ctx.arc(blast.x, blast.y, Math.max(0, fieldRadius - 1.3) * fraction, 0, Math.PI * 2); ctx.stroke();
              }
              ctx.globalAlpha = 0.8;
              for (let circuit = 0; circuit < 4; circuit++) {
                const a = circuit * Math.PI / 2 + 0.15;
                ctx.strokeStyle = circuit % 2 ? '#b6a2ff' : '#75e6ff'; ctx.lineWidth = 1.2;
                ctx.beginPath(); ctx.arc(blast.x, blast.y, fieldRadius * 0.81, a, a + 0.45); ctx.stroke();
              }
              if (!still) for (let spark = 0; spark < 12; spark++) {
                const a = spark * Math.PI / 6 + blastIndex;
                const point = (r: number, bend = 0) => [blast.x + Math.cos(a + bend) * r, blast.y + Math.sin(a + bend) * r];
                const front = fieldRadius * Math.min(0.95, 0.25 + t * 0.7);
                const start = point(front * 0.8), kink = point(front * 0.9, 0.055), tip = point(front);
                ctx.strokeStyle = spark % 2 ? effects.glow : effects.core; ctx.lineWidth = 1.3;
                ctx.beginPath(); ctx.moveTo(start[0], start[1]); ctx.lineTo(kink[0], kink[1]); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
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
      const vignette = ctx.createLinearGradient(0, H - 55, 0, H);
      vignette.addColorStop(0, '#06112100'); vignette.addColorStop(1, '#06112177');
      if (!retro && !neon) { ctx.fillStyle = vignette; ctx.fillRect(0, H - 55, W, 55); }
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

  useEffect(() => { redrawRef.current(); }, [props.state, props.angle, props.power, props.shot, props.practiceShot, props.selectedWeapon, props.extendedGuide, props.drone, props.target, props.countdown, props.empStatus, props.progress, props.styleMode, props.scenery, props.disabled, props.reducedMotion]);

  const aim = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (props.selectedWeapon === 'hellfire' || props.disabled || !props.onAim || props.state.phase !== 'aim' || (props.shot && !((props.shot.weapon === 'emp' || props.shot.weapon === 'bunker') && props.progress >= 1))) return;
    const tank = props.state.tanks[props.state.current];
    if (!tank?.human || tank.hp <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = (event.clientX - rect.left) / rect.width * W - tank.x;
    const dy = tank.y - 6 - (event.clientY - rect.top) / rect.height * H;
    const angle = clamp(Math.round(Math.atan2(Math.max(0, dy), dx) * 180 / Math.PI), 5, 175);
    const power = clamp(Math.round(Math.hypot(dx, dy) / 4), 10, 100);
    props.onAim(angle, power);
  };
  const canInteract = !props.disabled && props.state.phase === 'aim' && !!props.state.tanks[props.state.current]?.human && props.state.tanks[props.state.current].hp > 0 && !(props.shot && !((props.shot.weapon === 'emp' || props.shot.weapon === 'bunker') && props.progress >= 1));
  const actorKey = `${props.state.round}:${props.state.turn}:${props.state.current}`;
  const hitsActiveTank = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect(), sx = rect.width / W, sy = rect.height / H;
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    const tank = props.state.tanks[props.state.current];
    const tx = tank.x * sx, ty = (tank.y - 6) * sy;
    return Math.abs(x - tx) <= Math.max(22, 22 * sx) && Math.abs(y - ty) <= Math.max(22, 18 * sy) && props.state.tanks.every((other, index) => index === props.state.current || other.hp <= 0 || Math.hypot(x - tx, y - ty) < Math.hypot(x - other.x * sx, y - (other.y - 6) * sy));
  };
  const cancelGesture = () => { dragging.current = false; tankTap.current = null; lastTankTap.current = null; };
  useEffect(() => { cancelGesture(); }, [props.disabled, actorKey, props.selectedWeapon]);
  const empDescription = props.empStatus && props.empStatus.remainingSeconds > 0 ? props.state.tanks.filter(tank => tank.hp > 0 && props.empStatus!.disabledIds.includes(tank.id)).map(tank => tank.name).join(', ') : '';
  return <canvas ref={canvasRef} role="img" aria-label={`Scorch battlefield, ${props.scenery} landscape. Round ${props.state.round}. ${props.drone ? 'Drone flyover active. ' : ''} ${empDescription ? `EMP disabled: ${empDescription}, ${Math.ceil(props.empStatus!.remainingSeconds)} seconds remaining. ` : ''} ${props.state.tanks.map(t => `${t.name}: ${t.hp > 0 ? `${t.hp} health` : 'out'}`).join('. ')}. Cover: ${(props.state.obstacles ?? []).filter(o => o.hp > 0 && o.kind === 'building').length} buildings, ${(props.state.obstacles ?? []).filter(o => o.hp > 0 && o.kind === 'rubble').length} rubble piles. Use the angle and power controls to aim.`}
    style={{ display: 'block', width: '100%', aspectRatio: '1000 / 560', borderRadius: 14, touchAction: props.disabled ? 'auto' : 'none', cursor: props.disabled ? 'default' : 'crosshair' }}
    onPointerDown={event => { if (!canInteract || event.button !== 0 || dragging.current) return; dragging.current = true; event.currentTarget.setPointerCapture(event.pointerId); const candidate = hitsActiveTank(event); tankTap.current = { x: event.clientX, y: event.clientY, time: Date.now(), actor: actorKey, candidate, moved: false, pointer: event.pointerId }; if (!candidate) { lastTankTap.current = null; aim(event); } }}
    onPointerMove={event => { if (!dragging.current || !canInteract) return; const tap = tankTap.current; if (tap && event.pointerId === tap.pointer && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 8) { tap.moved = true; lastTankTap.current = null; } if (!tap?.candidate) aim(event); }}
    onPointerUp={event => { const tap = tankTap.current; if (!tap || tap.pointer !== event.pointerId) return; if (canInteract && !tap.moved && tap.candidate && tap.actor === actorKey && Date.now() - tap.time <= 350 && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 8 && hitsActiveTank(event)) { const previous = lastTankTap.current; if (previous && previous.actor === actorKey && Date.now() - previous.time <= 350 && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) <= 18) { lastTankTap.current = null; props.onTankDoubleTap?.(); } else lastTankTap.current = { x: event.clientX, y: event.clientY, time: Date.now(), actor: actorKey }; } else { lastTankTap.current = null; if (canInteract && !tap.candidate && !tap.moved && tap.actor === actorKey && Date.now() - tap.time <= 500 && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 8 && props.selectedWeapon === 'hellfire') { const rect = event.currentTarget.getBoundingClientRect(); const x = (event.clientX - rect.left) / rect.width * W, y = (event.clientY - rect.top) / rect.height * H; if (x >= 0 && x <= W && y >= 0 && y <= H) props.onTarget?.({ x, y }); } } dragging.current = false; tankTap.current = null; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
    onPointerCancel={cancelGesture} onLostPointerCapture={() => { if (dragging.current) cancelGesture(); }}
  />;
}
