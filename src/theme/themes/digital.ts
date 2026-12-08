import type { Theme } from '../types';
import { THEME_MATERIALS } from '../materials';

/** A quiet tactical interface; independent of Crater Clash's battlefield styles. */
export const digitalTheme: Theme = {
  name: 'digital',
  materials: THEME_MATERIALS.digital,
  colors: {
    background: '#0B1218',
    surface: '#111D27',
    surfaceRaised: '#182832',
    surfaceSunken: '#0D171F',
    board: '#1C303B',
    boardAlt: '#35515E',
    onPrimary: '#091B18',
    focus: '#84DDF2',
    warning: '#F2BC68',
    overlay: 'rgba(4, 10, 15, 0.88)',
    primary: '#86DFC0',
    secondary: '#84DDF2',
    text: '#E8F1F2',
    textMuted: '#A0B6BF',
    // Existing game pieces keep their familiar red / blue ownership colors.
    player1: '#F08080',
    player2: '#78B9FF',
    border: '#35515E',
    success: '#86DFC0',
    error: '#FF9292',
    accent: '#F2BC68',
  },
  fonts: { heading: 'JetBrainsMono', body: 'Inter', mono: 'JetBrainsMono' },
  borderRadius: { sm: 2, md: 4, lg: 6, full: 9999 },
  shadows: {
    sm: { shadowColor: '#000000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.2, shadowRadius: 2, elevation: 1 },
    md: { shadowColor: '#000000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.28, shadowRadius: 6, elevation: 3 },
  },
  animation: { duration: { fast: 120, medium: 240, slow: 400 } },
};
