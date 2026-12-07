import type { BoardShot } from '../components/games/artillery/ArtilleryBoard.types';

/** Advance physics trajectory samples at a fixed rate, independent of target range.
 * Blast and underground-bore phases have their own clocks. */
export function createShotPlayback(shot: BoardShot) {
  const burrowing = shot.weapon === 'bunker' && !!shot.burrowStart && shot.burrowStartIndex !== undefined;
  const samples = burrowing ? shot.burrowStartIndex! : Math.max(shot.path.length - 1, ...(shot.paths ?? []).map(path => path.length - 1));
  const flightMs = shot.weapon === 'grenade' ? (shot.fuseDurationMs ?? 5000) : Math.max(1, samples) * 14;
  const flightEnd = burrowing ? .42 : shot.weapon === 'bunker' ? .73 : shot.weapon === 'emp' ? .55 : .78;
  const phases = [{ ms: flightMs, end: flightEnd }];
  if (burrowing) phases.push({ ms: 868, end: .73 });
  if (shot.weapon !== 'bunker' && shot.weapon !== 'emp') phases.push({ ms: shot.weapon === 'grenade' ? 0 : 29, end: .8 });
  phases.push({ ms: shot.weapon === 'bunker' ? 1406 : shot.weapon === 'emp' ? 1640 : 940, end: 1 });
  const durationMs = phases.reduce((sum, phase) => sum + phase.ms, 0);
  return { flightMs, durationMs, progressAt(elapsedMs: number) {
    let remaining = Math.max(0, elapsedMs), previous = 0;
    for (const phase of phases) {
      if (remaining < phase.ms) return previous + (phase.end - previous) * remaining / phase.ms;
      remaining -= phase.ms; previous = phase.end;
    }
    return 1;
  } };
}
