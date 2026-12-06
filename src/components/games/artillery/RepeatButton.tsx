import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, Text } from 'react-native';
import { useTheme } from '../../../theme/ThemeProvider';

type Props = { label: string; title: string; onStep: () => void; disabled?: boolean };
/** One immediate step, then a controlled repeat independent of OS keyboard repeat. */
export default function RepeatButton({ label, title, onStep, disabled = false }: Props) {
  const { theme } = useTheme();
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const latest = useRef({ onStep, disabled }); latest.current = { onStep, disabled };
  const held = useRef(false);
  const key = useRef<string | null>(null);
  const delay = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const release = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressPress = useRef(false);
  const clearTimers = useCallback(() => {
    if (delay.current !== null) clearTimeout(delay.current);
    if (repeat.current !== null) clearInterval(repeat.current);
    delay.current = null; repeat.current = null; held.current = false; key.current = null;
  }, []);
  const stop = useCallback(() => { clearTimers(); setPressed(false); }, [clearTimers]);
  const start = () => {
    if (held.current || latest.current.disabled) return;
    held.current = true; setPressed(true); latest.current.onStep();
    delay.current = setTimeout(() => {
      if (!held.current || latest.current.disabled) { stop(); return; }
      latest.current.onStep();
      repeat.current = setInterval(() => {
        if (!held.current || latest.current.disabled) stop(); else latest.current.onStep();
      }, 85);
    }, 350);
  };
  useEffect(() => { if (disabled) stop(); }, [disabled, stop]);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const visibility = () => { if (document.hidden) stop(); };
      window.addEventListener('blur', stop); document.addEventListener('visibilitychange', visibility);
      return () => { window.removeEventListener('blur', stop); document.removeEventListener('visibilitychange', visibility); clearTimers(); };
    }
    const subscription = AppState.addEventListener('change', state => { if (state !== 'active') stop(); });
    return () => { subscription.remove(); clearTimers(); if (release.current !== null) clearTimeout(release.current); };
  }, [clearTimers, stop]);
  if (Platform.OS === 'web') return <button type="button" aria-label={label} disabled={disabled}
    style={{ width: 44, minWidth: 44, height: 44, minHeight: 44, flexShrink: 0, boxSizing: 'border-box', padding: 0, borderRadius: 10, border: `${focused ? 2 : 1}px solid ${focused ? theme.colors.primary : theme.colors.border}`, background: theme.colors.surfaceRaised, color: theme.colors.text, fontFamily: 'Inter, sans-serif', fontSize: 24, lineHeight: '30px', opacity: disabled ? 0.45 : pressed ? 0.7 : 1, touchAction: 'none', userSelect: 'none', cursor: disabled ? 'default' : 'pointer', outline: 'none' }}
    onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); stop(); }}
    onPointerDown={event => { if (event.button !== 0 || disabled) return; event.preventDefault(); event.stopPropagation(); event.currentTarget.focus({ preventScroll: true }); event.currentTarget.setPointerCapture(event.pointerId); start(); }}
    onPointerUp={event => { event.preventDefault(); event.stopPropagation(); stop(); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
    onPointerCancel={stop} onLostPointerCapture={stop}
    onTouchStart={event => event.stopPropagation()} onTouchMove={event => event.stopPropagation()}
    onKeyDown={event => { if (event.key !== ' ' && event.key !== 'Enter') return; event.preventDefault(); event.stopPropagation(); if (event.repeat || key.current !== null) return; key.current = event.key; start(); }}
    onKeyUp={event => { if (event.key !== ' ' && event.key !== 'Enter') return; event.preventDefault(); event.stopPropagation(); stop(); }}
    onClick={event => { event.preventDefault(); event.stopPropagation(); if (event.detail === 0 && !held.current && !latest.current.disabled) latest.current.onStep(); }}
  >{title}</button>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
    onPressIn={() => { if (release.current !== null) clearTimeout(release.current); suppressPress.current = true; start(); }}
    onPressOut={() => { stop(); release.current = setTimeout(() => { suppressPress.current = false; }, 0); }}
    onPress={() => { if (suppressPress.current) { suppressPress.current = false; return; } if (!latest.current.disabled) latest.current.onStep(); }}
    onBlur={stop} onTouchCancel={stop}
    style={{ width: 44, minWidth: 44, height: 44, minHeight: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceRaised, opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }}>
    <Text style={{ fontFamily: 'Inter', fontSize: 24, color: theme.colors.text }}>{title}</Text>
  </Pressable>;
}
