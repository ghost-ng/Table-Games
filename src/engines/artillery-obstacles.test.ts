import assert from 'node:assert/strict';
import test from 'node:test';
import { obstacleOutline, obstacleContains, type ArtilleryObstacleKind } from './artillery-obstacles';
import { createArtilleryGame, ARTILLERY_MAX_OBSTACLES, traceShot, settleArtilleryObstacle, nextArtilleryRound, adaptArtilleryWorld } from './artillery';
const kinds: ArtilleryObstacleKind[] = ['tree', 'mountain', 'building', 'boulder', 'rock', 'house'];

test('each kind has its own bounded silhouette and collision excludes empty top corners', () => {
  const outlines = kinds.map(kind => obstacleOutline(kind));
  assert.equal(new Set(outlines.map(outline => JSON.stringify(outline))).size, 6);
  for (const kind of kinds) {
    const obstacle = { kind, x: 200, y: 100, width: 100, height: 100 };
    assert.ok(obstacleOutline(kind).every(p => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1));
    assert.equal(obstacleContains(obstacle, 200, 150), true, kind);
    assert.equal(obstacleContains(obstacle, 151, 101), false, kind);
    assert.equal(obstacleContains(obstacle, 251, 150), false, kind);
    for (const point of obstacleOutline(kind)) assert.equal(obstacleContains(obstacle, 150 + point.x * 100, 100 + point.y * 100), true, `${kind} boundary`);
  }
  assert.equal(obstacleContains({ kind: 'tree', x: 200, y: 100, width: 100, height: 100 }, 160, 190), false);
  assert.equal(obstacleContains({ kind: 'tree', x: 200, y: 100, width: 100, height: 100 }, 200, 190), true);
  const outline = obstacleOutline('tree'); outline[0].x = 500; assert.equal(obstacleOutline('tree')[0].x, 0.5);
});

test('legacy geometry falls back to rock and invalid geometry cannot collide', () => {
  const geometry = { x: 200, y: 100, width: 100, height: 100 };
  assert.equal(obstacleContains(geometry, 200, 150), obstacleContains({ ...geometry, kind: 'rock' }, 200, 150));
  assert.equal(obstacleContains({ ...geometry, width: 0 }, 200, 150), false);
  assert.equal(obstacleContains(geometry, NaN, 150), false);
});

test('seeded mixed cover includes every kind, stays separated and fills requested slots across layouts', () => {

  for (let seed = 1; seed <= 200; seed++) for (const players of [2,3,4]) for (const teamMode of [false,true]) {
    const state = createArtilleryGame({ players, teamMode, humanCount: 1, scene: { seed: seed * 997, obstacles: 6, trees: 1 } });
    assert.equal(state.obstacles.length, 6, `seed ${seed}, players ${players}, teamMode ${teamMode}`);
    assert.equal(new Set(state.obstacles.map(o => o.kind)).size, 6);
    for (const obstacle of state.obstacles) {
      assert.ok(obstacle.width >= 18 && obstacle.width <= 110 && obstacle.height >= 18 && obstacle.height <= (obstacle.kind === 'building' ? 240 : 140), JSON.stringify(obstacle));
      assert.ok(state.tanks.every(tank => Math.abs(tank.x - obstacle.x) + 1e-8 >= obstacle.width / 2 + 45));
      assert.ok(state.obstacles.every(other => other.id === obstacle.id || Math.abs(other.x - obstacle.x) + 1e-8 >= (other.width + obstacle.width) / 2 + 8));
    }
  }
  for (let count = 0; count <= 6; count++) {
    const options = { players: 4, humanCount: 1, scene: { seed: 4321, obstacles: count, trees: 1 } };
    const state = createArtilleryGame(options);
    assert.equal(state.obstacles.length, count); assert.deepEqual(state, createArtilleryGame(options));
    assert.equal(new Set(state.obstacles.map(o => o.kind)).size, Math.min(count, 6));
  }
});

test('projectiles strike the shared outline of every cover kind', () => {
  for (const kind of kinds) {
    const state = createArtilleryGame({ players: 2, humanCount: 1, scene: { seed: 1, obstacles: 0, wind: 0 } });
    state.terrain.fill(400); state.tanks.forEach((t,i) => {t.y = 391;t.x=100+i*800;});
    const obstacle = { id: 0, kind, x: 200, y: 230, width: 60, height: 170, hp: 60, maxHp: 60 };
    state.obstacles = [obstacle];
    const impact = traceShot(state, { angle: 5, power: 50, weapon: 'shell' }).explosions[0];
    assert.ok(impact, kind); assert.equal(obstacleContains(obstacle, impact.x, impact.y), true, kind);
  }
});


