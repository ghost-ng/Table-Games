import React from 'react';
import { useTheme } from '../../../theme/ThemeProvider';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TANK_APPEARANCES, normalizeTankAppearance, type TankAppearanceId, type TankVisualStyle } from '../../../utils/artillery-tank-appearance';
import { TankAppearanceVisual } from './TankAppearanceVisual';
export function TankAppearancePicker({ selected, onSelect, playerLabel = 'Player', color = '#6cf6d0', styleMode = 'cosmic' }: { selected: TankAppearanceId; onSelect: (id: TankAppearanceId) => void; playerLabel?: string; color?: string; styleMode?: TankVisualStyle }) {
  const {theme}=useTheme();
  return <View style={styles.container}>
    <Text style={[styles.hint,{color:theme.colors.textMuted}]}>Tank appearance · scroll for 6 designs</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator nestedScrollEnabled contentContainerStyle={styles.row} accessibilityLabel={`${playerLabel} tank appearances`}>
      {TANK_APPEARANCES.map(profile => {
        const active = normalizeTankAppearance(selected) === profile.id;
        return <Pressable key={profile.id} accessibilityRole="button" accessibilityLabel={`${playerLabel}: ${profile.name}. ${profile.description}. Cosmetic only.`} accessibilityState={{ selected: active }} {...(Platform.OS==='web'?{'aria-pressed':active}:{})} onPress={() => onSelect(profile.id)} style={[styles.card, active && { borderColor: color, backgroundColor: '#193445' }]}>
          <TankAppearanceVisual appearance={profile.id} color={color} styleMode={styleMode}/>
          <Text style={[styles.name, active && { color }]}>{active ? '✓ ' : ''}{profile.name}</Text>
        </Pressable>;
      })}
    </ScrollView>
  </View>;
}
const styles = StyleSheet.create({ container: { minWidth: 0, width: '100%', marginTop: 6 }, hint: { color: '#a9bdcb', fontSize: 11, marginBottom: 5 }, row: { gap: 7, paddingBottom: 8 }, card: { width: 88, minHeight: 73, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#365164', borderRadius: 9, backgroundColor: '#102330', paddingBottom: 6 }, name: { color: '#e5f3fa', fontSize: 11, fontWeight: '700' } });
