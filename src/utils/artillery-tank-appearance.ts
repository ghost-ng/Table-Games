export const TANK_APPEARANCE_IDS = ['scout', 'vanguard', 'bulwark', 'striker', 'ghost', 'titan'] as const;
export type TankAppearanceId = typeof TANK_APPEARANCE_IDS[number];
export type TankVisualStyle = 'cosmic' | 'neon' | 'retro' | 'realistic' | 'digital';
type Part = { x: number; y: number; width: number; height: number; radius?: number; tone: 'track' | 'body' | 'panel' | 'accent' };
export type TankAppearanceProfile = { id: TankAppearanceId; name: string; description: string; parts: readonly Part[] };
const part = (x: number, y: number, width: number, height: number, tone: Part['tone'], radius = 0): Part => ({ x, y, width, height, tone, radius });
// Coordinates relative to the tank ground origin. All models share the same barrel
// pivot (0, -11), barrel length, and gameplay hitbox; these parts are cosmetic only.
export const TANK_APPEARANCES: readonly TankAppearanceProfile[] = [
  { id: 'scout', name: 'Scout', description: 'Light hull · tall antenna', parts: [part(-18,-3,36,10,'track',5),part(-15,-9,30,8,'body',5),part(-7,-17,14,9,'body',6),part(-12,-7,24,2,'panel'),part(-9,-25,1,17,'accent'),part(-11,-26,5,2,'accent')] },
  { id: 'vanguard', name: 'Vanguard', description: 'Classic armor · broad turret', parts: [part(-21,-4,42,11,'track',5),part(-19,-10,38,8,'body',4),part(-13,-14,26,6,'body',4),part(-10,-20,20,10,'body',5),part(-8,-18,16,2,'panel'),part(-16,-7,8,3,'accent'),part(8,-7,8,3,'accent')] },
  { id: 'bulwark', name: 'Bulwark', description: 'Box armor · heavy side guards', parts: [part(-23,-6,46,13,'track',2),part(-20,-14,40,12,'body',2),part(-12,-21,24,12,'body',2),part(-23,-12,8,13,'panel',1),part(15,-12,8,13,'panel',1),part(-9,-18,18,3,'accent')] },
  { id: 'striker', name: 'Striker', description: 'Split tracks · raised rear deck', parts: [part(-23,-3,20,10,'track',4),part(3,-3,20,10,'track',4),part(-20,-9,40,7,'body',3),part(-18,-16,10,9,'panel',2),part(-6,-18,17,10,'body',3),part(-4,-16,13,2,'accent'),part(12,-8,8,3,'panel')] },
  { id: 'ghost', name: 'Ghost', description: 'Low profile · flat stealth turret', parts: [part(-22,-2,44,9,'track',4),part(-19,-7,38,7,'body',5),part(-14,-11,28,5,'body',4),part(-11,-15,22,6,'body',3),part(-8,-13,16,2,'accent'),part(-17,-5,6,2,'panel'),part(11,-5,6,2,'panel')] },
  { id: 'titan', name: 'Titan', description: 'Twin shoulder pods · command cupola', parts: [part(-23,-5,46,12,'track',3),part(-20,-11,40,10,'body',3),part(-22,-18,9,13,'panel',2),part(13,-18,9,13,'panel',2),part(-9,-21,18,13,'body',3),part(-5,-25,10,5,'panel',2),part(-6,-18,12,3,'accent'),part(-20,-16,5,2,'accent'),part(15,-16,5,2,'accent')] },
];
export function normalizeTankAppearance(value: unknown): TankAppearanceId {
  return TANK_APPEARANCE_IDS.includes(value as TankAppearanceId) ? value as TankAppearanceId : 'vanguard';
}
export function tankAppearanceProfile(value: unknown): TankAppearanceProfile {
  return TANK_APPEARANCES.find(profile => profile.id === normalizeTankAppearance(value))!;
}
export function tankAppearancePalette(color: string, style: TankVisualStyle) {
  return { track: style === 'retro' ? '#000022' : '#14232d', body: style === 'digital' ? '#627058' : color, panel: style === 'digital' ? '#8b9270' : style === 'realistic' ? '#627b7b' : '#a3cbeb', accent: color, outline: style === 'neon' ? '#e6ffff' : style === 'digital' ? '#9aa99a' : '#102238' };
}
