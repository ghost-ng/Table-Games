import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextProps } from 'react-native';
import { useRouter } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { GameShell } from '../../src/components/ui/GameShell';
import { Button } from '../../src/components/ui/Button';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useResponsive } from '../../src/utils/layout';
import { createShotPlayback } from '../../src/utils/artillery-animation';
import { sceneryUrl } from '../../src/components/games/artillery/scenery';
import PayloadIcon from '../../src/components/games/artillery/PayloadIcon';
import RepeatButton from '../../src/components/games/artillery/RepeatButton';
import VerticalRange from '../../src/components/games/artillery/VerticalRange';
import SceneDial from '../../src/components/games/artillery/SceneDial';
import Windsock from '../../src/components/games/artillery/Windsock';
import { useArtilleryFeedback } from '../../src/components/games/artillery/useArtilleryFeedback';
import { initialTankAim, setTankAim, nudgeTankAim, type TankAimMemory } from '../../src/components/games/artillery/aimMemory';
import ArtilleryBoard from '../../src/components/games/artillery/ArtilleryBoard';
import { ARTILLERY_DRONE_PASS_SECONDS, createArtilleryGame, getArtilleryDronePosition, hasArtilleryWeapon, moveArtilleryTank, skipArtilleryTurn, generateArtilleryBotNames, fireArtilleryShot, activateShield, nextArtilleryRound, DEFAULT_ARTILLERY_SCENE, ARTILLERY_MIN_OBSTACLES, ARTILLERY_MAX_OBSTACLES, expireArtilleryEMPWindow, ARTILLERY_EMP_WINDOW_MS, ARTILLERY_START_HEALTH, ARTILLERY_WEAPON_ORDER, ARTILLERY_WEAPONS } from '../../src/engines/artillery';
import { chooseArtilleryShot, chooseArtilleryMove } from '../../src/ai/artillery-ai';
type Game = ReturnType<typeof createArtilleryGame>;
type Aim = Parameters<typeof fireArtilleryShot>[1];
type Shot = ReturnType<typeof fireArtilleryShot>['shot'];
type Scenery = 'aurora' | 'sunset' | 'crystal' | 'synthwave' | 'forest' | 'coast' | 'alpine' | 'lunar' | 'gasgiant' | 'volcanic';
const SCENES: {
    id: Scenery;
    name: string;
    description: string;
    backdropUrl?: string;
}[] = [
    { id: 'aurora', name: 'Aurora Canyon', description: 'Northern lights over alien ravines' },
    { id: 'sunset', name: 'Ringworld Dunes', description: 'Warm sands beneath a giant ringed world' },
    { id: 'crystal', name: 'Prism Peaks', description: 'Glowing crystals and violet mountains' },
    { id: 'synthwave', name: 'Midnight Circuit', description: 'An electric skyline beyond the grid' },
    { id: 'forest', name: 'Forest Valley', description: 'Evergreen forests beneath rugged mountain ridges' },
    { id: 'coast', name: 'Coastal Cliffs', description: 'Weathered sea cliffs above a wide blue ocean' },
    { id: 'alpine', name: 'Alpine Lake', description: 'Clear mountain water and snow-capped peaks' },
    { id: 'lunar', name: 'Lunar Frontier', description: 'Silent moon craters beneath a distant planet' },
    { id: 'gasgiant', name: 'Gas Giant Horizon', description: 'A vast banded planet above a rocky moon' },
    { id: 'volcanic', name: 'Volcanic Planet', description: 'Black volcanic ridges and glowing lava beneath alien skies' },
];
const SPACE_SCENES: Scenery[] = ['lunar', 'gasgiant', 'volcanic'];
function scenesForStyle(style: 'cosmic' | 'neon' | 'retro' | 'realistic') {
    if (style === 'realistic')
        return SCENES.filter(scene => scene.id !== 'crystal' && scene.id !== 'synthwave').map(scene => ({ ...scene, name: scene.id === 'sunset' ? 'Sunset Mesas' : scene.name, description: scene.id === 'aurora' ? 'Northern lights over alpine mountains' : scene.id === 'sunset' ? 'Sunlit sandstone mesas and desert skies' : scene.description }));
    if (style === 'neon') {
        const arcadeNames: Record<string, [string, string]> = { aurora: ['Arcade Canyon', 'Mint mesas beneath a bright ribbon sky'], sunset: ['Sunburst Mesas', 'Bold red desert cliffs and a golden sun'], crystal: ['Crystal Carnival', 'Cyan gems and lavender cartoon peaks'], synthwave: ['Sunset Circuit', 'A colorful illustrated city beneath a striped sun'] };
        return SCENES.filter(scene => !!arcadeNames[scene.id]).map(scene => ({ ...scene, name: arcadeNames[scene.id][0], description: arcadeNames[scene.id][1] }));
    }
    return SCENES.filter(scene => scene.id !== 'forest' && scene.id !== 'coast' && scene.id !== 'alpine' && (style === 'cosmic' || !SPACE_SCENES.includes(scene.id)));
}
const TEAM_NAMES = ['Teal team', 'Orange team'];
const TEAM_COLORS = ['#73E8D0', '#FFB568'];
const COLORS = ['#73E8D0', '#FFB568', '#C5A0FF', '#FF7DA8'];
function Copy({ style, ...props }: TextProps) { const { theme } = useTheme(); return <Text {...props} style={[{ fontFamily: 'Inter', fontSize: 15, lineHeight: 21, color: theme.colors.text }, style]}/>; }
function SetupCell({ children }: { children: React.ReactNode }) {
    const { theme } = useTheme();
    return <View style={{ flexGrow: 1, flexBasis: 140, minWidth: 0, padding: 10, gap: 6, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12 }}>{children}</View>;
}
function Choice({ label, selected, onPress, disabled = false }: {
    label: string;
    selected: boolean;
    onPress: () => void;
    disabled?: boolean;
}) {
    const { theme } = useTheme();
    const compactLabel = label === '1 player vs AI' ? 'Solo + AI' : label === 'Unlimited rounds' ? 'Unlimited' : /^Best of /.test(label) ? label.replace('Best of ', '') : /^\d+ (players|tanks)$/.test(label) ? label.split(' ')[0] : /^\d+ seconds$/.test(label) ? label.replace(' seconds', 's') : label;
    return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }} {...(Platform.OS === 'web' ? { 'aria-pressed': selected } : {})} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.choice, { borderColor: selected ? theme.colors.primary : theme.colors.border, backgroundColor: selected ? theme.colors.primary : theme.colors.surfaceRaised, opacity: disabled ? .45 : pressed ? .75 : 1 }]}>
    <Copy style={{ fontWeight: '700', color: selected ? theme.colors.onPrimary : theme.colors.text }}>{compactLabel}</Copy>
    </Pressable>;
}
function Dial({ label, value, min, max, onChange, disabled, unit, onInteractionChange, dense = false }: {
    label: string;
    value: number;
    min: number;
    max: number;
    onChange: (n: number) => void;
    disabled: boolean;
    unit?: string;
    onInteractionChange?: (active: boolean) => void;
    dense?: boolean;
}) {
    const { theme } = useTheme();
    const [trackWidth, setTrackWidth] = useState(100);
    useEffect(() => () => onInteractionChange?.(false), [onInteractionChange]);
    const clamp = (n: number) => onChange(Math.max(min, Math.min(max, Math.round(n))));
    const end = () => onInteractionChange?.(false);
    const nativeAim = (x: number) => clamp(min + Math.max(0, Math.min(1, x / Math.max(1, trackWidth))) * (max - min));
    const track = Platform.OS === 'web' ? React.createElement('input', {
        'aria-label': label, 'aria-valuetext': `${Math.round(value)}${unit ?? (label === 'Angle' ? '°' : '%')}`,
        onPointerDown: (event: React.PointerEvent<HTMLInputElement>) => { event.stopPropagation(); event.currentTarget.focus({ preventScroll: true }); event.currentTarget.setPointerCapture(event.pointerId); onInteractionChange?.(true); },
        onPointerUp: end, onPointerCancel: end, onLostPointerCapture: end, onBlur: end,
        onTouchStart: (event: React.TouchEvent<HTMLInputElement>) => event.stopPropagation(), onTouchMove: (event: React.TouchEvent<HTMLInputElement>) => event.stopPropagation(),
        type: 'range', min, max, step: 1, value, disabled, onChange: (event: React.ChangeEvent<HTMLInputElement>) => clamp(Number(event.target.value)),
        style: { flex: 1, minWidth: 32, height: 44, margin: 0, accentColor: '#56CDB5', touchAction: 'none', cursor: disabled ? 'default' : 'pointer' }
    }) : <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityState={{ disabled }} accessibilityValue={{ min, max, now: value }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={event => {
            if (!disabled)
                clamp(value + (event.nativeEvent.actionName === 'increment' ? 1 : -1));
        }} onLayout={event => setTrackWidth(event.nativeEvent.layout.width)} onStartShouldSetResponder={() => !disabled} onMoveShouldSetResponder={() => !disabled} onResponderGrant={event => { onInteractionChange?.(true); nativeAim(event.nativeEvent.locationX); }} onResponderMove={event => nativeAim(event.nativeEvent.locationX)} onResponderRelease={end} onResponderTerminate={end} onResponderTerminationRequest={() => false} style={{ flex: 1, minWidth: 32, height: 44, justifyContent: 'center' }}><View pointerEvents="none" style={{ height: 5, borderRadius: 3, backgroundColor: theme.colors.border }}/><View pointerEvents="none" style={{ position: 'absolute', left: Math.max(0, (trackWidth - 24) * (value - min) / (max - min)), width: 24, height: 24, borderRadius: 12, backgroundColor: theme.colors.primary }}/></View>;
    const step = (direction: -1 | 1) => <RepeatButton label={`${direction < 0 ? 'Decrease' : 'Increase'} ${label}`} title={direction < 0 ? '−' : '+'} disabled={disabled || (direction < 0 ? value <= min : value >= max)} onStep={() => clamp(value + direction)}/>;
    const valueText = `${Math.round(value)}${unit ?? (label === 'Angle' ? '°' : '%')}`;
    return dense ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, flexShrink: 0 }}><View style={{ width: 49 }}><Copy style={{ fontSize: 14, lineHeight: 18, fontWeight: '700' }}>{label}</Copy><Copy style={{ fontSize: 14, lineHeight: 18 }}>{valueText}</Copy></View>{step(-1)}{track}{step(1)}</View> : <View style={{ flexGrow: 0, flexShrink: 0, alignSelf: 'stretch', minWidth: 140, gap: 4 }}><View style={styles.row}><Copy style={{ flex: 1, fontWeight: '700' }}>{label}</Copy><Copy style={{ fontWeight: '700' }}>{valueText}</Copy></View><View style={styles.row}>{step(-1)}{track}{step(1)}</View></View>;
}
function FireButton({ onPress, disabled, reducedMotion }: {
    onPress: () => void;
    disabled: boolean;
    reducedMotion: boolean;
}) {
    const [focused, setFocused] = useState(false);
    return <Pressable accessibilityRole="button" accessibilityLabel="FIRE" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={({ pressed }) => ({ minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: focused ? '#FFFFFF' : disabled ? '#59616F' : '#FFD68B', backgroundColor: disabled ? '#424A57' : pressed ? '#D94726' : '#FF6944', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', shadowColor: '#FF733B', shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 3 }, transform: [{ translateY: pressed && !reducedMotion ? 2 : 0 }] })}>
  <View pointerEvents="none" style={{ position: 'absolute', left: 5, right: 5, top: 4, height: 22, borderTopWidth: 2, borderColor: disabled ? '#717A88' : '#FFE2AA', borderRadius: 10, backgroundColor: disabled ? '#FFFFFF08' : '#FFFFFF18' }}/>
  <View pointerEvents="none" style={{ position: 'absolute', left: 9, right: 9, bottom: 4, height: 5, borderRadius: 3, backgroundColor: disabled ? '#262C35' : '#A93422' }}/>
  <Text style={{ fontFamily: 'Inter', fontSize: 16, lineHeight: 22, letterSpacing: 1, fontWeight: '800', color: disabled ? '#ADB4C0' : '#28180D' }}>FIRE</Text>
 </Pressable>;
}
export default function CraterClashScreen() {
    const router = useRouter();
    const { theme } = useTheme();
    const { width, height, isLandscape } = useResponsive();
    const worldCardWidth = Math.max(156, Math.min(220, Math.round(width * .56)));
    const reducedMotion = useReducedMotion();
    const [players, setPlayers] = useState(2);
    const [humans, setHumans] = useState(1);
    const [controlDragging, setControlDragging] = useState(false);
    const [aimExpanded, setAimExpanded] = useState(false);
    const [botNameSeed, setBotNameSeed] = useState(() => 1 + Math.floor(Math.random() * 999999));
    const [names, setNames] = useState(['You', 'Player 2', 'Player 3', 'Player 4']);
    const [teamMode, setTeamMode] = useState(false);
    const [teams, setTeams] = useState([0, 1, 0, 1]);
    const [terrain, setTerrain] = useState({ ...DEFAULT_ARTILLERY_SCENE });
    const [randomArtwork, setRandomArtwork] = useState(false);
    const [setupError, setSetupError] = useState('');
    const [bestOf, setBestOf] = useState<0 | 3 | 5 | 7>(0);
    const [turnSeconds, setTurnSeconds] = useState<0 | 15 | 30 | 60>(0);
    const [practice, setPractice] = useState(false);
    const [practiceMode, setPracticeMode] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState(false);
    const [hapticsEnabled, setHapticsEnabled] = useState(false);
    const [volume, setVolume] = useState(.5);
    const feedback = useArtilleryFeedback({ soundEnabled, hapticsEnabled, volume });
    const feedbackRef = useRef(feedback);
    feedbackRef.current = feedback;
    const [turnRemaining, setTurnRemaining] = useState(0);
    const turnClock = useRef<{
        key: string;
        remaining: number;
        last: number | null;
    } | null>(null);
    const [difficulty, setDifficulty] = useState<'easy' | 'normal' | 'hard'>('normal');
    const [styleMode, setStyleMode] = useState<'cosmic' | 'neon' | 'retro' | 'realistic'>('cosmic');
    const [scenery, setScenery] = useState<Scenery>('aurora');
    const [game, setGame] = useState<Game | null>(null);
    const aimCache = useRef(new Map<number, TankAimMemory>());
    const aimRound = useRef<number | null>(null);
    const enteredTank = useRef<number | null>(null);
    const airstrikeNoticeRound=useRef<number|null>(null);
    const [shieldRequest, setShieldRequest] = useState<{
        tankId: number;
        revision: number;
        round: number;
    } | null>(null);
    const [angle, setAngle] = useState(55);
    const [power, setPower] = useState(55);
    const [weapon, setWeapon] = useState<Aim['weapon']>('shell');
    const payloadScroll = useRef<ScrollView | null>(null);
    const payloadOffset = useRef(0);
    const payloadBounds = useRef<Partial<Record<Aim['weapon'], {
        x: number;
        width: number;
    }>>>({});
    const [payloadMetrics, setPayloadMetrics] = useState({ width: 0, content: 0, x: 0 });
    const [payloadWidth, setPayloadWidth] = useState(0);
    const [payloadPickerOpen, setPayloadPickerOpen] = useState(false);
    // Two 156px choices, their 6px gap, and two 44px arrows with 4px gaps.
    const compactPayloadPicker = (payloadWidth || (isLandscape ? 196 : width - 24)) < 414;

    const scrollPayload = useCallback((x: number) => {
        const target = Math.max(0, Math.min(x, Math.max(0, payloadMetrics.content - payloadMetrics.width)));
        payloadOffset.current = target;
        payloadScroll.current?.scrollTo({ x: target, animated: !reducedMotion });
    }, [payloadMetrics.content, payloadMetrics.width, reducedMotion]);
    const [help, setHelp] = useState(false);
    const [settings, setSettings] = useState(false);
    const [message, setMessage] = useState('Drag on the battlefield to aim, or use the controls.');
    const [shot, setShot] = useState<Shot>();
    const [progress, setProgress] = useState(0);
    const [animating, setAnimating] = useState(false);
    const [clockNow, setClockNow] = useState(Date.now);
    const [hellfireTarget, setHellfireTarget] = useState<{ x: number; y: number }>();
    const targetRef = useRef<{ x: number; y: number } | undefined>(undefined);
    const [launchCountdown, setLaunchCountdown] = useState<number>();
    const [hellfireArmed, setHellfireArmed] = useState(false);
    const launchPending = launchCountdown !== undefined || hellfireArmed;
    const pendingLaunch = useRef<{ deadline: number; revision: number; round: number; actor: number; phase: 'arming' | 'armed' } | null>(null);
    const launchTimer = useRef<ReturnType<typeof setInterval> | null>(null);
    const cancelLaunch = useCallback((clearTarget = false) => {
        pendingLaunch.current = null;
        if (launchTimer.current !== null) clearInterval(launchTimer.current);
        launchTimer.current = null;
        setLaunchCountdown(undefined);
        setHellfireArmed(false);
        if (clearTarget) { targetRef.current = undefined; setHellfireTarget(undefined); }
    }, []);
    const empRemaining = game?.empWindow ? Math.min(ARTILLERY_EMP_WINDOW_MS / 1000, Math.max(0, (game.empWindow.deadline - clockNow) / 1000)) : 0;
    const frame = useRef<number | null>(null);
    const empVisualTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const locked = useRef(false);
    const latest = useRef<Game | null>(null);
    latest.current = game;
    const compact = isLandscape;
    const phonePortrait = !isLandscape && width < 600;

    const [arenaSize, setArenaSize] = useState({ width: 500, height: 280 });
    const railWidth = 196;
    const landscapeBoardWidth = Math.max(1, Math.min(arenaSize.width, arenaSize.height * 1000 / 560));
    const current = game?.tanks[game.current];
    const active = !!game && game.phase === 'aim' && !!current?.human && !animating && !help && !settings && !shieldRequest && (!game.empWindow || empRemaining > 0);
    useEffect(() => { setPayloadPickerOpen(false); }, [game?.current, game?.round, game?.phase, help, settings, compactPayloadPicker]);
    const aimEnabled=active&&weapon!=='airstrike'&&weapon!=='hellfire';
    const inputMode = useRef({ active, weapon });
    inputMode.current = { active, weapon };
    const canTarget=!!game&&active&&hasArtilleryWeapon(game,weapon);

    const payloadLabel=(w:Aim['weapon'])=>game?.rules.practice?`${ARTILLERY_WEAPONS[w].name} ∞`:w==='airstrike'?(game?.airstrike.used?'Airstrike 0':game?.airstrike.unlocked?'Airstrike 1':'Airstrike · locked'):`${ARTILLERY_WEAPONS[w].name} ${w==='shell'?'∞':current?.ammo[w]??0}`;

    const [droneElapsed, setDroneElapsed] = useState(0);
    const [droneActive, setDroneActive] = useState(false);
    const canFire=canTarget && !launchPending && (weapon !== 'hellfire' || !!hellfireTarget && !droneActive);
    const [flyoverEnded, setFlyoverEnded] = useState(false);
    const droneTime = useRef(0);
    const dronePass = useRef(false);
    const startDronePass = useCallback((elapsed = 0) => {
        if (dronePass.current) return;
        droneTime.current = elapsed;
        dronePass.current = true;
        setDroneElapsed(elapsed);
        setDroneActive(true);
        setFlyoverEnded(false);
    }, []);

    useEffect(() => {
        if (!game || help || settings || !droneActive) return;
        let previous = Date.now();
        const timer = setInterval(() => {
            const now = Date.now();
            droneTime.current += (now - previous) / 1000;
            previous = now;
            if (droneTime.current >= ARTILLERY_DRONE_PASS_SECONDS) {
                droneTime.current = ARTILLERY_DRONE_PASS_SECONDS;
                dronePass.current = false;
                setDroneActive(false);
                setFlyoverEnded(true);
                cancelLaunch(true);
                clearInterval(timer);
            }
            setDroneElapsed(droneTime.current);
        }, 50);
        return () => clearInterval(timer);
    }, [!!game, help, settings, droneActive, cancelLaunch]);
    const drone = game && droneActive ? getArtilleryDronePosition(game, droneElapsed) : undefined;
    const rememberAim = useCallback((patch: Partial<Pick<TankAimMemory, 'angle' | 'power'>>) => {
        const state = latest.current;
        if (!state || locked.current || state.phase !== 'aim')
            return;
        const tank = state.tanks[state.current];
        if (!tank.human)
            return;
        const next = setTankAim(aimCache.current.get(tank.id) ?? initialTankAim(tank.x), patch);
        aimCache.current.set(tank.id, next);
        setAngle(next.angle);
        setPower(next.power);
    }, []);
    const setHumanAngle = (value: number) => rememberAim({ angle: value });
    const setHumanPower = (value: number) => rememberAim({ power: value });
    const cancel = useCallback(() => {
        cancelLaunch(true);
        dronePass.current = false;
        droneTime.current = 0;
        setDroneActive(false);
        setDroneElapsed(0);
        setFlyoverEnded(false);

        airstrikeNoticeRound.current=null;
        aimCache.current.clear();
        aimRound.current = null;
        enteredTank.current = null;
        setShieldRequest(null);
        if (empVisualTimer.current !== null) {
            clearTimeout(empVisualTimer.current);
            empVisualTimer.current = null;
        }
        if (frame.current !== null)
            cancelAnimationFrame(frame.current);
        frame.current = null;
        locked.current = false;
        setAnimating(false);
        setShot(undefined);
        setProgress(0);
    }, [cancelLaunch]);
    useEffect(() => () => {
        pendingLaunch.current = null;
        if (launchTimer.current !== null) clearInterval(launchTimer.current);
        if (empVisualTimer.current !== null)
            clearTimeout(empVisualTimer.current);
        if (frame.current !== null)
            cancelAnimationFrame(frame.current);
    }, []);
    const fire = useCallback((aim: Aim) => {
        const state = latest.current;
        if (!state || locked.current || state.phase !== 'aim')
            return;
        if (aim.weapon === 'hellfire') {
            if (!state.tanks[state.current].human && !dronePass.current) startDronePass(Math.max(0, Math.min(ARTILLERY_DRONE_PASS_SECONDS - .1, ((aim.droneOrigin?.x ?? -40) + 40) / 1080 * ARTILLERY_DRONE_PASS_SECONDS)));
            if (!dronePass.current || droneTime.current >= ARTILLERY_DRONE_PASS_SECONDS) return;
            aim = { ...aim, droneOrigin: getArtilleryDronePosition(state, droneTime.current) };
        }
        locked.current = true;
        if (empVisualTimer.current !== null) {
            clearTimeout(empVisualTimer.current);
            empVisualTimer.current = null;
            setShot(undefined);
            setProgress(0);
        }

        try {
            const now = Date.now();
            const result = fireArtilleryShot(state, aim, state.revision, { now });
            const playback = createShotPlayback(result.shot);
            feedbackRef.current.play('fire', aim.weapon);
            setMessage(result.shot.message);
            if (state.tanks[state.current].human) {
                const tank = state.tanks[state.current];
                aimCache.current.set(tank.id, setTankAim(aimCache.current.get(tank.id) ?? initialTankAim(tank.x), { angle: aim.angle, power: aim.power }));
            }
            setAngle(aim.angle);
            setPower(aim.power);
            setShot(result.shot);
            setProgress(0);
            setAnimating(true);
            const finish = () => {
                const now = Date.now();
                setClockNow(now);
                const resolved = result.shot.weapon === 'emp' && result.state.empWindow ? { ...result.state, empWindow: { ...result.state.empWindow, deadline: now + ARTILLERY_EMP_WINDOW_MS } } : result.state;
                feedbackRef.current.play('impact', aim.weapon);
                latest.current = resolved;
                setGame(resolved);
                if (reducedMotion && (aim.weapon === 'emp' || aim.weapon === 'bunker')) {
                    setShot(result.shot);
                    setProgress(1);
                    empVisualTimer.current = setTimeout(() => { setShot(undefined); setProgress(0); empVisualTimer.current = null; }, aim.weapon === 'bunker' ? 1200 : 1100);
                }
                else {
                    setShot(undefined);
                    setProgress(0);
                }
                setAnimating(false);
                setWeapon('shell');
                locked.current = false;
                frame.current = null;
            };
            if (reducedMotion) {
                finish();
                return;
            }
            let start: number | undefined;
            const tick = (time: number) => {
                if (start === undefined)
                    start = time;
                const p = playback.progressAt(time - start);
                setProgress(p);
                if (p < 1)
                    frame.current = requestAnimationFrame(tick);
                else
                    finish();
            };
            frame.current = requestAnimationFrame(tick);
        }
        catch (error) {
            locked.current = false;
            setMessage(error instanceof Error ? error.message : 'That shot is unavailable.');
        }
    }, [reducedMotion, startDronePass]);
    useEffect(() => { cancelLaunch(true); }, [weapon, game?.revision, game?.current, game?.round, game?.phase, help, settings, cancelLaunch]);
    useEffect(() => {
        if ((help || settings) && !animating && empVisualTimer.current !== null) {
            clearTimeout(empVisualTimer.current);
            empVisualTimer.current = null;
            setShot(undefined);
            setProgress(0);
        }
    }, [help, settings, animating]);
    const armHellfire = () => {
        const state = latest.current;
        if (!state || !inputMode.current.active || inputMode.current.weapon !== 'hellfire' || !targetRef.current || dronePass.current || pendingLaunch.current || locked.current || state.phase !== 'aim' || !hasArtilleryWeapon(state, 'hellfire') || state.empWindow && Date.now() >= state.empWindow.deadline) return;

        const pending = { deadline: Date.now() + 3000, revision: state.revision, round: state.round, actor: state.tanks[state.current].id, phase: 'arming' as 'arming' | 'armed' };
        pendingLaunch.current = pending;
        setLaunchCountdown(3);
        launchTimer.current = setInterval(() => {
            if (pendingLaunch.current !== pending) return;
            const currentState = latest.current;
            const now = Date.now();
            if ((pending.phase === 'armed' && (!dronePass.current || droneTime.current >= ARTILLERY_DRONE_PASS_SECONDS)) || !currentState || !inputMode.current.active || inputMode.current.weapon !== 'hellfire' || locked.current || currentState.phase !== 'aim' || currentState.revision !== pending.revision || currentState.round !== pending.round || currentState.tanks[currentState.current].id !== pending.actor || currentState.empWindow && now >= currentState.empWindow.deadline) {
                cancelLaunch(true);
                return;
            }
            const seconds = Math.ceil((pending.deadline - now) / 1000);
            if (seconds > 0) { setLaunchCountdown(seconds); return; }
            if (pending.phase === 'arming') {
                startDronePass();
                pending.phase = 'armed';
                setLaunchCountdown(undefined);
                setHellfireArmed(true);
            }
            // Stay armed until the player taps a target during the flyover.
            if (launchTimer.current !== null) clearInterval(launchTimer.current);
            launchTimer.current = null;
        }, 25);
    };
    const releaseHellfire = () => {
        const state = latest.current, pending = pendingLaunch.current, target = targetRef.current;
        if (!state || !pending || pending.phase !== 'armed' || !target || !inputMode.current.active || inputMode.current.weapon !== 'hellfire' || locked.current || !dronePass.current || droneTime.current < ARTILLERY_DRONE_PASS_SECONDS * .05 || droneTime.current >= ARTILLERY_DRONE_PASS_SECONDS * .96 || state.revision !== pending.revision || state.round !== pending.round || state.tanks[state.current].id !== pending.actor || state.empWindow && Date.now() >= state.empWindow.deadline) return;
        const mark = { ...target }, origin = getArtilleryDronePosition(state, droneTime.current);
        cancelLaunch(true);
        fire({ angle, power, weapon: 'hellfire', target: mark, droneOrigin: origin });
    };
    useEffect(() => {
        if (!game || game.phase !== 'aim' || game.tanks[game.current].human || animating || help || settings || shieldRequest)
            return;
        const revision = game.revision;
        const timer = setTimeout(() => {
            if (latest.current?.revision === revision && !locked.current) {
                let next = game;
                const direction = chooseArtilleryMove(next);
                if (direction !== null) {
                    const moved = moveArtilleryTank(next, direction, 20, next.revision);
                    if (moved !== next) {
                        next = moved;
                        feedbackRef.current.play('move');
                    }
                }
                latest.current = next;
                if (next !== game)
                    setGame(next);
                const bot = next.tanks[next.current];
                if (bot.hp <= ARTILLERY_START_HEALTH * .6 && bot.shieldCharges > 0 && !bot.shield) {
                    next = activateShield(next, next.revision);
                    feedbackRef.current.play('shield');
                    latest.current = next;
                    setGame(next);
                }
                fire(chooseArtilleryShot(next, difficulty));
            }
        }, reducedMotion ? 150 : 700);
        return () => clearTimeout(timer);
    }, [game, animating, help, settings, shieldRequest, difficulty, fire, reducedMotion]);
    useEffect(() => {
        if (!game || game.phase !== 'aim')
            return;
        if (aimRound.current !== game.round) {
            aimCache.current.clear();
            aimRound.current = game.round;
            enteredTank.current = null;
        }
        const tank = game.tanks[game.current];
        if (enteredTank.current === tank.id)
            return;
        enteredTank.current = tank.id;
        const saved = tank.human ? aimCache.current.get(tank.id) : undefined;
        const next = saved ? nudgeTankAim(saved, game.scene.seed + game.round * 31 + tank.id * 101) : initialTankAim(tank.x);
        if (tank.human)
            aimCache.current.set(tank.id, next);
        setAngle(next.angle);
        setPower(next.power);
    }, [game?.round, game?.current, game?.phase]);
    useEffect(() => {
        if (!shieldRequest)
            return;
        if (!game || game.phase !== 'aim' || game.revision !== shieldRequest.revision || game.round !== shieldRequest.round || game.tanks[game.current].id !== shieldRequest.tankId || game.empWindow && Date.now() >= game.empWindow.deadline)
            setShieldRequest(null);
    }, [shieldRequest, game, clockNow]);
    useEffect(() => {
        if (!game?.empWindow)
            return;
        const tick = () => {
            const now = Date.now();
            setClockNow(now);
            const state = latest.current;
            if (!state?.empWindow || locked.current || state.phase !== 'aim' || now < state.empWindow.deadline)
                return;
            cancelLaunch(true);
            const next = expireArtilleryEMPWindow(state, now);
            if (next !== state) {
                latest.current = next;
                setGame(next);
                setWeapon('shell');
                setMessage('EMP window closed. The next tank takes its turn.');
            }
        };
        tick();
        const timer = setInterval(tick, 100);
        return () => clearInterval(timer);
    }, [game?.empWindow?.deadline, cancelLaunch]);
    useEffect(() => {
        if (!game || game.phase !== 'aim') {
            turnClock.current = null;
            setTurnRemaining(0);
            return;
        }
        const key = `${game.round}:${game.current}:${game.turn}`;
        if (turnClock.current?.key !== key)
            turnClock.current = { key, remaining: game.rules.turnSeconds * 1000, last: null };
        const clock = turnClock.current;
        setTurnRemaining(Math.ceil(clock.remaining / 1000));
        if (!game.rules.turnSeconds || help || settings || shieldRequest || animating || launchCountdown !== undefined || game.empWindow)
            return;
        clock.last = Date.now();
        const tick = () => {
            const now = Date.now();
            if (clock.last !== null)
                clock.remaining = Math.max(0, clock.remaining - (now - clock.last));
            clock.last = now;
            setTurnRemaining(Math.ceil(clock.remaining / 1000));
            const state = latest.current;
            if (clock.remaining > 0 || locked.current || pendingLaunch.current?.phase === 'arming' || !state || state.phase !== 'aim' || state.empWindow || `${state.round}:${state.current}:${state.turn}` !== key)
                return;
            const next = skipArtilleryTurn(state, state.revision);
            latest.current = next;
            setGame(next);
            setWeapon('shell');
            setMessage(`${state.tanks[state.current].name} ran out of time. Turn passed.`);
        };
        const timer = setInterval(tick, 100);
        return () => {
            clearInterval(timer);
            if (clock.last !== null) {
                clock.remaining = Math.max(0, clock.remaining - (Date.now() - clock.last));
                clock.last = null;
            }
        };
    }, [!!game, game?.round, game?.current, game?.turn, game?.phase, game?.rules.turnSeconds, help, settings, shieldRequest, animating, launchCountdown !== undefined, !!game?.empWindow]);
    useEffect(() => {
        if (game?.phase === 'aim' && !animating)
            feedbackRef.current.play('turn');
    }, [game?.round, game?.current]);
    useEffect(() => {
        if (game?.phase === 'over')
            feedbackRef.current.play('win');
    }, [game?.phase, game?.round]);
    useEffect(()=>{if(!game?.rules.practice&&game?.phase==='aim'&&game.airstrike.unlocked&&!game.airstrike.used&&airstrikeNoticeRound.current!==game.round){airstrikeNoticeRound.current=game.round;setMessage('Airstrike unlocked — one shared strike this round. First to use it gets three random missiles.');}},[game?.round,game?.phase,game?.airstrike.unlocked,game?.airstrike.used]);
    const teamValid = !teamMode || (teams.slice(0, players).includes(0) && teams.slice(0, players).includes(1));
    const botNames = useMemo(() => generateArtilleryBotNames(botNameSeed, players - humans), [botNameSeed, players, humans]);
    const slotNames = useMemo(() => Array.from({ length: players }, (_, i) => i < humans ? (names[i].trim() || `Player ${i + 1}`) : botNames[i - humans]), [players, humans, names, botNames]);
    const changeTerrain = (key: 'hillHeight' | 'roughness' | 'obstacles' | 'wind', value: number) => setTerrain(old => ({ ...old, [key]: key === 'obstacles' ? Math.max(ARTILLERY_MIN_OBSTACLES, Math.min(ARTILLERY_MAX_OBSTACLES, value)) : value }));
    const randomizeScene = () => {
        const seed = 1 + Math.floor(Math.random() * 999999);
        setTerrain({ seed, hillHeight: 55 + Math.floor(Math.random() * 46), roughness: Math.floor(Math.random() * 101), obstacles: ARTILLERY_MIN_OBSTACLES + Math.floor(Math.random() * (ARTILLERY_MAX_OBSTACLES - ARTILLERY_MIN_OBSTACLES + 1)), wind: Math.floor(Math.random() * 31) });
        if (randomArtwork) {
            const nextStyle = (['cosmic', 'neon', 'retro', 'realistic'] as const)[Math.floor(Math.random() * 4)];
            const eligible = scenesForStyle(nextStyle);
            setScenery(eligible[Math.floor(Math.random() * eligible.length)].id);
            setStyleMode(nextStyle);
        }
    };
    const begin = () => {
        if (!teamValid) {
            setSetupError('Assign at least one tank to each team.');
            return;
        }
        feedbackRef.current.unlock();
        turnClock.current = null;
        cancel();
        const next = createArtilleryGame({ players, humanCount: humans, names: slotNames, teamMode, teams: teams.slice(0, players), scene: { ...terrain, obstacles: Math.max(ARTILLERY_MIN_OBSTACLES, terrain.obstacles), seed: 1 + Math.floor(Math.random() * 999999) }, rules: { bestOf, turnSeconds, practice: practiceMode } });
        latest.current = next;
        setGame(next);
        setWeapon('shell');
        setSettings(false);
        setMessage('Drag on the battlefield to aim, or use the controls.');
    };
    const setup = () => { turnClock.current = null; setBotNameSeed(1 + Math.floor(Math.random() * 999999)); setControlDragging(false); cancel(); latest.current = null; setGame(null); setSettings(false); };
    const requestShield = () => {
        const state = latest.current;
        if (!state || !active || locked.current || pendingLaunch.current)
            return;
        const tank = state.tanks[state.current];
        if (!tank.human || tank.shieldCharges <= 0 || tank.shield > 0)
            return;
        setShieldRequest({ tankId: tank.id, revision: state.revision, round: state.round });
    };
    const confirmShield = () => {
        const request = shieldRequest;
        const state = latest.current;
        setShieldRequest(null);
        if (!request || !state || locked.current || state.phase !== 'aim' || state.revision !== request.revision || state.round !== request.round || state.tanks[state.current].id !== request.tankId || state.empWindow && Date.now() >= state.empWindow.deadline)
            return;
        const tank = state.tanks[state.current];
        if (!tank.human || tank.shieldCharges <= 0 || tank.shield > 0)
            return;
        try {
            feedbackRef.current.unlock();
            const next = activateShield(state, request.revision);
            latest.current = next;
            setGame(next);
            feedbackRef.current.play('shield');
            setMessage(`${tank.name} raised a shield. Aim and fire when ready.`);
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'Shield unavailable.');
        }
    };
    const move = (direction: -1 | 1) => {
        const state = latest.current;
        if (!state || !active || locked.current || pendingLaunch.current)
            return;
        feedbackRef.current.unlock();
        try {
            const next = moveArtilleryTank(state, direction, 20, state.revision);
            if (next === state) {
                setMessage('Movement blocked by cover, a crater, or a steep slope.');
                return;
            }
            const tank = next.tanks[next.current];
            const adjusted = nudgeTankAim(aimCache.current.get(tank.id) ?? initialTankAim(tank.x), next.scene.seed + next.revision * 37 + tank.id * 101);
            aimCache.current.set(tank.id, adjusted);
            setAngle(adjusted.angle);
            setPower(adjusted.power);
            latest.current = next;
            setGame(next);
            feedbackRef.current.play('move');
            setMessage(`${next.tanks[next.current].name} moved ${direction < 0 ? 'left' : 'right'}.`);
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'Movement unavailable.');
        }
    };
    useEffect(() => {
        // Reposition for selection/turn/layout changes, never on ordinary swipes.
        const frame = requestAnimationFrame(() => {
            const bounds = payloadBounds.current[weapon];
            if (!bounds || !payloadMetrics.width)
                return;
            if (bounds.x < payloadOffset.current)
                scrollPayload(bounds.x);
            else if (bounds.x + bounds.width > payloadOffset.current + payloadMetrics.width)
                scrollPayload(bounds.x + bounds.width - payloadMetrics.width);
        });
        return () => cancelAnimationFrame(frame);
    }, [weapon, game?.current, help, settings, phonePortrait, compact, payloadMetrics.width, payloadMetrics.content, scrollPayload]);
    const selectPayload = (next: Aim['weapon']) => {
        if (!active || !game || !hasArtilleryWeapon(game, next)) return;
        cancelLaunch(true);
        setWeapon(next === 'hellfire' && weapon === 'hellfire' ? 'shell' : next);
        setPayloadPickerOpen(false);
    };
    const payloadStrip = <View onLayout={event => setPayloadWidth(event.nativeEvent.layout.width)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 48 }}>
        {compactPayloadPicker ? <Pressable accessibilityRole="button" accessibilityLabel={'Choose payload: ' + payloadLabel(weapon)} accessibilityHint="Opens payload options in a grid" accessibilityState={{ expanded: payloadPickerOpen, disabled: !active }} disabled={!active} onPress={() => setPayloadPickerOpen(true)} style={{ flex: 1, height: 44, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.primary, backgroundColor: theme.colors.surfaceRaised, flexDirection: 'row', alignItems: 'center', gap: 8, opacity: active ? 1 : .5 }}><PayloadIcon weapon={weapon} color={theme.colors.primary}/><Copy numberOfLines={1} style={{ flex: 1, fontSize: 13, fontWeight: '700' }}>{payloadLabel(weapon)}</Copy><Copy accessible={false} style={{ fontSize: 22 }}>▦</Copy></Pressable> : ([-1, 1] as const).map((direction, index) => <React.Fragment key={direction}>{index === 1 ? <ScrollView ref={payloadScroll} horizontal accessibilityLabel="Payload choices" showsHorizontalScrollIndicator scrollEventThrottle={16} onLayout={event => { const width = event.nativeEvent.layout.width; setPayloadMetrics(old => old.width === width ? old : { ...old, width }); }} onContentSizeChange={content => setPayloadMetrics(old => old.content === content ? old : { ...old, content })} onScroll={event => { const x = event.nativeEvent.contentOffset.x; payloadOffset.current = x; setPayloadMetrics(old => Math.abs(old.x - x) < .5 ? old : { ...old, x }); }} style={{ flex: 1, minWidth: 0, height: 48, flexGrow: 1, flexShrink: 1 }} contentContainerStyle={{ gap: 6, alignItems: 'center', paddingBottom: 4 }}>{ARTILLERY_WEAPON_ORDER.map(w => {
                    const selected = weapon === w;
                    const unavailable = !active || !game || !hasArtilleryWeapon(game,w);
                    const color = selected ? theme.colors.onPrimary : theme.colors.text;
                    const label = payloadLabel(w);
                    return <Pressable key={w} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled: unavailable }} {...(Platform.OS === 'web' ? { 'aria-pressed': selected } : {})} disabled={unavailable} onPress={() => selectPayload(w)} onLayout={event => { const { x, width } = event.nativeEvent.layout; payloadBounds.current[w] = { x, width }; }} style={({ pressed }) => ({ width: 156, minHeight: 44, paddingHorizontal: 6, borderWidth: 1, borderRadius: 8, borderColor: selected ? theme.colors.primary : theme.colors.border, backgroundColor: selected ? theme.colors.primary : theme.colors.surfaceRaised, flexDirection: 'row', alignItems: 'center', gap: 5, opacity: unavailable ? .5 : pressed ? .75 : 1 })}><View style={{ transform: [{ scale: .75 }], width: 20, alignItems: 'center' }}><PayloadIcon weapon={w} color={color}/></View><Copy numberOfLines={2} style={{ flexShrink: 1, fontSize: 13, lineHeight: 18, fontWeight: '700', color }}>{label}</Copy></Pressable>;
                })}</ScrollView> : null}<Pressable accessibilityRole="button" accessibilityLabel={direction < 0 ? 'Previous payloads' : 'Next payloads'} accessibilityHint="Scroll the payload choices" disabled={direction < 0 ? payloadMetrics.x <= 1 : payloadMetrics.x + payloadMetrics.width >= payloadMetrics.content - 1} accessibilityState={{ disabled: direction < 0 ? payloadMetrics.x <= 1 : payloadMetrics.x + payloadMetrics.width >= payloadMetrics.content - 1 }} onPress={() => scrollPayload(payloadOffset.current + direction * Math.max(120, payloadMetrics.width * .85))} style={({ pressed }) => ({ width: 44, height: 44, flexShrink: 0, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceRaised, alignItems: 'center', justifyContent: 'center', opacity: (direction < 0 ? payloadMetrics.x <= 1 : payloadMetrics.x + payloadMetrics.width >= payloadMetrics.content - 1) ? .4 : pressed ? .7 : 1 })}><Copy style={{ fontSize: 24, lineHeight: 28 }}>{direction < 0 ? '‹' : '›'}</Copy></Pressable></React.Fragment>)}
    </View>;
    const movementControls = game && game.phase === 'aim' ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        {([-1, 1] as const).map(direction => <Pressable key={direction} accessibilityRole="button" accessibilityLabel={`Move ${direction < 0 ? 'left' : 'right'} 20 units`} disabled={!active || launchPending || !current?.fuel || game.movementUsed >= 40} onPress={() => move(direction)} style={{ width: 44, height: 44, borderWidth: 1, borderRadius: 10, borderColor: theme.colors.border, justifyContent: 'center', alignItems: 'center', opacity: !active || launchPending || !current?.fuel || game.movementUsed >= 40 ? .45 : 1 }}><Copy style={{ fontSize: 24 }}>{direction < 0 ? '←' : '→'}</Copy></Pressable>)}
        <Pressable accessibilityRole="button" accessibilityLabel="Shield" accessibilityHint={current?.shield ? 'Shield active' : `${current?.shieldCharges ?? 0} charges remaining`} accessibilityState={{ disabled: !active || launchPending || !current?.shieldCharges || !!current?.shield }} disabled={!active || launchPending || !current?.shieldCharges || !!current?.shield} onPress={requestShield} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10, borderColor: theme.colors.border, opacity: !active || launchPending || !current?.shieldCharges || !!current?.shield ? .45 : 1 }}><View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 22, height: 26, borderWidth: 3, borderColor: theme.colors.primary, borderTopLeftRadius: 3, borderTopRightRadius: 3, borderBottomLeftRadius: 12, borderBottomRightRadius: 12 }}/></Pressable>
    </View> : null;
    const preferences = <View style={styles.setupGrid}><SetupCell><Copy style={styles.label}>Aim guide</Copy><Pressable accessibilityRole="checkbox" accessibilityLabel="Practice aim guide" accessibilityState={{ checked: practice }} {...(Platform.OS === 'web' ? { 'aria-checked': practice } : {})} onPress={() => setPractice(v => !v)} style={{ minHeight: 44, justifyContent: 'center' }}><Copy>{practice ? '☑' : '☐'} Practice aim guide</Copy></Pressable><Copy>Longer launch guide, without exact impacts. Excludes Hellfire and Airstrike.</Copy></SetupCell><SetupCell><Copy style={styles.label}>Feedback</Copy><View style={styles.wrap}><Choice label={`Sound ${soundEnabled ? 'on' : 'off'}`} selected={soundEnabled} disabled={!feedback.soundAvailable} onPress={() => { feedbackRef.current.unlock(); setSoundEnabled(v => !v); }}/><Choice label={`Haptics ${hapticsEnabled ? 'on' : 'off'}`} selected={hapticsEnabled} disabled={!feedback.hapticsAvailable} onPress={() => { feedbackRef.current.unlock(); setHapticsEnabled(v => !v); }}/></View>{!feedback.soundAvailable ? <Copy>Sound: unavailable on this device.</Copy> : null}{!feedback.hapticsAvailable ? <Copy>Haptics: unavailable on this device.</Copy> : null}{feedback.soundAvailable ? <><Copy style={styles.label}>Sound volume</Copy><View style={styles.wrap}>{([{ label: 'Low', value: .25 }, { label: 'Medium', value: .5 }, { label: 'High', value: .8 }] as const).map(option => <Choice key={option.label} label={option.label} selected={volume === option.value} onPress={() => { feedbackRef.current.unlock(); setVolume(option.value); }}/>)}</View></> : null}</SetupCell></View>;
    const matchRules = <View style={styles.setupGrid}><SetupCell><Pressable accessibilityRole="checkbox" accessibilityLabel="Practice mode (unlimited payloads)" accessibilityState={{ checked: practiceMode }} {...(Platform.OS === 'web' ? { 'aria-checked': practiceMode } : {})} onPress={() => setPracticeMode(value => !value)} style={{ minHeight: 44, justifyContent: 'center' }}><Copy>{practiceMode ? '☑' : '☐'} Practice mode (unlimited payloads)</Copy></Pressable><Copy>Unlimited payloads, including Airstrike. Health and turns still apply.</Copy></SetupCell><SetupCell><Copy style={styles.label}>Match length · best of</Copy><View style={styles.wrap}>{([0, 3, 5, 7] as const).map(n => <Choice key={n} label={n === 0 ? 'Unlimited rounds' : `Best of ${n}`} selected={bestOf === n} onPress={() => setBestOf(n)}/>)}</View><Copy>{bestOf ? `First to ${Math.floor(bestOf / 2) + 1} round wins takes the match. Draws do not count.` : 'Keep playing rounds for as long as you like.'}</Copy></SetupCell><SetupCell><Copy style={styles.label}>Turn timer</Copy><View style={styles.wrap}>{([0, 15, 30, 60] as const).map(n => <Choice key={n} label={n === 0 ? 'Off' : `${n} seconds`} selected={turnSeconds === n} onPress={() => setTurnSeconds(n)}/>)}</View><Copy>Pauses in menus, while arming Hellfire, and during flight.</Copy></SetupCell></View>;
    const matchWinnerName = game?.matchWinner == null ? 'Draw' : game.teamMode ? TEAM_NAMES[game.matchWinner] : game.tanks.find(t => t.id === game.matchWinner)?.name ?? 'Winner';
    const finalScore = game ? (game.teamMode ? TEAM_NAMES.map((name, team) => `${name} ${Math.max(0, ...game.tanks.filter(t => t.team === team).map(t => t.wins))}`).join(' · ') : game.tanks.map(t => `${t.name} ${t.wins}`).join(' · ')) : '';
    const selectStyle = (next: typeof styleMode) => { setStyleMode(next); if (!scenesForStyle(next).some(scene => scene.id === scenery))
        setScenery('aurora'); };
    const availableScenes = scenesForStyle(styleMode);
    const scene = availableScenes.find(s => s.id === scenery) ?? availableScenes[0];
    const appearance = <View style={{ gap: 12 }}>
    <Copy style={styles.label}>Flight deck style</Copy>
    <View style={styles.wrap}>
    <Choice label="Cosmic playground" selected={styleMode === 'cosmic'} onPress={() => selectStyle('cosmic')}/>
    <Choice label="Arcade" selected={styleMode === 'neon'} onPress={() => selectStyle('neon')}/><Choice label="Retro" selected={styleMode === 'retro'} onPress={() => selectStyle('retro')}/><Choice label="Realistic" selected={styleMode === 'realistic'} onPress={() => selectStyle('realistic')}/>
    </View>
    <Copy>{styleMode === 'cosmic' ? 'Cosmic playground: playful sci-fi worlds, lunar frontiers, and volcanic planets.' : styleMode === 'neon' ? 'Arcade: bold illustrated landscapes, chunky outlines, and bright colors.' : styleMode === 'retro' ? 'Retro: chunky shapes, earthy colors, and a classic artillery look.' : 'Realistic: natural landscapes and cinematic planet vistas.'}</Copy>
    <Copy style={styles.label}>Choose your world</Copy>
    <ScrollView key={styleMode} horizontal accessibilityLabel="World carousel" showsHorizontalScrollIndicator directionalLockEnabled nestedScrollEnabled decelerationRate="fast" snapToInterval={worldCardWidth + 12} snapToAlignment="start" contentOffset={{ x: Math.max(0, availableScenes.findIndex(s => s.id === scenery)) * (worldCardWidth + 12), y: 0 }} style={{ flexGrow: 0, width: '100%' }} contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>{availableScenes.map(s => <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={s.name} accessibilityState={{ selected: scenery === s.id }} {...(Platform.OS === 'web' ? { 'aria-pressed': scenery === s.id } : {})} onPress={() => setScenery(s.id)} style={{ width: worldCardWidth, flexShrink: 0, borderWidth: 2, borderColor: scenery === s.id ? theme.colors.primary : theme.colors.border, borderRadius: 12, overflow: 'hidden', backgroundColor: theme.colors.surfaceRaised }}>
        <Image source={{ uri: sceneryUrl(s.id, styleMode) }} accessible={false} style={{ width: '100%', aspectRatio: 16 / 9 }} resizeMode="cover"/>
        <Copy style={{ fontWeight: '700', padding: 10 }}>{s.name}</Copy>
        </Pressable>)}</ScrollView>
    <Copy>{scene.description}. Choose from {availableScenes.length} landscapes for this style.</Copy>
    </View>;
    const battleActions = game && !help && !settings ? <View style={styles.row}>{game.phase === 'over' ? <>
            {!game.matchOver ? <View style={{ flex: 1 }}>
            <Button title="Next round" onPress={() => { cancel(); const next = nextArtilleryRound(game); latest.current = next; setGame(next); setMessage('A fresh landscape. A new chance.'); }}/>
            </View> : null}
            <Button title="New match" onPress={setup} variant="secondary"/>
            </> : <>
            <View style={{ flex: 1 }}>
            <FireButton onPress={() => { feedbackRef.current.unlock(); if (weapon === 'hellfire') armHellfire(); else fire({ angle, power, weapon }); }} disabled={!canFire} reducedMotion={reducedMotion}/>
            </View>

            </>}</View> : undefined;
    const battleHud = game ? <View style={{ flexShrink: 0 }}><View style={{ flexDirection: 'row', alignItems: 'center', height: 28, gap: 6 }}>
        <Copy numberOfLines={1} accessibilityLiveRegion="polite" style={{ flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '700' }}>{game.phase === 'over' ? (game.matchOver ? `${matchWinnerName} wins` : 'Round complete') : `${current?.name} · ${animating ? 'in flight' : game.empWindow ? 'extra shot' : game.rules.turnSeconds ? `${turnRemaining}s` : `HP ${current?.hp}`}`}</Copy>
        <Copy style={{ fontSize: 12, lineHeight: 18 }}>{game.rules.practice ? 'Practice · ' : ''}R{game.round} · {game.wind < 0 ? '←' : '→'} {Math.abs(game.wind).toFixed(0)}</Copy>
    </View><Copy numberOfLines={1} accessibilityLiveRegion="polite" style={{ height: 18, fontSize: 12, lineHeight: 18, fontWeight: '700', color: theme.colors.primary }}>{game.empWindow && !animating ? `EMP ${empRemaining.toFixed(1)}s${launchCountdown !== undefined ? ` · Hellfire in ${launchCountdown}` : hellfireArmed ? ' · Drone armed' : ''}` : weapon === 'hellfire' ? launchCountdown !== undefined ? `Hellfire in ${launchCountdown}` : hellfireArmed ? 'Tap target to release missile' : flyoverEnded ? 'Flyover ended · FIRE for another pass' : hellfireTarget ? 'Target marked · press FIRE' : 'Mark a target · FIRE starts flyover' : game.airstrike.unlocked && !game.airstrike.used ? 'Airstrike ready' : ' '}</Copy></View> : null;
    const targetRevision = game?.revision;
    const markHellfire = (target: { x: number; y: number }) => {
        const state = latest.current;
        if (!state || !active || !inputMode.current.active || inputMode.current.weapon !== 'hellfire' || weapon !== 'hellfire' || locked.current || state.revision !== targetRevision || state.phase !== 'aim' || !state.tanks[state.current].human || state.empWindow && Date.now() >= state.empWindow.deadline || !hasArtilleryWeapon(state, 'hellfire')) return;
        targetRef.current = { ...target };
        setHellfireTarget({ ...target });
        if (pendingLaunch.current?.phase === 'armed') releaseHellfire();
    };
    const battlefield = game ? <View style={{ width: landscapeBoardWidth, height: landscapeBoardWidth * 560 / 1000, alignSelf: 'center' }}>
        <ArtilleryBoard state={game} empStatus={game.empWindow && empRemaining > 0 ? { disabledIds: game.empWindow.disabledIds, remainingSeconds: empRemaining } : undefined} onTankDoubleTap={requestShield} selectedWeapon={weapon} extendedGuide={practice} drone={drone} target={hellfireTarget} countdown={launchCountdown} onTarget={markHellfire} angle={angle} power={power} shot={shot} progress={progress} styleMode={styleMode} scenery={scenery} onAim={(a, p) => {
            if (aimEnabled) {
                rememberAim({ angle: Math.round(a), power: Math.round(p) });
            }
        }} disabled={!active} reducedMotion={reducedMotion} backdropUrl={sceneryUrl(scenery, styleMode)}/><View pointerEvents="none" style={{ position: 'absolute', right: 0, top: 0 }}><Windsock wind={game.wind} maxWind={game.scene.wind} reducedMotion={reducedMotion} compact={compact}/></View>{game.phase === 'over' ? <View style={styles.result}>
            <Copy style={{ color: '#FFFFFF', fontSize: 16, lineHeight: 21, fontWeight: '800' }}>{game.matchOver ? `${matchWinnerName} wins the match!` : game.teamMode ? (game.winningTeam === null ? 'A cosmic draw!' : `${TEAM_NAMES[game.winningTeam]} wins!`) : (game.winner === null ? 'A cosmic draw!' : `${game.tanks[game.winner]?.name ?? 'Tank'} wins!`)}</Copy>
            <Copy style={{ color: '#D8E6F0' }}>{game.matchOver ? `Final score · ${finalScore}` : 'Another landscape awaits.'}</Copy>
            </View> : null}</View> : null;
    const tankStatus = game ? <View style={styles.wrap}>{game.tanks.map((tank, i) => <View key={tank.id} style={[styles.tankCard, { flex: 1, minWidth: compact ? 105 : width < 450 ? 135 : 150, borderColor: game.current === i ? (game.teamMode ? TEAM_COLORS[tank.team] : COLORS[i]) : theme.colors.border, backgroundColor: theme.colors.surfaceRaised, opacity: tank.hp <= 0 ? .55 : 1 }]}>
            <Copy numberOfLines={1} style={{ fontWeight: '700' }}>{tank.name} {tank.hp <= 0 ? '· out' : ''}</Copy>{game.teamMode ? <Copy style={{ fontSize: 14, fontWeight: '700' }}>{TEAM_NAMES[tank.team]}</Copy> : null}<View accessibilityLabel={`${tank.name}: ${tank.hp} health`} style={{ height: 5, backgroundColor: theme.colors.border, borderRadius: 3, overflow: 'hidden' }}>
            <View style={{ height: 5, width: `${Math.max(0, Math.min(100, tank.hp / ARTILLERY_START_HEALTH * 100))}%`, backgroundColor: game.teamMode ? TEAM_COLORS[tank.team] : COLORS[i] }}/>
            </View>
            {game.empWindow?.disabledIds.includes(tank.id) ? <Copy style={{ fontSize: 14, fontWeight: '800', color: theme.colors.error }}>Disabled {empRemaining.toFixed(1)}s</Copy> : null}<Copy style={{ fontSize: 14 }}>{tank.hp}/{ARTILLERY_START_HEALTH} HP · {Math.round(tank.fuel)} fuel{tank.shield ? ' · shield' : ''} · {tank.wins} wins</Copy>
            </View>)}</View> : null;
    const shotMessage = game ? <Copy accessibilityLiveRegion="polite" style={{ fontSize: 14 }}>{animating ? 'Shot in flight…' : !current?.human && game.phase === 'aim' ? `${current?.name} is aiming…` : message}</Copy> : null;
    const battleControls = game && game.phase !== 'over' ? <View style={{ gap: 4, flexShrink: 0 }}>
        {aimExpanded ? compact ? <View style={{ position: 'absolute', right: railWidth + 8, bottom: 0, width: 208, padding: 6, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceRaised, zIndex: 10, flexDirection: 'row', gap: 8 }}><VerticalRange trackHeight={height < 400 ? 88 : 112} label="Angle" value={angle} min={5} max={175} unit="°" onChange={setHumanAngle} disabled={!aimEnabled} onInteractionChange={setControlDragging}/><VerticalRange trackHeight={height < 400 ? 88 : 112} label="Power" value={power} min={10} max={100} unit="%" onChange={setHumanPower} disabled={!aimEnabled} onInteractionChange={setControlDragging}/></View> : <View>
        <Dial dense onInteractionChange={setControlDragging} label="Angle" value={angle} min={5} max={175} onChange={setHumanAngle} disabled={!aimEnabled}/>
        <Dial dense onInteractionChange={setControlDragging} label="Power" value={power} min={10} max={100} onChange={setHumanPower} disabled={!aimEnabled}/>
        </View> : null}
        {payloadStrip}
        <View><Copy numberOfLines={1} style={{ height: 18, fontSize: 12, lineHeight: 18 }}>{weapon !== 'hellfire' && weapon !== 'airstrike' ? `${Math.round(angle)}° · ${Math.round(power)}% · ` : ''}Fuel {Math.round(current?.fuel ?? 0)} · Move {Math.max(0, 40 - game.movementUsed)} left</Copy><View style={{ flexDirection: 'row', flexWrap: compact ? 'wrap' : 'nowrap', gap: 4, alignItems: 'center' }}><Pressable accessibilityRole="button" accessibilityLabel={aimExpanded ? 'Hide aim controls' : 'Show aim controls'} accessibilityState={{ expanded: aimExpanded, disabled: weapon === 'hellfire' || weapon === 'airstrike' }} disabled={weapon === 'hellfire' || weapon === 'airstrike'} onPress={() => setAimExpanded(value => !value)} style={{ width: 44, height: 44, borderRadius: 8, borderWidth: 1, borderColor: aimExpanded ? theme.colors.primary : theme.colors.border, alignItems: 'center', justifyContent: 'center', opacity: 1 }}><Copy style={{ fontSize: 13, fontWeight: '700' }}>Aim</Copy></Pressable>{movementControls}<View style={{ flex: compact ? undefined : 1, width: compact ? '100%' : undefined, maxWidth: compact ? undefined : 80 }}>{battleActions}</View></View></View>
    </View> : <View style={{ flexShrink: 0 }}>{battleActions}</View>;
    const payloadDialog = <Modal visible={payloadPickerOpen && !!game && !help && !settings} transparent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={() => setPayloadPickerOpen(false)}><View style={{ flex: 1, padding: 16, backgroundColor: '#081222BB', alignItems: 'center', justifyContent: 'center' }}><View accessibilityViewIsModal {...(Platform.OS === 'web' ? { role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'payload-picker-title' } : {})} style={{ width: '100%', maxWidth: 560, maxHeight: Math.max(180, height - 32), padding: 12, gap: 10, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceRaised }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Copy nativeID="payload-picker-title" accessibilityRole="header" style={{ flex: 1, fontSize: 20, fontWeight: '800' }}>Choose payload</Copy><Button title="Close" onPress={() => setPayloadPickerOpen(false)} variant="ghost" size="sm"/></View><ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 4 }}>{ARTILLERY_WEAPON_ORDER.map(w => {
        const selected = weapon === w, unavailable = !active || !game || !hasArtilleryWeapon(game, w), color = selected ? theme.colors.onPrimary : theme.colors.text;
        return <Pressable key={w} accessibilityRole="button" accessibilityLabel={payloadLabel(w)} accessibilityState={{ selected, disabled: unavailable }} {...(Platform.OS === 'web' ? { 'aria-pressed': selected } : {})} disabled={unavailable} onPress={() => selectPayload(w)} style={{ flexBasis: width >= 600 ? '30%' : '46%', flexGrow: 1, minHeight: 84, padding: 8, borderRadius: 10, borderWidth: 1, borderColor: selected ? theme.colors.primary : theme.colors.border, backgroundColor: selected ? theme.colors.primary : theme.colors.surface, alignItems: 'center', justifyContent: 'center', gap: 6, opacity: unavailable ? .45 : 1 }}><PayloadIcon weapon={w} color={color}/><Copy style={{ color, fontSize: 13, lineHeight: 18, fontWeight: '700', textAlign: 'center' }}>{payloadLabel(w)}</Copy></Pressable>;
    })}</ScrollView></View></View></Modal>;
    const shieldDialog = <Modal visible={!!shieldRequest} transparent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={() => setShieldRequest(null)}><View style={{ flex: 1, backgroundColor: '#081222BB', padding: 20, alignItems: 'center', justifyContent: 'center' }}><View accessibilityViewIsModal {...(Platform.OS === 'web' ? { role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'shield-confirm-title' } : {})} style={{ width: '100%', maxWidth: 380, padding: 20, gap: 16, borderRadius: 18, borderWidth: 2, borderColor: theme.colors.primary, backgroundColor: theme.colors.surfaceRaised }}><Copy nativeID="shield-confirm-title" accessibilityRole="header" style={{ fontSize: 24, lineHeight: 30, fontWeight: '800' }}>SHIELDS UP??</Copy><Copy>Raise this tank's one-use shield? It absorbs ordinary damage and blocks EMP. Your aim stays unchanged.</Copy>{game?.empWindow ? <Copy>The EMP extra-shot countdown keeps running.</Copy> : null}<Button title="Raise shields" onPress={confirmShield}/><Button title="Cancel" onPress={() => setShieldRequest(null)} variant="secondary"/></View></View></Modal>;
    return <GameShell title="Scorch" contentMaxWidth={2560} backgroundImageOpacity={.03} onBack={() => {
            cancelLaunch(true);
            if (help)
                setHelp(false);
            else if (settings)
                setSettings(false);
            else if (router.canGoBack())
                router.back();
            else
                router.replace('/');
        }} trailingAction={<Button title={help ? 'Close' : game ? (settings ? 'Resume' : 'Menu') : 'Help'} onPress={() => {
                cancelLaunch(true);
                if (help)
                    setHelp(false);
                else if (game)
                    setSettings(v => !v);
                else
                    setHelp(true);
            }} variant="ghost" size="sm"/>} >{shieldDialog}{payloadDialog}<Modal visible={launchCountdown !== undefined} transparent animationType="none" statusBarTranslucent onRequestClose={() => cancelLaunch()}><View accessibilityViewIsModal style={{ flex: 1, backgroundColor: '#07121DE8', alignItems: 'center', justifyContent: 'center' }}><Copy style={{ color: '#A9EDE4', fontSize: 18, fontWeight: '800', letterSpacing: 4 }}>HELLFIRE</Copy><Copy accessibilityLiveRegion="assertive" accessibilityLabel={`Hellfire launch in ${launchCountdown ?? 0}`} style={{ color: '#FFFFFF', fontSize: Math.min(width, height) * .34, lineHeight: Math.min(width, height) * .4, fontWeight: '900' }}>{launchCountdown}</Copy><Copy style={{ color: '#FFFFFF', fontSize: 17, lineHeight: 23, fontWeight: '700', textAlign: 'center', maxWidth: 440, paddingHorizontal: 20 }}>Wait until the drone clears cover, then tap your target again to release.</Copy><Copy style={{ color: '#A9EDE4', fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 6 }}>One fast flyover · time your tap</Copy></View></Modal>
 {help ? <ScrollView key="help" scrollEnabled={!controlDragging} contentContainerStyle={styles.page}>
        <Copy style={styles.heading}>Make a little impact.</Copy>
        <Copy>Last team standing wins in Teams; last tank standing wins in Free-for-all. Take turns, carve craters, and use the landscape to your advantage.</Copy>{[
                ['1 · Aim your arc', 'Drag anywhere on the battlefield, or adjust Angle and Power. 0° points right, 90° points straight up, and 180° points left. Controls allow 5–175°. More power sends your shot farther. Each tank remembers its angle and power. Returning turns and successful movement make small settling adjustments; blocked moves, shields, and menus leave your aim unchanged.'],
                ['2 · Read the wind', 'The windsock shows the direction and strength of the breeze. Wind holds steady for two to four completed turns before changing, and stays fixed while you aim or fire. Your aim guide is a starting direction, so watch each shot and adjust.'],
                ['3 · Choose your impact', 'Standard shells are unlimited. Burst spreads three shots; Ricochet can bounce once or twice off terrain, but direct hits on tanks or cover detonate immediately; Quake sends a ground shock through tanks and cover within 150 units while leaving a smaller 45-unit crater at impact; Heavy hits harder; Drill penetrates into soil before exploding; EMP damages and disables unshielded tanks without digging terrain or breaking cover. Active shields block EMP damage and disable effects entirely. If EMP disables a surviving enemy, you get 25 seconds after impact for one extra shot. Use any payload except EMP; the turn passes automatically if the timer expires, even in the menu. One airstrike is shared by all tanks each round. It unlocks late, drops three modest missiles at random positions, and does not use angle or power. Once anyone uses it, it is gone for everyone until the next round. Bunker Buster drills deep at a slight angle through cover and soil before a visible underground blast; Drill tunnels straight down a shorter distance. Shell Shock splits overhead into five falling bomblets. Hellfire uses timed release: mark an area, then press FIRE for the full-screen 3–2–1 countdown. The drone then crosses left to right. When the drone has cleared cover, tap the target again to release. Before the countdown, tapping only marks the target; during the flyover, a tap chooses the final target and fires. It dives toward the last mark with limited steering, then commits to its path: early releases can hit cover and late releases can miss. Ammo is spent only on release. The drone continues until it exits. Toggle Hellfire off or change payload to disarm. If the pass ends unused, mark again and press FIRE for another countdown. The ordinary turn timer pauses during the countdown but resumes during the flyover; EMP time keeps running. In Practice mode every payload is unlimited and Airstrike is available from the start. Normal special ammo refills each round. Check the counts beside each weapon.'],
                ['4 · Protect your crew', 'Tanks start each round with 150 HP. Use the Shield button by movement, or double-tap your active tank, then confirm SHIELDS UP?? before firing. It absorbs ordinary damage and completely blocks EMP, but terrain can still collapse beneath you. Falling into a crater can hurt.'],
                ['5 · Keep the match moving', 'After turn 40, an orbital storm damages tanks every turn. At turn 80, the team with the most total health wins (or the healthiest tank in Free-for-all). A tie is a draw. Next round creates fresh terrain and keeps your win totals.'],
                ['Build your battlefield', 'Scene generator controls hills, roughness, and maximum wind. Trees, mountain outcrops, buildings, boulders, and rocks provide destructible cover matched to your world. The exact terrain and cover placement are a surprise, revealed when the match launches. Each launch and next round makes fresh terrain with your chosen settings.'],
                ['Team up', 'Choose Teal or Orange for every tank, including bots. Allies can cooperate against another team. Three tanks make a 2-versus-1 match. Shots do not damage teammates, but you can still hurt yourself; falls and the orbital storm remain dangerous.'],
                ['Move with care', 'Move up to 40 units per turn in 20-unit steps, using fuel. Every tank gets 100 fuel per round. Craters, cover, and steep slopes can block a move. Movement does not reset the turn timer.'],
                ['Set the pace', 'Choose unlimited rounds or best of 3, 5, or 7. Timed turns pass automatically when time runs out, without consuming ammo. The practice aim guide extends the approximate opening arc without revealing an exact trajectory or impact; sound and haptics are separate optional settings.'],
                ['Bring the whole couch', 'Choose 2–4 tanks and up to four humans. Pass the device when the active name changes. Bots take their own turns. Settings and this guide pause bot decisions.'],
            ].map(([title, body]) => <View key={title} style={{ gap: 6 }}>
            <Copy style={styles.label}>{title}</Copy>
            <Copy>{body}</Copy>
            </View>)}<Button title="Ready to roll" onPress={() => setHelp(false)}/>
        </ScrollView> : settings ? <ScrollView key="settings" scrollEnabled={!controlDragging} contentContainerStyle={styles.page}>
        <Copy style={styles.heading}>Your corner of the cosmos</Copy>{shotMessage}{tankStatus}<Copy style={styles.label}>{ARTILLERY_WEAPONS[weapon].name}</Copy><Copy>{ARTILLERY_WEAPONS[weapon].description}</Copy>
        <Copy>Artwork and style change the view only. Your terrain stays in place. Choose new setup to change match rules or use the scene generator again.</Copy>{preferences}{appearance}<Copy style={styles.label}>Bot difficulty</Copy>
        <View style={styles.wrap}>{(['easy', 'normal', 'hard'] as const).map(d => <Choice key={d} label={d[0].toUpperCase() + d.slice(1)} selected={difficulty === d} onPress={() => setDifficulty(d)}/>)}</View>
        <Button title="How to play" onPress={() => { setSettings(false); setHelp(true); }} variant="secondary"/>
        <Button title="Resume battle" onPress={() => setSettings(false)}/>
        <Button title="End match · new setup" onPress={setup} variant="secondary"/>
        </ScrollView> : !game ? <ScrollView key="setup" scrollEnabled={!controlDragging} contentContainerStyle={[styles.page, { gap: 10, paddingVertical: 10 }]} keyboardShouldPersistTaps="handled">
        <View style={[styles.hero, { padding: 0, minHeight: isLandscape ? 96 : 112, gap: 0, overflow: 'hidden', justifyContent: 'center' }]}>
        <Image source={require('../../assets/games/crater-clash.webp')} accessible={false} resizeMode="cover" style={[StyleSheet.absoluteFillObject, { width: '100%', height: '100%' }]}/>
        <View style={{ flexGrow: 1, justifyContent: 'center', padding: width < 600 ? 14 : 18, backgroundColor: '#071A2DCC' }}>
        <Copy style={{ color: '#FFFFFF', fontSize: width < 600 ? 22 : 25, lineHeight: width < 600 ? 28 : 31, fontWeight: '800' }}>Small tanks. Big impact.</Copy>
        <Copy style={{ color: '#E3F5F4' }}>Pick your crew, your style, and your world.</Copy>
        </View>
        </View>
        <View style={styles.setupGrid}><SetupCell>
        <Copy style={styles.label}>Who's playing?</Copy>
        <View style={styles.wrap}>{[1, 2, 3, 4].map(n => <Choice key={n} label={n === 1 ? '1 player vs AI' : `${n} players`} selected={humans === n} onPress={() => {
                    setHumans(n);
                    if (n > players) {
                        setPlayers(n);
                        setTeamMode(n > 2);
                    }
                }}/>)}</View>
        <Copy>AI fills empty seats. Pass the device for multiplayer.</Copy>
        </SetupCell><SetupCell>
        <Copy style={styles.label}>Total tanks in the arena</Copy>
        <View style={styles.wrap}>{[2, 3, 4].map(n => <Choice key={n} label={`${n} tanks`} selected={players === n} onPress={() => { setPlayers(n); setHumans(h => Math.min(h, n)); setTeamMode(n > 2); setSetupError(''); }}/>)}</View>
        <Copy>{humans} human{humans === 1 ? '' : 's'} + {players - humans} bot{players - humans === 1 ? '' : 's'} · {humans > 1 ? 'Pass and play on one device' : 'Your next rival is ready'}</Copy>
        </SetupCell><SetupCell><Copy style={styles.label}>Match mode</Copy>
        <View style={styles.wrap}>
        <Choice label="Teams" selected={teamMode} onPress={() => setTeamMode(true)}/>
        <Choice label="Free-for-all" selected={!teamMode} onPress={() => setTeamMode(false)}/>
        </View>
        <Copy>{teamMode ? (players === 3 ? 'Three tanks: 2 versus 1. Mix humans and bots on either team.' : 'Build your alliance. Humans and bots can share a team.') : 'Every tank for itself.'}</Copy>
</SetupCell></View>
 <View style={styles.wrap}>{slotNames.map((name, i) => <View key={i} style={{ flex: 1, minWidth: width < 360 ? 130 : 155, flexBasis: width < 360 ? 130 : 155, gap: 6, padding: 8, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border }}>
            <Copy style={styles.label}>Tank {i + 1} · {i < humans ? 'Human' : 'Bot'}</Copy>{i < humans ? <TextInput accessibilityLabel={`Player ${i + 1} name`} value={names[i]} onChangeText={text => setNames(old => old.map((n, j) => j === i ? text : n))} maxLength={20} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceRaised }]}/> : <Copy>{name}</Copy>}{teamMode ? <View style={styles.wrap}>{TEAM_NAMES.map((label, team) => <Choice key={label} label={label} selected={teams[i] === team} onPress={() => setTeams(old => old.map((t, j) => j === i ? team : t))}/>)}</View> : null}</View>)}</View>{!teamValid ? <Copy accessibilityLiveRegion="polite" style={{ color: theme.colors.error }}>Each team needs at least one tank.</Copy> : null}{humans < players ? <View style={styles.setupGrid}><SetupCell>
            <Copy style={styles.label}>Bot difficulty</Copy>
            <View style={styles.wrap}>{(['easy', 'normal', 'hard'] as const).map(d => <Choice key={d} label={d[0].toUpperCase() + d.slice(1)} selected={difficulty === d} onPress={() => setDifficulty(d)}/>)}</View>
            </SetupCell></View> : null}{matchRules}{preferences}{appearance}<View style={{ gap: 8, paddingTop: 4 }}>
        <Copy style={styles.heading}>Scene generator</Copy>
        <Copy>Choose the character of your battlefield. Its exact layout stays hidden until launch. Include {ARTILLERY_MIN_OBSTACLES}–{ARTILLERY_MAX_OBSTACLES} trees, outcrops, buildings, boulders, and rocks for destructible cover.</Copy>
        <View style={[styles.wrap, { gap: 16 }]}>
        <SceneDial onInteractionChange={setControlDragging} label="Hill height" value={terrain.hillHeight} min={0} max={100} onChange={v => changeTerrain('hillHeight', v)}/>
        <SceneDial onInteractionChange={setControlDragging} label="Roughness" value={terrain.roughness} min={0} max={100} onChange={v => changeTerrain('roughness', v)}/>
        <SceneDial onInteractionChange={setControlDragging} label="Obstacles" value={terrain.obstacles} min={ARTILLERY_MIN_OBSTACLES} max={ARTILLERY_MAX_OBSTACLES} unit="" onChange={v => changeTerrain('obstacles', v)}/>
        <SceneDial onInteractionChange={setControlDragging} label="Wind strength" value={terrain.wind} min={0} max={30} unit="" onChange={v => changeTerrain('wind', v)}/>
        </View>
        <View style={styles.wrap}>
        <Button title="Randomize scene" onPress={randomizeScene} variant="secondary"/>
        </View>
        <Pressable accessibilityRole="checkbox" accessibilityLabel="Also randomize world artwork and style" accessibilityState={{ checked: randomArtwork }} onPress={() => setRandomArtwork(v => !v)} style={{ minHeight: 44, justifyContent: 'center' }}>
        <Copy>{randomArtwork ? '☑' : '☐'} Also randomize world artwork and style</Copy>
        </Pressable>
        </View>{setupError ? <Copy accessibilityLiveRegion="polite" style={{ color: theme.colors.error }}>{setupError}</Copy> : null}<Button title="Launch a match" onPress={begin} disabled={!teamValid} size="lg"/>
        </ScrollView> : <View style={{ flex: 1, minHeight: 0, overflow: 'hidden', flexDirection: compact ? 'row' : 'column', gap: compact ? 8 : 4 }}>
        <View style={{ flex: 1, minHeight: 0, minWidth: 0 }}>{compact ? null : battleHud}<View onLayout={event => { const { width: nextWidth, height: nextHeight } = event.nativeEvent.layout; setArenaSize(old => old.width === nextWidth && old.height === nextHeight ? old : { width: nextWidth, height: nextHeight }); }} style={{ flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#101A27', borderRadius: 12, overflow: 'hidden' }}>{battlefield}</View></View>
        <View style={{ width: compact ? railWidth : '100%', justifyContent: 'center', flexShrink: 0, zIndex: 2 }}>{compact ? battleHud : null}{battleControls}</View>
        </View>}
 </GameShell>;
}
const styles = StyleSheet.create({ setupGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'stretch' }, page: { paddingVertical: 16, gap: 18, paddingBottom: 24 }, row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, label: { fontSize: 16, fontWeight: '700' }, heading: { fontSize: 28, lineHeight: 35, fontWeight: '800' }, hero: { padding: 24, borderRadius: 22, gap: 16 }, choice: { minHeight: 44, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 2, borderRadius: 12, justifyContent: 'center', alignItems: 'center' }, input: { fontFamily: 'Inter', fontSize: 16, minHeight: 48, padding: 12, borderWidth: 1, borderRadius: 10 }, tankCard: { padding: 9, borderWidth: 2, borderRadius: 12, gap: 5 }, result: { position: 'absolute', left: 8, right: 8, top: '15%', padding: 8, backgroundColor: '#101D35F2', borderColor: '#73E8D0', borderWidth: 2, borderRadius: 18, alignItems: 'center', gap: 8 } });
