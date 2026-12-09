import { ARTILLERY_DRONE_PASS_SECONDS, getArtilleryDronePosition, fireArtilleryShot, hasArtilleryWeapon, moveArtilleryTank, ARTILLERY_WEAPONS, ARTILLERY_WEAPON_ORDER, type ArtilleryAim, type ArtilleryState } from '../engines/artillery';
export type ArtilleryDifficulty = 'easy' | 'normal' | 'hard';
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
export function chooseArtilleryShot(state: ArtilleryState, difficulty: ArtilleryDifficulty = 'normal', rng: () => number = Math.random): ArtilleryAim {
  if (!['easy', 'normal', 'hard'].includes(difficulty)) throw new Error('Invalid AI difficulty.');
  const actor = state.tanks[state.current];
  if (state.phase !== 'aim' || !actor || actor.hp <= 0) throw new Error('No active tank to aim.');
  // Concealed enemy Air Defense must not influence shot selection.
  const visibleState={...state,tanks:state.tanks.map(tank=>({...tank,airDefenseTurns:0}))};
  const scoreOutcome = (aim: ArtilleryAim, evaluationState = visibleState) => {
    const { state: outcome, shot } = fireArtilleryShot(evaluationState, aim);
    if (!shot.explosions.length) return -10000;
    let value = 0, closest = Infinity;
    for (let i = 0; i < state.tanks.length; i++) {
      const tank = state.tanks[i], after = outcome.tanks[i];
      const friendly = state.teamMode && tank.team === actor.team;
      // Turn-end shield decay is not damage caused by this shot.
      const naturalShieldLoss = tank.shieldTurns <= 1 ? tank.shield : Math.min(10, tank.shield);
      const shieldDamage = Math.max(0, tank.shield - after.shield - naturalShieldLoss);
      const benefit = (tank.hp - after.hp) + shieldDamage * .65 + (tank.hp > 0 && after.hp <= 0 ? 25 : 0);
      // Reward newly denied support, not a nonexistent extra shot.
      if (tank.id !== actor.id && !friendly && after.hp > 0 && after.empTurns > tank.empTurns) {
        const hellfire = state.rules.practice || tank.ammo.hellfire > 0;
        const airstrike = state.rules.practice || (state.airstrike.unlocked && !state.airstrike.used && tank.ammo.airstrike > 0);
        value += (hellfire ? 20 : 0) + (airstrike ? 8 : 0) + (state.rules.practice || tank.ammo.guided > 0 ? 14 : 0);
      }
      value += benefit * (tank.id === actor.id ? -2 : friendly ? 0 : 1);
    }
    for (const explosion of shot.explosions) {
      for (const tank of state.tanks) {
        if (tank.hp <= 0) continue;
        const distance = Math.hypot(tank.x - explosion.x, tank.y - explosion.y);
        const damage = aim.weapon === 'emp' && tank.shield > 0 ? 0 : ARTILLERY_WEAPONS[aim.weapon].damage * clamp(1 - Math.max(0, distance - 13) / explosion.radius, 0, 1);
        const friendly = state.teamMode && tank.team === actor.team;
        if (tank.id !== actor.id && friendly) value -= damage * 0.15;
        if (tank.id !== actor.id && !friendly) closest = Math.min(closest, distance);
      }
    }
    // Clearing cover between us and an enemy opens a useful next shot, even without a hit now.
    for (const obstacle of state.obstacles) {
      if (obstacle.hp <= 0 || !state.tanks.some(t => t.hp > 0 && t.id !== actor.id && (!state.teamMode || t.team !== actor.team) && (obstacle.x - actor.x) * (obstacle.x - t.x) < 0 && obstacle.y < Math.min(actor.y, t.y))) continue;
      const after = outcome.obstacles.find(o => o.id === obstacle.id);
      if (!after || after.hp <= 0 || obstacle.kind !== 'rubble' && after.kind === 'rubble') value += 5;
      else value += Math.max(0, obstacle.hp - after.hp) * .04;
    }
    const ammunitionCost = aim.weapon === 'shell' ? 0 : state.rules.practice ? 7 : actor.ammo[aim.weapon] <= 1 ? 22 : 10;
    return value * 10 - closest * .1 - ammunitionCost;
  };
  const score = (aim: ArtilleryAim) => {
    if (aim.weapon !== 'airstrike') return scoreOutcome(aim);
    // Random scatter is unknown to every player. Average hypothetical strikes
    // against visible cover, shields and tanks instead of inspecting this turn's roll.
    // Cancel the round/turn seed offsets so these samples never depend on hidden RNG.
    const samples = 24;
    let total = 0;
    for (let sample = 0; sample < samples; sample++) {
      const seed = (sample + 1) * 104729 - state.round * 997 - state.turn * 7919;
      total += scoreOutcome(aim, { ...visibleState, scene: { ...visibleState.scene, seed } });
    }
    return total / samples;
  };
  let best: ArtilleryAim = { angle: actor.x < 500 ? 45 : 135, power: 50, weapon: 'shell' };
  let bestScore = -Infinity;
  const step = difficulty === 'hard' ? 5 : difficulty === 'easy' ? 16 : 12;
  for (let angle = 10; angle <= 170; angle += step) {
    for (let power = 10; power <= 100; power += step) {
      const candidate: ArtilleryAim = { angle, power, weapon: 'shell' }, value = score(candidate);
      if (value > bestScore) { best = candidate; bestScore = value; }
    }
  }
  const shellScore = bestScore;
  const cycle = Math.floor(state.turn / state.tanks.length) + actor.id;
  const specialTurn = difficulty === 'hard' || cycle % (difficulty === 'easy' ? 4 : 3) === (difficulty === 'easy' ? 3 : 2);
  const exploreSpecials = specialTurn || shellScore < 0;
  // Each payload gets its own coarse search and local refinement: rolling, bouncing,
  // splitting, and drilling shots need different launch angles from a standard shell.
  for (const weapon of ARTILLERY_WEAPON_ORDER) {
    if (weapon === 'hellfire' || weapon === 'airstrike' || weapon === 'guided' || !hasArtilleryWeapon(state, weapon)) continue;
    if (weapon !== 'shell' && !exploreSpecials) continue;
    let local = { ...best, weapon }, localScore = weapon === 'shell' ? shellScore : -Infinity;
    if (weapon !== 'shell') {
      const spacing = difficulty === 'hard' ? 12 : difficulty === 'normal' ? 18 : 24;
      for (let angle = 5; angle <= 175; angle += spacing) for (let power = 10; power <= 100; power += spacing) {
        const candidate = { angle, power, weapon }, value = score(candidate);
        if (value > localScore) { local = candidate; localScore = value; }
      }
    }
    const center = { ...local }, radius = weapon === 'shell' ? step : difficulty === 'hard' ? 12 : 18;
    const refinement = difficulty === 'hard' ? 3 : 6;
    if (difficulty !== 'easy') for (let angle = Math.max(5, center.angle - radius); angle <= Math.min(175, center.angle + radius); angle += refinement) {
      for (let power = Math.max(10, center.power - radius); power <= Math.min(100, center.power + radius); power += refinement) {
        const candidate = { angle, power, weapon }, value = score(candidate);
        if (value > localScore) { local = candidate; localScore = value; }
      }
    }
    if (localScore > bestScore) { best = local; bestScore = localScore; }
  }
  // Airstrike ignores angle/power, so evaluate it once rather than in every aiming sample.
  const supportTurn = exploreSpecials;
  if ((supportTurn || difficulty === 'easy' && state.turn % 4 === 3) && hasArtilleryWeapon(state, 'airstrike')) {
    const candidate: ArtilleryAim = { angle: 90, power: 50, weapon: 'airstrike' }, value = score(candidate);
    if (value > bestScore) { best = candidate; bestScore = value; }
  }
  if(supportTurn && hasArtilleryWeapon(state,'guided'))for(const enemy of state.tanks){if(enemy.hp<=0||enemy.id===actor.id||state.teamMode&&enemy.team===actor.team)continue;const candidate:ArtilleryAim={weapon:'guided',angle:90,power:50,target:{x:enemy.x,y:enemy.y}},value=score(candidate);if(value>bestScore){best=candidate;bestScore=value;}}
  if (supportTurn && hasArtilleryWeapon(state, 'hellfire')) for (const enemy of state.tanks) {
    if (enemy.hp <= 0 || enemy.id === actor.id || (state.teamMode && enemy.team === actor.team)) continue;
    for (const elapsed of [0, 3, 5, 7, 9, 11]) {
      const candidate: ArtilleryAim = { angle: 90, power: 50, weapon: 'hellfire', target: {x:enemy.x,y:enemy.y}, droneOrigin: getArtilleryDronePosition(state,elapsed / 12 * ARTILLERY_DRONE_PASS_SECONDS) }, value = score(candidate);
      if (value > bestScore) { best = candidate; bestScore = value; }
    }
  }
  const jitter = () => { const n = rng(); if (!Number.isFinite(n) || n < 0 || n >= 1) throw new Error('Invalid random source.'); return n * 2 - 1; };
  const error = difficulty === 'easy' ? 12 : difficulty === 'normal' ? 6 : 0.35;
  if ((best.weapon === 'hellfire' || best.weapon === 'guided') && best.target) {
    const error = difficulty === 'easy' ? 55 : difficulty === 'normal' ? 24 : 3;
    return { ...best, target: { x: clamp(best.target.x + jitter() * error, 0, 1000), y: clamp(best.target.y + jitter() * error * .5, 0, 560) } };
  }
  return { ...best, angle: clamp(best.angle + jitter() * error, 5, 175), power: clamp(best.power + jitter() * (difficulty === 'easy' ? 18 : difficulty === 'normal' ? 9 : error), 10, 100) };
}



