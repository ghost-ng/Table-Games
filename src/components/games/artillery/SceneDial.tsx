import React, { useEffect, useRef, useState } from 'react';
import { Platform, Text, View, type GestureResponderEvent } from 'react-native';
import { useTheme } from '../../../theme/ThemeProvider';
import RepeatButton from './RepeatButton';
type Props = {
    label: string;
    value: number;
    min: number;
    max: number;
    unit?: string;
    onChange: (value: number) => void;
    onInteractionChange?: (active: boolean) => void;
};
/** A 270-degree control with pointer capture, native touch, and keyboard parity. */
export default function SceneDial({ label, value, min, max, unit = '%', onChange, onInteractionChange }: Props) {
    const { theme } = useTheme();
    const [focused, setFocused] = useState(false);
    const dragging = useRef(false);
    const interactionCallback = useRef(onInteractionChange);
    interactionCallback.current = onInteractionChange;
    const webKnob = useRef<HTMLDivElement | null>(null);
    useEffect(() => {
        // A non-passive listener prevents nested browser/RN scrolling on touch.
        const element = webKnob.current;
        const ownTouch = (event: TouchEvent) => { event.stopPropagation(); if (event.cancelable)
            event.preventDefault(); };
        element?.addEventListener('touchmove', ownTouch, { passive: false });
        return () => { element?.removeEventListener('touchmove', ownTouch); if (dragging.current)
            interactionCallback.current?.(false); };
    }, []);
    const lastAngle = useRef<number | null>(null);
    const current = useRef(value);
    if (!dragging.current)
        current.current = value;
    const clamp = (next: number) => {
        current.current = Math.max(min, Math.min(max, next));
        onChange(Math.round(current.current));
    };
    const stopDrag = () => { if (dragging.current)
        interactionCallback.current?.(false); dragging.current = false; lastAngle.current = null; };
    const turn = (x: number, y: number, size: number) => {
        if (Math.hypot(x - size / 2, y - size / 2) < size * .16)
            return;
        const degrees = Math.atan2(x - size / 2, size / 2 - y) * 180 / Math.PI;
        if (lastAngle.current === null) {
            // Taps select a position on the arc; the bottom gap preserves value.
            if (degrees >= -135 && degrees <= 135)
                clamp(min + (degrees + 135) / 270 * (max - min));
        }
        else {
            // Crossing atan2's ±180 seam is a small movement, never a full sweep.
            const delta = ((degrees - lastAngle.current + 540) % 360) - 180;
            clamp(current.current + delta / 270 * (max - min));
        }
        lastAngle.current = degrees;
    };
    const rotation = -135 + (value - min) / (max - min) * 270;
    const description = `${Math.round(value)}${unit}`;
    const face = <View pointerEvents="none" style={{ width: 104, height: 104, borderRadius: 52, borderWidth: 3, borderColor: focused ? theme.colors.primary : theme.colors.border, backgroundColor: theme.colors.surfaceRaised, alignItems: 'center', justifyContent: 'center', shadowColor: '#071626', shadowOffset: { width: 0, height: 4 }, shadowOpacity: .2, shadowRadius: 5 }}>
    {Array.from({ length: 13 }, (_, i) => {
            const radians = (-135 + i * 22.5) * Math.PI / 180;
            return <View key={i} style={{ position: 'absolute', left: 48 + Math.sin(radians) * 42, top: 48 - Math.cos(radians) * 42, width: 3, height: 3, borderRadius: 2, backgroundColor: i / 12 <= (value - min) / (max - min) ? theme.colors.primary : theme.colors.border }}/>;
        })}
    <View style={{ position: 'absolute', width: 72, height: 72, borderRadius: 36, borderWidth: 1, borderColor: theme.colors.border, transform: [{ rotate: `${rotation}deg` }] }}><View style={{ position: 'absolute', left: 32, top: 5, width: 6, height: 15, borderRadius: 3, backgroundColor: theme.colors.primary }}/></View>
    <Text style={{ fontFamily: 'Inter', color: theme.colors.text, fontSize: 18, fontWeight: '800', marginTop: 12 }}>{description}</Text>
  </View>;
    const pointerPosition = (event: React.PointerEvent<HTMLDivElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        turn(event.clientX - rect.left, event.clientY - rect.top, rect.width);
    };
    const nativePosition = (event: GestureResponderEvent) => turn(event.nativeEvent.locationX, event.nativeEvent.locationY, 104);
    const knob = Platform.OS === 'web' ? React.createElement('div', {
        ref: webKnob, role: 'slider', tabIndex: 0, 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': value, 'aria-valuetext': description,
        style: { width: 104, height: 104, borderRadius: '50%', touchAction: 'none', userSelect: 'none', cursor: 'grab', outline: 'none' },
        onFocus: () => setFocused(true), onBlur: () => { setFocused(false); stopDrag(); },
        onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
            if (event.button !== 0)
                return;
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.focus({ preventScroll: true });
            event.currentTarget.setPointerCapture(event.pointerId);
            lastAngle.current = null;
            current.current = value;
            dragging.current = true;
            interactionCallback.current?.(true);
            pointerPosition(event);
        },
        onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => {
            event.stopPropagation();
            if (dragging.current)
                pointerPosition(event);
        },
        onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => {
            event.stopPropagation();
            stopDrag();
            if (event.currentTarget.hasPointerCapture(event.pointerId))
                event.currentTarget.releasePointerCapture(event.pointerId);
        },
        onPointerCancel: stopDrag, onLostPointerCapture: stopDrag,
        onTouchStart: (event: React.TouchEvent<HTMLDivElement>) => event.stopPropagation(), onTouchMove: (event: React.TouchEvent<HTMLDivElement>) => event.stopPropagation(), onTouchEnd: stopDrag, onTouchCancel: stopDrag,
        onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
            const delta = event.shiftKey ? 10 : 1;
            if (['ArrowUp', 'ArrowRight'].includes(event.key))
                clamp(current.current + delta);
            else if (['ArrowDown', 'ArrowLeft'].includes(event.key))
                clamp(current.current - delta);
            else if (event.key === 'Home')
                clamp(min);
            else if (event.key === 'End')
                clamp(max);
            else
                return;
            event.preventDefault();
        },
    }, face) : <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value, text: description }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={event => clamp(value + (event.nativeEvent.actionName === 'increment' ? 1 : -1))} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={event => { lastAngle.current = null; current.current = value; dragging.current = true; interactionCallback.current?.(true); nativePosition(event); }} onResponderMove={nativePosition} onResponderRelease={stopDrag} onResponderTerminate={stopDrag} onResponderTerminationRequest={() => false}>{face}</View>;
    return <View style={{ flex: 1, minWidth: 140, alignItems: 'center', gap: 8 }}>
    <Text style={{ fontFamily: 'Inter', color: theme.colors.text, fontSize: 16, fontWeight: '700' }}>{label}</Text>
    {knob}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {([-1, 1] as const).map(direction => <RepeatButton key={direction} label={`${direction < 0 ? 'Decrease' : 'Increase'} ${label}`} title={direction < 0 ? '−' : '+'} disabled={direction < 0 ? value <= min : value >= max} onStep={() => clamp(current.current + direction)}/>)}
    </View>
  </View>;
}
