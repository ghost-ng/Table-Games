/** Stable displaced-earth fragments derived from terrain damage, shared by both renderers. */
export interface TerrainRubbleFragment { x: number; y: number; width: number; height: number; tilt: number; shade: 0 | 1 | 2 }

export function terrainRubbleFragments(terrain: readonly number[], baseline: readonly number[]): TerrainRubbleFragment[] {
  if (terrain.length !== baseline.length || terrain.length < 3) return [];
  const fragments: TerrainRubbleFragment[] = [];
  const step = 1000 / (terrain.length - 1);
  for (let i = 2; i < terrain.length - 2; i += 2) {
    const displacement = Math.max(0, terrain[i] - baseline[i]);
    const nearby = Math.max(displacement, terrain[i - 2] - baseline[i - 2], terrain[i + 2] - baseline[i + 2]);
    if (nearby < 8) continue;
    const salt = Math.imul(i + 17, 1103515245) >>> 0;
    // Fragments extend one sample beyond the excavation, forming small rim piles.
    if (displacement < 5 && salt % 3 === 0) continue;
    const width = 5 + salt % 7 + Math.min(6, Math.floor(nearby / 24));
    const height = 3 + (salt >>> 5) % 4 + Math.min(5, Math.floor(nearby / 32));
    const x = i * step + ((salt >>> 9) % 5 - 2);
    const slope = (terrain[i + 1] - terrain[i - 1]) / (2 * step);
    fragments.push({ x, y: terrain[i] - height * .58, width, height, tilt: Math.max(-25, Math.min(25, Math.atan(slope) * 180 / Math.PI)), shade: (salt >>> 14) % 3 as 0 | 1 | 2 });
  }
  return fragments;
}