test('broad cover settles into sloping ground while a tree uses only its trunk footprint', () => {
  const terrain = Array.from({ length: 201 }, (_, i) => 300 + i);
  const obstacle = { id: 0, kind: 'building' as const, x: 200, y: 0, width: 100, height: 80, hp: 60, maxHp: 60 };
  const building = settleArtilleryObstacle(obstacle, terrain);
  assert.equal(building.y + building.height, 350);
  const tree = settleArtilleryObstacle({ ...obstacle, kind: 'tree' }, terrain);
  assert.equal(tree.y + tree.height, 341.8);
  assert.equal(obstacle.y, 0);
  terrain[40] = 390;
  assert.equal(settleArtilleryObstacle(tree, terrain).y + tree.height, 390);
});

test('all densities through sixteen fill exactly without overlap for every supported team assignment', () => {
  assert.equal(ARTILLERY_MAX_OBSTACLES, 16);
  for (let seed = 1; seed <= 20; seed++) for (const players of [2,3,4]) {
    const layouts: { teamMode: boolean; teams?: number[] }[] = [{ teamMode: false }];
    for (let mask = 1; mask < (1 << players) - 1; mask++) layouts.push({ teamMode: true, teams: Array.from({ length: players }, (_, id) => (mask >> id) & 1) });
    for (const layout of layouts) for (let count = 0; count <= ARTILLERY_MAX_OBSTACLES; count++) {
      const options = { players, humanCount: 1, ...layout, scene: { seed: seed * 7907, obstacles: count, hillHeight: 100, roughness: 100 } };
      const state = createArtilleryGame(options);
      assert.equal(state.obstacles.length, count, JSON.stringify(options));
      for (const obstacle of state.obstacles) {
        assert.ok([obstacle.x,obstacle.y,obstacle.width,obstacle.height].every(Number.isFinite));
        assert.ok(obstacle.width >= 18 && obstacle.height >= 18 && obstacle.height <= (obstacle.kind === 'building' ? 240 : 140), JSON.stringify(obstacle));
        assert.ok(obstacle.x - obstacle.width / 2 >= 8 - 1e-8 && obstacle.x + obstacle.width / 2 <= 992 + 1e-8);
        assert.ok(state.tanks.every(tank => Math.abs(tank.x - obstacle.x) + 1e-8 >= obstacle.width / 2 + 45));
        assert.ok(state.obstacles.every(other => other.id === obstacle.id || Math.abs(other.x - obstacle.x) + 1e-8 >= (other.width + obstacle.width) / 2 + (count > 6 ? 4 : 8)));
      }
      if (seed === 1) assert.deepEqual(state, createArtilleryGame(options));
    }
  }
});

test('seeded size classes produce visibly small and large cover in sparse and dense maps', () => {
  for (const count of [3,6,16]) {
    const widths: number[] = [], heights: number[] = [];
    for (let seed = 1; seed <= 50; seed++) {
      const state = createArtilleryGame({ players: 4, humanCount: 1, scene: { seed: seed * 101, obstacles: count } });
      widths.push(...state.obstacles.map(obstacle => obstacle.width)); heights.push(...state.obstacles.map(obstacle => obstacle.height));
      assert.ok(new Set(state.obstacles.map(obstacle => obstacle.width)).size > 1);
    }
    assert.ok(Math.max(...widths) / Math.min(...widths) > 2);
    assert.ok(Math.max(...heights) / Math.min(...heights) > 2);
    if (count <= 6) { assert.ok(Math.max(...heights) >= 110); assert.ok(Math.min(...heights) <= 35); }
  }
});

