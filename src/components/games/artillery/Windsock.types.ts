export interface WindsockProps { wind: number; maxWind: number; reducedMotion: boolean; compact?: boolean }
export function windDescription(wind: number, maxWind: number): string {
  return Math.abs(wind) < 0.5 ? 'Wind: calm.' : `Wind blowing ${wind < 0 ? 'left' : 'right'}, strength ${Math.abs(wind).toFixed(0)}; configured maximum ${maxWind}.`;
}
