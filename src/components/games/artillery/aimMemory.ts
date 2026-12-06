export interface TankAimMemory { angle: number; power: number; adjustments: number }

export function initialTankAim(x: number): TankAimMemory {
  return { angle: x < 500 ? 55 : 125, power: 55, adjustments: 0 };
}

export function setTankAim(previous: TankAimMemory, patch: Partial<Pick<TankAimMemory, 'angle' | 'power'>>): TankAimMemory {
  return {
    ...previous,
    angle: Math.max(5, Math.min(175, Math.round(patch.angle ?? previous.angle))),
    power: Math.max(10, Math.min(100, Math.round(patch.power ?? previous.power))),
  };
}

/** Small reproducible settling adjustments, independent of wind and rendering. */
export function nudgeTankAim(previous: TankAimMemory, salt: number): TankAimMemory {
  let hash = Math.imul((salt | 0) ^ (previous.adjustments + 1), 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 0;
  const angleDelta = ((hash >>> 2) % 3 + 1) * (hash & 1 ? 1 : -1);
  const powerDelta = ((hash >>> 9) % 2 + 1) * (hash & 256 ? 1 : -1);
  return { ...setTankAim(previous, { angle: previous.angle + angleDelta, power: previous.power + powerDelta }), adjustments: previous.adjustments + 1 };
}