/** Move only for a meaningful firing-position improvement; preserve fuel otherwise. */
export function chooseArtilleryMove(state: ArtilleryState): -1 | 1 | null {
  if (state.phase !== 'aim' || state.matchOver) return null;
  const actor = state.tanks[state.current];
  if (!actor || actor.fuel < 10 || state.movementUsed >= 40) return null;
  const enemies = state.tanks.filter(tank => tank.hp > 0 && tank.id !== actor.id && (!state.teamMode || tank.team !== actor.team));
  if (!enemies.length) return null;
  const utility = (candidate: ArtilleryState) => {
    const tank = candidate.tanks[candidate.current];
    const enemy = [...enemies].sort((a, b) => Math.abs(a.x - tank.x) - Math.abs(b.x - tank.x))[0];
    const coverPenalty = candidate.obstacles.reduce((sum, obstacle) => sum + (obstacle.hp > 0 && Math.sign(obstacle.x - tank.x) === Math.sign(enemy.x - tank.x) && Math.abs(obstacle.x - tank.x) < 75 && obstacle.y < tank.y - 15 ? 20 : 0), 0);
    return -tank.y * 0.5 - coverPenalty - Math.max(0, 120 - Math.abs(enemy.x - tank.x)) * 0.3;
  };
  let best: -1 | 1 | null = null, bestValue = utility(state) + 5;
  for (const direction of [-1, 1] as const) {
    const moved = moveArtilleryTank(state, direction, 20, state.revision, 0);
    if (Math.abs(moved.tanks[moved.current].x - actor.x) < 10) continue;
    const value = utility(moved);
    if (value > bestValue) { bestValue = value; best = direction; }
  }
  return best;
}

