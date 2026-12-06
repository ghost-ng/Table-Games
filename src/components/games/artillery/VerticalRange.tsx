import React, { useEffect, useRef } from 'react';
import { Platform, Text, View, type GestureResponderEvent } from 'react-native';
import { useTheme } from '../../../theme/ThemeProvider';
import RepeatButton from './RepeatButton';
type Props = {
    trackHeight?: number;
    label: string;
    value: number;
    min: number;
    max: number;
    unit: string;
    disabled: boolean;
    onChange: (value: number) => void;
    onInteractionChange: (active: boolean) => void;
};
export default function VerticalRange({ label, value, min, max, unit, disabled, onChange, onInteractionChange, trackHeight = 112 }: Props) {
    const { theme } = useTheme();
    const interacting = useRef(false);
    const callback = useRef(onInteractionChange);
    callback.current = onInteractionChange;
    const valueRef = useRef(value);
    valueRef.current = value;
    const start = () => { if (!disabled && !interacting.current) {
        interacting.current = true;
        callback.current(true);
    } };
    const end = () => { if (interacting.current) {
        interacting.current = false;
        callback.current(false);
    } };
    useEffect(() => () => { if (interacting.current)
        callback.current(false); }, []);
    const change = (next: number) => onChange(Math.max(min, Math.min(max, Math.round(next))));
    const touch = (event: GestureResponderEvent) => change(max - Math.max(0, Math.min(trackHeight, event.nativeEvent.locationY)) / trackHeight * (max - min));
    const range = Platform.OS === 'web' ? React.createElement('input', {
        type: 'range', min, max, step: 1, value, disabled, orient: 'vertical', 'aria-label': label, 'aria-orientation': 'vertical', 'aria-valuetext': `${value}${unit}`,
        style: { writingMode: 'vertical-lr', direction: 'rtl', width: 44, height: trackHeight, margin: 0, accentColor: '#56CDB5', touchAction: 'none', userSelect: 'none' },
        onChange: (event: React.ChangeEvent<HTMLInputElement>) => change(Number(event.target.value)),
        onPointerDown: (event: React.PointerEvent<HTMLInputElement>) => { event.stopPropagation(); event.currentTarget.focus({ preventScroll: true }); start(); event.currentTarget.setPointerCapture(event.pointerId); },
        onPointerMove: (event: React.PointerEvent<HTMLInputElement>) => event.stopPropagation(),
        onPointerUp: (event: React.PointerEvent<HTMLInputElement>) => { event.stopPropagation(); end(); }, onPointerCancel: end, onLostPointerCapture: end, onBlur: end,
        onTouchStart: (event: React.TouchEvent<HTMLInputElement>) => { event.stopPropagation(); start(); }, onTouchMove: (event: React.TouchEvent<HTMLInputElement>) => event.stopPropagation(), onTouchEnd: end, onTouchCancel: end,
        onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => { if (['ArrowUp', 'ArrowRight'].includes(event.key))
            change(valueRef.current + 1);
        else if (['ArrowDown', 'ArrowLeft'].includes(event.key))
            change(valueRef.current - 1);
        else if (event.key === 'Home')
            change(min);
        else if (event.key === 'End')
            change(max);
        else
            return; event.preventDefault(); event.stopPropagation(); },
    }) : <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityState={{ disabled }} accessibilityValue={{ min, max, now: value, text: `${value}${unit}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={event => { if (!disabled)
        change(value + (event.nativeEvent.actionName === 'increment' ? 1 : -1)); }} onStartShouldSetResponder={() => !disabled} onMoveShouldSetResponder={() => !disabled} onResponderGrant={event => { start(); touch(event); }} onResponderMove={touch} onResponderRelease={end} onResponderTerminate={end} onResponderTerminationRequest={() => false} style={{ width: 44, height: trackHeight, alignItems: 'center' }}><View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, width: 6, backgroundColor: theme.colors.border, borderRadius: 4 }}/><View pointerEvents="none" style={{ position: 'absolute', top: (1 - (value - min) / (max - min)) * (trackHeight - 26), width: 26, height: 26, borderRadius: 13, backgroundColor: theme.colors.primary }}/></View>;
    return <View style={{ flex: 1, minWidth: 94, gap: 5, alignItems: 'center', opacity: disabled ? .5 : 1 }}>
  <Text style={{ fontFamily: 'Inter', fontSize: 15, fontWeight: '700', color: theme.colors.text }}>{label} {Math.round(value)}{unit}</Text>
  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>{range}<View style={{ height: trackHeight, justifyContent: 'space-between' }}>{([1, -1] as const).map(step => <RepeatButton key={step} label={`${step > 0 ? 'Increase' : 'Decrease'} ${label}`} title={step > 0 ? '+' : '−'} disabled={disabled || (step > 0 ? value >= max : value <= min)} onStep={() => change(valueRef.current + step)}/>)}</View></View>
 </View>;
}