test('seeded houses use all eight styles and remain much smaller than tall buildings', () => {
  const variants=new Set<number>(); let tallestBuilding=0;
  for(let seed=1;seed<=200;seed++) {
    const state=createArtilleryGame({players:2,humanCount:1,scene:{seed,obstacles:9}});
    const house=state.obstacles.find(o=>o.kind==='house')!; assert.ok(house);
    assert.ok(Number.isInteger(house.houseStyle)&&house.houseStyle!>=0&&house.houseStyle!<8); variants.add(house.houseStyle!);
    assert.ok(house.width>=18&&house.width<=46);assert.ok(house.height>=18&&house.height<=56);
    tallestBuilding=Math.max(tallestBuilding,...state.obstacles.filter(o=>o.kind==='building').map(o=>o.height));
    assert.deepEqual(state,createArtilleryGame({players:2,humanCount:1,scene:{seed,obstacles:9}}));
  }
  assert.equal(variants.size,8);assert.ok(tallestBuilding>56*2);
});

 test('configured trees occupy existing obstacle slots and retain seeded size variation',()=>{
 for(const trees of [0,2,6])for(const seed of [1,2,7,91]){
 const state=createArtilleryGame({players:4,humanCount:1,scene:{seed,obstacles:6,trees}});
 assert.equal(state.obstacles.length,6);assert.equal(state.obstacles.filter(o=>o.kind==='tree').length,trees);
 }
 const defaults=createArtilleryGame({players:2,humanCount:1,scene:{seed:1}});assert.equal(defaults.obstacles.length,8);assert.equal(defaults.obstacles.filter(o=>o.kind==='tree').length,2);
 const forest=createArtilleryGame({players:2,humanCount:1,scene:{seed:1,obstacles:6,trees:99}});assert.equal(forest.scene.trees,6);
 assert.ok(new Set(forest.obstacles.map(o=>o.height)).size>1);forest.phase='over';const next=nextArtilleryRound(forest);assert.equal(next.scene.trees,6);assert.equal(next.obstacles.filter(o=>o.kind==='tree').length,6);
 });

 test('alien scenes replace built structures with natural formations and persist across rounds',()=>{
 for(let seed=1;seed<=20;seed++){
 const state=createArtilleryGame({players:4,humanCount:1,scene:{seed,obstacles:12,trees:3,alienFormations:true}});
 assert.equal(state.obstacles.length,12);assert.equal(state.obstacles.filter(o=>o.kind==='crystal').length,3);assert.ok(state.obstacles.every(o=>['crystal','spire','basalt','mountain','rock','boulder'].includes(o.kind)));
 state.phase='over';const next=nextArtilleryRound(state);assert.equal(next.scene.alienFormations,true);assert.ok(next.obstacles.every(o=>['crystal','spire','basalt','mountain','rock','boulder'].includes(o.kind)));
 const earth=createArtilleryGame({players:2,humanCount:1,scene:{seed,obstacles:9}});assert.ok(earth.obstacles.some(o=>o.kind==='house'));assert.ok(earth.obstacles.some(o=>o.kind==='building'));
 }
 });

 test('alien silhouettes are distinct solid mineral formations with exposed gaps and broad bases',async()=>{
 const {materialForObstacle}=await import('./artillery-materials');
 const variants=['crystal','spire','basalt'] as const;
 assert.equal(new Set(variants.map(kind=>JSON.stringify(obstacleOutline(kind)))).size,3);
 for(const kind of variants){
 const shape=obstacleOutline(kind);assert.notDeepEqual(shape,obstacleOutline('tree'));assert.ok(shape.every(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1));assert.equal(materialForObstacle({kind}),'stone');
 const obstacle={kind,x:200,y:100,width:100,height:100};assert.equal(obstacleContains(obstacle,200,195),true);assert.equal(obstacleContains(obstacle,151,101),false);
 for(const p of shape)assert.equal(obstacleContains(obstacle,150+p.x*100,100+p.y*100),true,kind);
 }
 const crystal={kind:'crystal' as const,x:200,y:100,width:100,height:100};assert.equal(obstacleContains(crystal,183,145),false);assert.equal(obstacleContains(crystal,205,145),true);
 });
 test('alien crystal count replaces tree count exactly, including zero and full scenes',()=>{
 for(const count of [0,2,6]){
 const s=createArtilleryGame({players:4,humanCount:1,scene:{seed:14,obstacles:6,trees:count,alienFormations:true}});
 assert.equal(s.obstacles.filter(o=>o.kind==='crystal').length,count);assert.equal(s.obstacles.some(o=>o.kind==='tree'),false);assert.equal(s.obstacles.length,6);
 s.phase='over';const next=nextArtilleryRound(s);assert.equal(next.obstacles.filter(o=>o.kind==='crystal').length,count);assert.equal(next.obstacles.some(o=>o.kind==='tree'),false);
 }
 });

 test('live world switching converts physical obstacle kinds without resetting match state',()=>{
 const earth=createArtilleryGame({players:4,humanCount:2,scene:{seed:1,obstacles:9}});earth.tanks[0].score=-12;
 const before=JSON.stringify(earth),alien=adaptArtilleryWorld(earth,true);
 assert.equal(alien.revision,earth.revision+1);assert.equal(alien.scene.alienFormations,true);assert.deepEqual(alien.tanks,earth.tanks);assert.deepEqual(alien.terrain,earth.terrain);
 assert.ok(alien.obstacles.every(o=>!['tree','building','house','bridge','tower'].includes(o.kind)));
 for(const original of earth.obstacles){const converted=alien.obstacles.find(o=>o.id===original.id)!;for(const key of ['x','y','width','height','hp','maxHp'] as const)assert.equal(converted[key],original[key]);if(converted.kind!==original.kind){assert.equal(converted.material,'stone');assert.equal(converted.supports,undefined);assert.notDeepEqual(obstacleOutline(converted.kind),obstacleOutline(original.kind));}}
 assert.equal(JSON.stringify(earth),before);assert.equal(adaptArtilleryWorld(alien,true),alien);
 const returned=adaptArtilleryWorld(alien,false);assert.equal(returned.scene.alienFormations,false);assert.equal(returned.revision,alien.revision+1);assert.ok(returned.obstacles.every(o=>!['crystal','spire','basalt'].includes(o.kind)));assert.deepEqual(returned.tanks,earth.tanks);assert.ok(returned.obstacles.filter(o=>o.kind==='tree').every(o=>o.material==='wood'));
 assert.equal(adaptArtilleryWorld(returned,false),returned);
 });
