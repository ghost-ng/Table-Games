import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../../theme/ThemeProvider';
import { MahjongText } from './MahjongText';

type Props = { wallCount: number; variant: 'hong-kong' | 'american' };
type SideProps = { count: number; vertical?: boolean; color: string };

/** Each small rectangle represents one tile; pairs are shown as offset stacks. */
function WallSide({ count, vertical = false, color }: SideProps) {
  const stacks = Math.ceil(count / 2);
  return <View aria-hidden accessible={false} style={[styles.side, vertical ? styles.vertical : styles.horizontal]}>
    {Array.from({ length: stacks }, (_, index) => {
      const paired = index * 2 + 1 < count;
      return <View key={index} style={vertical ? styles.verticalStack : styles.horizontalStack}>
        {paired ? <View style={[styles.tile, vertical ? styles.verticalLower : styles.horizontalLower, { backgroundColor: '#CFD6BE' }]} /> : null}
        <View style={[styles.tile, vertical ? styles.verticalUpper : styles.horizontalUpper, { backgroundColor: color }]} />
      </View>;
    })}
  </View>;
}

/** Public count only: a balanced diagram, not the physical break or draw order. */
export const MahjongWall = memo(function MahjongWall({ wallCount, variant }: Props) {
  const { themeName } = useTheme();
  const count = Math.max(0, Math.min(variant === 'american' ? 152 : 144, Math.floor(Number.isFinite(wallCount) ? wallCount : 0)));
  const sides = Array.from({ length: 4 }, (_, index) => Math.floor(count / 4) + (index < count % 4 ? 1 : 0));
  const tileColor = themeName === 'arcade' ? '#6ECABD' : themeName === 'retro' ? '#A4C39B' : '#8DC6B8';
  return <View testID="mahjong-wall" accessible accessibilityRole="image" accessibilityLabel={`${count} tiles remaining in the wall. Schematic arrangement, not the exact wall break.`} style={styles.wall}>
    <View aria-hidden accessible={false} style={styles.top}><WallSide count={sides[0]} color={tileColor} /></View>
    <View aria-hidden accessible={false} style={styles.right}><WallSide count={sides[1]} color={tileColor} vertical /></View>
    <View aria-hidden accessible={false} style={styles.bottom}><WallSide count={sides[2]} color={tileColor} /></View>
    <View aria-hidden accessible={false} style={styles.left}><WallSide count={sides[3]} color={tileColor} vertical /></View>
    <View aria-hidden accessible={false} style={styles.center}>
      <MahjongText style={styles.count}>{count}</MahjongText>
      <MahjongText variant="caption" style={styles.label}>tiles remaining</MahjongText>

    </View>
  </View>;
});

const styles = StyleSheet.create({
  wall: { height: 136, width: '100%', position: 'relative', backgroundColor: '#194F47', borderRadius: 10, borderWidth: 1, borderColor: '#6B9584', overflow: 'hidden' },
  top: { position: 'absolute', top: 7, left: 25, right: 25, height: 13 },
  bottom: { position: 'absolute', bottom: 7, left: 25, right: 25, height: 13 },
  left: { position: 'absolute', top: 23, bottom: 23, left: 8, width: 13 },
  right: { position: 'absolute', top: 23, bottom: 23, right: 8, width: 13 },
  side: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  horizontal: { flexDirection: 'row', gap: 1 },
  vertical: { flexDirection: 'column', gap: 1 },
  horizontalStack: { flex: 1, maxWidth: 11, height: 13, position: 'relative' },
  verticalStack: { flex: 1, maxHeight: 5, width: 13, position: 'relative' },
  tile: { position: 'absolute', borderRadius: 1, borderWidth: 0.5, borderColor: '#123E37' },
  horizontalLower: { left: 1, right: 0, top: 4, bottom: 0 },
  horizontalUpper: { left: 0, right: 1, top: 0, bottom: 4 },
  verticalLower: { top: 1, bottom: 0, left: 4, right: 0 },
  verticalUpper: { top: 0, bottom: 1, left: 0, right: 4 },
  center: { position: 'absolute', top: 23, bottom: 23, left: 25, right: 25, alignItems: 'center', justifyContent: 'center' },
  count: { color: '#FFF8E8', fontSize: 26, fontWeight: '800' },
  label: { color: '#FFF8E8', fontSize: 14 },
  note: { color: '#C2DAD0', fontSize: 14 },
});
