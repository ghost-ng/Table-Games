import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { useWebFocusRing } from '../../utils/useWebFocusRing';
import { ThemedText } from './ThemedText';

export interface GameHeaderProps {
  title: string;
  onBack: () => void;
  trailingAction?: ReactNode;
}

export function GameHeader({ title, onBack, trailingAction }: GameHeaderProps) {
  const { theme } = useTheme();
  const focus = useWebFocusRing(theme.colors.focus);
  return (
    <View style={[styles.header, { borderBottomColor: theme.colors.border, borderBottomWidth: theme.materials.boardBorderWidth }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={onBack}
        onFocus={focus.onFocus}
        onBlur={focus.onBlur}
        hitSlop={6}
        style={({ pressed }) => [styles.back, { borderRadius: theme.borderRadius.md, backgroundColor: theme.colors.surfaceRaised, borderWidth: theme.materials.boardBorderWidth, borderColor: theme.colors.border, shadowColor: theme.shadows.sm.shadowColor, shadowOffset: { width: 0, height: theme.materials.cellDepth / 2 }, shadowOpacity: theme.materials.pieceShadowOpacity / 2, shadowRadius: theme.materials.cellDepth, opacity: pressed ? 0.75 : 1 }, focus.style]}
      >
        <View accessible={false} style={styles.arrow}>
          <View style={[styles.arrowStem, { backgroundColor: theme.colors.text }]} />
          <View style={[styles.arrowHead, { borderColor: theme.colors.text }]} />
        </View>
      </Pressable>
      <ThemedText accessibilityRole="header" variant="heading" style={styles.title}>{title}</ThemedText>
      {trailingAction != null ? <View style={styles.trailing}>{trailingAction}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingVertical: 0, borderBottomWidth: 1 },
  back: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  arrow: { width: 16, height: 16, justifyContent: 'center' },
  arrowStem: { height: 2, width: 14 },
  arrowHead: { position: 'absolute', left: 1, width: 8, height: 8, borderLeftWidth: 2, borderBottomWidth: 2, transform: [{ rotate: '45deg' }] },
  title: { flex: 1, flexShrink: 1, fontSize: 16, lineHeight: 20 },
  trailing: { flexShrink: 0 },
});
