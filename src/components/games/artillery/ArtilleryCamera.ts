export const OVERVIEW_ZOOM = 2 / 3;
export const CAMERA_STEP = 1 / 6;
export type BoardCamera = { zoom: number; x: number; y: number };
export function clampCamera(zoom: number, x: number, y: number): BoardCamera {
  zoom = Math.max(OVERVIEW_ZOOM, Math.min(2.5, zoom));
  return { zoom, x: Math.max(-250, Math.min(1250 - 1000 / zoom, x)), y: Math.max(-140, Math.min(700 - 560 / zoom, y)) };
}
export function zoomCamera(camera: BoardCamera, delta: number, tank?: { x: number; y: number }): BoardCamera {
  const zoom = Math.max(OVERVIEW_ZOOM, Math.min(2.5, camera.zoom + delta));
  const focusTank = delta > 0 && camera.zoom === 1 && tank;
  const x = focusTank ? tank.x : camera.x + 500 / camera.zoom;
  const y = focusTank ? tank.y - 70 : camera.y + 280 / camera.zoom;
  return clampCamera(zoom, x - 500 / zoom, y - 280 / zoom);
}
// These surrounding hills are decoration only; engine terrain remains 0..1000.
export function sceneryTerrain(terrain: number[]) {
  const edge = (x: number) => { const distance = x < 0 ? -x : x - 1000; return terrain[x < 0 ? 0 : terrain.length - 1] + Math.sin(distance / 95) * 18 + (1 - Math.cos(distance / 130)) * 9; };
  return [...Array.from({length:50},(_,i)=>({x:-250+i*5,y:edge(-250+i*5)})), ...terrain.map((y,i)=>({x:i*1000/(terrain.length-1),y})), ...Array.from({length:50},(_,i)=>({x:1005+i*5,y:edge(1005+i*5)}))];
}
