/** Material and structural geometry shared by simulation and both renderers. */
export type ArtilleryMaterial = 'wood' | 'stone' | 'metal';
export interface MaterialObstacle { kind: string; material?: ArtilleryMaterial }
export interface MaterialPoint { x: number; y: number }
export interface StructureGeometry extends MaterialObstacle { x: number; y: number; width: number; height: number }
export interface StructureSupport { id: 'left' | 'right'; x: number; y: number; width: number; height: number; hp: number; maxHp: number }
export const MATERIAL_PROFILES = {
  wood: { damageMultiplier: 1.2, supportHp: 32, color: '#a87843', debrisShape: 'splinter' },
  stone: { damageMultiplier: 0.9, supportHp: 52, color: '#8e969e', debrisShape: 'chunk' },
  metal: { damageMultiplier: 0.72, supportHp: 42, color: '#90a9b8', debrisShape: 'shard' },
} as const;
export function materialForObstacle(obstacle: MaterialObstacle): ArtilleryMaterial {
  if (obstacle.material) return obstacle.material;
  if (obstacle.kind === 'tree' || obstacle.kind === 'house') return 'wood';
  if (['building', 'tower', 'bridge', 'wreckage'].includes(obstacle.kind)) return 'metal';
  return 'stone';
}
/** Concave outlines leave the passage between load-bearing legs genuinely open. */
export function structureOutline(kind: 'bridge' | 'tower'): MaterialPoint[] {
  const coordinates = kind === 'bridge'
    ? [[0,0.1],[1,0.1],[1,1],[0.79,1],[0.79,0.34],[0.21,0.34],[0.21,1],[0,1]]
    : [[0.08,0],[0.92,0],[1,0.24],[0.86,0.24],[1,1],[0.73,1],[0.6,0.36],[0.4,0.36],[0.27,1],[0,1],[0.14,0.24],[0,0.24]];
  return coordinates.map(([x,y]) => ({x,y}));
}
/** Supports are normalized to their parent, so settling/resizing keeps them aligned. */
export function createStructureSupports(obstacle: MaterialObstacle): StructureSupport[] {
  if (obstacle.kind !== 'bridge' && obstacle.kind !== 'tower') return [];
  const hp = MATERIAL_PROFILES[materialForObstacle(obstacle)].supportHp;
  return (['left','right'] as const).map((id,index) => ({
    id, x: index === 0 ? 0 : obstacle.kind === 'bridge' ? 0.79 : 0.78,
    y: obstacle.kind === 'bridge' ? 0.34 : 0.72,
    width: obstacle.kind === 'bridge' ? 0.21 : 0.22,
    height: obstacle.kind === 'bridge' ? 0.66 : 0.28, hp, maxHp: hp,
  }));
}
/** Blast-to-support distance uses each leg's rectangle, never the empty opening. */
export function damageStructureSupports(
  obstacle: StructureGeometry, supports: readonly StructureSupport[], impact: MaterialPoint,
  radius: number, damage: number,
): { supports: StructureSupport[]; collapsed: boolean } {
  const valid = [obstacle.x,obstacle.y,obstacle.width,obstacle.height,impact.x,impact.y,radius,damage].every(Number.isFinite)
    && obstacle.width > 0 && obstacle.height > 0 && radius >= 0 && damage > 0;
  const updated = supports.map(support => {
    if (!valid) return { ...support };
    const left = obstacle.x - obstacle.width / 2 + support.x * obstacle.width;
    const top = obstacle.y + support.y * obstacle.height;
    const dx = Math.max(left-impact.x,0,impact.x-left-support.width*obstacle.width);
    const dy = Math.max(top-impact.y,0,impact.y-top-support.height*obstacle.height);
    const distance = Math.hypot(dx,dy);
    if (distance > radius) return { ...support };
    const falloff = radius === 0 ? 1 : Math.max(0,1-distance/radius);
    const dealt = damage * falloff * MATERIAL_PROFILES[materialForObstacle(obstacle)].damageMultiplier;
    return { ...support, hp: Math.max(0,support.hp-dealt) };
  });
  return { supports: updated, collapsed: updated.some(support => support.hp <= 0) };
}
export interface ObstacleDamageMark { style: 'splinter' | 'fracture' | 'bend'; points: MaterialPoint[]; width: number }
/** Stable normalized paths: increasing damage adds visible scars without random flicker. */
export function obstacleDamageMarks(obstacle: MaterialObstacle & { hp: number; maxHp: number }): ObstacleDamageMark[] {
  if (!Number.isFinite(obstacle.hp) || !Number.isFinite(obstacle.maxHp) || obstacle.maxHp <= 0) return [];
  const damage = Math.max(0,Math.min(1,1-obstacle.hp/obstacle.maxHp));
  if (damage <= 0) return [];
  const material = materialForObstacle(obstacle);
  const count = Math.ceil(damage*5);
  return Array.from({ length: count },(_,i) => {
    const x = 0.33 + (i%3)*0.12, y = 0.28 + Math.floor(i/3)*0.25;
    const coordinates = material === 'wood'
      ? [[x,y],[x-0.025,y+0.16],[x+0.035,y+0.1],[x+0.015,y+0.34]]
      : material === 'metal'
        ? [[x-0.1,y],[x+0.015,y+0.07],[x-0.025,y+0.16],[x+0.1,y+0.23]]
        : [[x,y],[x-0.07,y+0.09],[x+0.045,y+0.15],[x-0.04,y+0.28]];
    return { style: material === 'wood' ? 'splinter' : material === 'metal' ? 'bend' : 'fracture',
      width: material === 'metal' ? 2.4 : 1.4, points: coordinates.map(([px,py])=>({x:px,y:py})) };
  });
}
/** Carry this material into rubble and particle records rather than inferring from rubble. */
export function materialDebris(obstacle: MaterialObstacle, size: number) {
  const material = materialForObstacle(obstacle), profile = MATERIAL_PROFILES[material];
  const extent = Math.max(1,Number.isFinite(size) ? size : 1);
  return { material, color: profile.color, shape: profile.debrisShape,
    width: material === 'wood' ? extent*2.8 : extent,
    height: material === 'wood' ? Math.max(1,extent*0.35) : material === 'metal' ? extent*0.5 : extent };
}