/** Arm only against a living enemy that can use Hellfire or guided missiles before protection expires.
 * Enemy concealed defense state is deliberately not consulted when planning shots. */
export function shouldActivateArtilleryAirDefense(state: ArtilleryState): boolean {
  const actor = state.tanks[state.current];
  if (state.phase !== 'aim' || state.matchOver || !actor || actor.hp <= 0 || (actor.airDefenseTurns > 0 && actor.airDefenseAmmo > 0) || (!state.rules.practice && actor.airDefenseCharges <= 0)) return false;
  return state.tanks.some(tank => tank.hp > 0 && tank.id !== actor.id && (!state.teamMode || tank.team !== actor.team) && tank.empTurns === 0 && (state.rules.practice || tank.ammo.hellfire > 0 || tank.ammo.guided > 0));
}

export function artilleryDroneReleaseTime(state: ArtilleryState, aim: ArtilleryAim): number {
  const rightward = state.tanks[state.current].x < 500;
  const x = aim.droneOrigin?.x ?? (rightward ? -40 : 1040);
  return clamp((rightward ? x + 40 : 1040 - x) / 1080 * ARTILLERY_DRONE_PASS_SECONDS, .25, ARTILLERY_DRONE_PASS_SECONDS - .1);
}


/** Defenses are prepared before firing, without consuming the turn. */
export function chooseArtilleryDefenses(state: ArtilleryState): ('shield' | 'air' | 'crab')[] {
  const actor = state.tanks[state.current];
  if (!actor || actor.hp <= 0 || state.phase !== 'aim' || state.matchOver) return [];
  const enemies = state.tanks.filter(t => t.hp > 0 && t.id !== actor.id && (!state.teamMode || t.team !== actor.team));
  if (!enemies.length) return [];
  const choices: ('shield' | 'air' | 'crab')[] = [];
  if (shouldActivateArtilleryAirDefense(state)) choices.push('air');
  const nearby = enemies.filter(t => Math.abs(t.x - actor.x) < 450);
  const powerfulThreat = nearby.some(t => state.rules.practice || t.ammo.heavy > 0 || t.ammo.emp > 0 || t.ammo.quake > 0 || t.empTurns===0 && t.ammo.guided>0);
  const shieldNeeded = actor.hp <= 90 || powerfulThreat || nearby.length >= 2;
  if (!actor.shield && actor.shieldCharges > 0 && shieldNeeded) choices.push('shield');
  // Don't consume the one dodge when there is no fuel or no legal escape from cover/a crater.
  if (!actor.crabWalkArmed && actor.crabWalkCharges > 0 && actor.fuel >= 10 && (!actor.shield && !choices.includes('shield') || actor.hp <= 30) && (actor.hp <= 90 || nearby.length > 0)) {
    const canEscape = ([-1, 1] as const).some(direction => {
      const moved = moveArtilleryTank({ ...state, movementUsed: 0 }, direction, Math.min(40, actor.fuel));
      return Math.abs(moved.tanks[moved.current].x - actor.x) >= 10;
    });
    if (canEscape) choices.push('crab');
  }
  return choices;
}
