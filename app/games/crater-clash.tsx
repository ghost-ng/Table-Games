import {artilleryAudioCues} from '../../src/utils/artillery-audio-cues';
import {BattleScoreboard} from '../../src/components/games/artillery/BattleScoreboard';
import {TankAppearancePicker} from '../../src/components/games/artillery/TankAppearancePicker';
import type {TankAppearanceId} from '../../src/utils/artillery-tank-appearance';
import {DraggableAimPanel} from '../../src/components/games/artillery/DraggableAimPanel';
import {createPausableClock} from '../../src/utils/pausable-clock';
import {useGuidedMissile} from '../../src/components/games/artillery/useGuidedMissile';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextProps } from 'react-native';
import { useRouter } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { GameShell } from '../../src/components/ui/GameShell';
import { Button } from '../../src/components/ui/Button';
import { useTheme } from '../../src/theme/ThemeProvider';
import { useResponsive } from '../../src/utils/layout';
import { createShotPlayback, shotDisplayFrame } from '../../src/utils/artillery-animation';
import { sceneryUrl, type ArtilleryStyle } from '../../src/components/games/artillery/scenery';
import PayloadIcon from '../../src/components/games/artillery/PayloadIcon';
import RepeatButton from '../../src/components/games/artillery/RepeatButton';
import VerticalRange from '../../src/components/games/artillery/VerticalRange';
import SceneDial from '../../src/components/games/artillery/SceneDial';
import Windsock from '../../src/components/games/artillery/Windsock';
import { useArtilleryFeedback } from '../../src/components/games/artillery/useArtilleryFeedback';
import { initialTankAim, setTankAim, nudgeTankAim, type TankAimMemory } from '../../src/components/games/artillery/aimMemory';
import ArtilleryBoard from '../../src/components/games/artillery/ArtilleryBoard';
import { SHIELD_POWER_OFF_MS } from '../../src/components/games/artillery/ArtilleryBoard.types';
import { ARTILLERY_DRONE_PASS_SECONDS, ARTILLERY_AIR_DEFENSE_INTERCEPT_MS, adaptArtilleryWorld, activateArtilleryAirDefense, consumeArtilleryAirDefenseShot, activateArtilleryCrabWalk, getArtilleryAirDefense, resolveArtilleryDroneInterception, terrainHeight, createArtilleryGame, getArtilleryDronePosition, hasArtilleryWeapon, moveArtilleryTank, skipArtilleryTurn, generateArtilleryBotNames, fireArtilleryShot, activateShield, nextArtilleryRound, DEFAULT_ARTILLERY_SCENE, ARTILLERY_MIN_OBSTACLES, ARTILLERY_MAX_OBSTACLES, expireArtilleryEMPWindow, ARTILLERY_EMP_WINDOW_MS, ARTILLERY_START_HEALTH, ARTILLERY_WEAPON_ORDER, ARTILLERY_WEAPONS } from '../../src/engines/artillery';
import { chooseArtilleryShot, chooseArtilleryMove, chooseArtilleryDefenses, artilleryDroneReleaseTime } from '../../src/ai/artillery-ai';
type Game = ReturnType<typeof createArtilleryGame>;
type Aim = Parameters<typeof fireArtilleryShot>[1];
type Shot = ReturnType<typeof fireArtilleryShot>['shot'];
type InterceptionVisual={drone:{x:number;y:number};missile?:{x:number;y:number};progress:number;phase:'incoming'|'falling'};
type InterceptionPass={fromX:number;launch:Game;actor:number;round:number;elapsed:number;startSeconds:number;released:boolean;hit?:{x:number;y:number}};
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
function scenesForStyle(style: ArtilleryStyle) {
    if (style === 'digital') {
        const names: Record<string,[string,string]> = {
            aurora:['Nightwatch Basin','Moonlit outposts, radar grids, and graphite ridgelines'],
            sunset:['Dustline Sector','Desert mesas and amber-lit tactical terrain'],
            forest:['Green Zone','Dense evergreen silhouettes and wooded ridges'],
            coast:['Harbor Front','Coastal installations and cold-water approaches'],
            alpine:['Highland Relay','Snow-lined peaks above a mountain communications sector'],
        };
        return SCENES.filter(scene=>!!names[scene.id]).map(scene=>({...scene,name:names[scene.id][0],description:names[scene.id][1]}));
    }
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
function RoundAction({title,onPress}:{title:string;onPress:()=>void}){
 const {theme}=useTheme();
 return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({pressed})=>({width:'100%',minHeight:44,paddingHorizontal:6,paddingVertical:8,borderRadius:theme.borderRadius.md,borderWidth:1,borderColor:theme.colors.primary,backgroundColor:theme.colors.primary,alignItems:'center',justifyContent:'center',opacity:pressed?.75:1})}><Text numberOfLines={1} style={{fontFamily:theme.fonts.body,fontSize:13,lineHeight:18,fontWeight:'700',color:theme.colors.onPrimary}}>{title}</Text></Pressable>;
}
function FireButton({ onPress, disabled, reducedMotion, digital = false }: {
    onPress: () => void;
    disabled: boolean;
    reducedMotion: boolean;
    digital?: boolean;
}) {
    const [focused, setFocused] = useState(false);
    return <Pressable accessibilityRole="button" accessibilityLabel="FIRE" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={({ pressed }) => ({ minHeight: 44, borderRadius: digital ? 3 : 10, borderWidth: 1, borderColor: focused ? '#FFFFFF' : disabled ? '#59616F' : '#FFD68B', backgroundColor: disabled ? '#424A57' : digital ? (pressed ? '#bd8f49' : '#dfb568') : pressed ? '#D94726' : '#FF6944', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', shadowColor: '#FF733B', shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 3 }, transform: [{ translateY: pressed && !reducedMotion ? 2 : 0 }] })}>
  <View pointerEvents="none" style={{ position: 'absolute', left: 5, right: 5, top: 4, height: 22, borderTopWidth: 2, borderColor: disabled ? '#717A88' : '#FFE2AA', borderRadius: 10, backgroundColor: disabled ? '#FFFFFF08' : '#FFFFFF18' }}/>
  <View pointerEvents="none" style={{ position: 'absolute', left: 9, right: 9, bottom: 4, height: 5, borderRadius: 3, backgroundColor: disabled ? '#262C35' : digital ? '#5b553a' : '#A93422' }}/>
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
    const [aimPanelPosition,setAimPanelPosition]=useState<{x:number;y:number}>();
    const [botNameSeed, setBotNameSeed] = useState(() => 1 + Math.floor(Math.random() * 999999));
    const [names, setNames] = useState(['You', 'Player 2', 'Player 3', 'Player 4']);
    const [tankDesigns,setTankDesigns]=useState<TankAppearanceId[]>(['vanguard','scout','bulwark','striker']);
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
    const [turnRemaining, setTurnRemaining] = useState(0);
    const turnClock = useRef<{
        key: string;
        remaining: number;
        last: number | null;
    } | null>(null);
    const [difficulty, setDifficulty] = useState<'easy' | 'normal' | 'hard'>('normal');
    const [styleMode, setStyleMode] = useState<ArtilleryStyle>('cosmic');
    const [scenery, setScenery] = useState<Scenery>('aurora');
    const [game, setGame] = useState<Game | null>(null);
    const aimCache = useRef(new Map<number, TankAimMemory>());
    const aimRound = useRef<number | null>(null);
    const enteredTank = useRef<number | null>(null);
    const airstrikeNotices=useRef(new Set<string>());
    const [shieldRequest, setShieldRequest] = useState<{
        tankId: number;
        revision: number;
        round: number;
    } | null>(null);
    const [defenseRequest, setDefenseRequest] = useState<{tankId:number;revision:number;round:number}|null>(null);
    const [angle, setAngle] = useState(55);
    const [power, setPower] = useState(55);
    const [weapon, setWeapon] = useState<Aim['weapon']>('shell');
    const [payloadPickerOpen, setPayloadPickerOpen] = useState(false);
    const [help, setHelp] = useState(false);
    const [settings, setSettings] = useState(false);
    const [paused,setPaused]=useState(false);
    const feedback = useArtilleryFeedback({ soundEnabled, hapticsEnabled, volume, paused });
    const feedbackRef = useRef(feedback);
    feedbackRef.current = feedback;

    const gameClock=useRef(createPausableClock()).current;
    const togglePause=()=>{if(gameClock.paused){gameClock.resume();setPaused(false);}else{gameClock.pause();setPaused(true);}};
    const [message, setMessage] = useState('Drag on the battlefield to aim, or use the controls.');
    const [shot, setShot] = useState<Shot>();
    const [shieldBreakNotice, setShieldBreakNotice] = useState<number[]>([]);
    const previousShields = useRef<{ round: number; tanks: { id: number; name: string; shield: number }[] } | null>(null);
    useEffect(() => {
        const previous = previousShields.current;
        if (game && previous?.round === game.round) {
            const down = previous.tanks.filter(tank => tank.shield > 0 && game.tanks.find(next => next.id === tank.id)?.shield === 0).map(tank => tank.id);
            if (down.length) { feedbackRef.current.play('shielddown'); setShieldFade(0); setShieldBreakNotice(down); }
        }
        previousShields.current = game ? { round: game.round, tanks: game.tanks.map(({ id, name, shield }) => ({ id, name, shield })) } : null;
    }, [game]);
    const [shieldFade, setShieldFade] = useState(0);
    useEffect(() => {
        if (!shieldBreakNotice.length) return;
        const started = gameClock.now(); setShieldFade(0);
        const timer = setInterval(() => {
            const elapsed = (gameClock.now() - started) / SHIELD_POWER_OFF_MS;
            setShieldFade(Math.min(1, elapsed));
            if (elapsed >= 1) { clearInterval(timer); setShieldBreakNotice([]); }
        }, 45);
        return () => clearInterval(timer);
    }, [shieldBreakNotice]);
    const [progress, setProgress] = useState(0);
    const [animating, setAnimating] = useState(false);
    const interception=useRef<InterceptionPass|null>(null);
    const defenseReservationRevision=useRef<number|undefined>(undefined);
    const queuedWreckage=useRef<{round:number;origin:{x:number;y:number}}|null>(null);
    const [interceptionRunning,setInterceptionRunning]=useState(false);
    const [interceptionBlocking,setInterceptionBlocking]=useState(false);
    const [airDefenseIntercept,setAirDefenseIntercept]=useState<InterceptionVisual>();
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
    const guidedCancel=useRef<()=>void>(()=>{});
    const botGuidedPlan=useRef<Aim|undefined>(undefined);
    const latest = useRef<Game | null>(null);
    latest.current = game;
    const compact = isLandscape;
    const landscapeControls = isLandscape;


    const [arenaSize, setArenaSize] = useState({ width: 500, height: 280 });
    const [aimBounds,setAimBounds]=useState({width:500,height:280});
    const railWidth = landscapeControls ? 92 : 196;
    const landscapeBoardWidth = Math.max(1, Math.min(arenaSize.width, arenaSize.height * 1000 / 560));
    const current = game?.tanks[game.current];
    const activePlayerColor = current ? (game?.teamMode ? TEAM_COLORS[current.team] : COLORS[current.id % COLORS.length]) : theme.colors.primary;
    const activePlayerInk = "#092238"; // All tank colors are light pastels; dark ink preserves contrast.
    const active = !paused && !!game && game.phase === 'aim' && !!current?.human && launchCountdown === undefined && !animating && !help && !settings && !shieldRequest && !defenseRequest && !interceptionBlocking && (!interceptionRunning||interception.current?.actor===current?.id) && (!game.empWindow || empRemaining > 0);
    useEffect(() => { setPayloadPickerOpen(false); }, [game?.current, game?.round, game?.phase, help, settings]);
    const aimEnabled=active&&weapon!=='airstrike'&&weapon!=='hellfire'&&weapon!=='guided';
    const inputMode = useRef({ active, weapon });
    inputMode.current = { active, weapon };
    const canTarget=!!game&&active&&hasArtilleryWeapon(game,weapon);

    const payloadLabel=(w:Aim['weapon'])=>current?.empTurns && (w==='airstrike'||w==='hellfire'||w==='guided') ? `${ARTILLERY_WEAPONS[w].name} · EMP locked` : game?.rules.practice&&w!=='watermelon'?`${ARTILLERY_WEAPONS[w].name} ∞`:w==='airstrike'?(!game?.airstrike.unlocked?'Airstrike · locked':`Airstrike ${current?.ammo.airstrike??0}`):`${ARTILLERY_WEAPONS[w].name} ${w==='shell'?'∞':current?.ammo[w]??0}`;

    const payloadAmount = (w: Aim['weapon']) => current?.empTurns && (w === 'airstrike' || w === 'hellfire' || w === 'guided') ? 'EMP' : (game?.rules.practice && w!=='watermelon') || w === 'shell' ? '∞' : w === 'airstrike' && !game?.airstrike.unlocked ? 'LOCKED' : String(current?.ammo[w] ?? 0);
    const ammoBadge = (w: Aim['weapon'], selected = false) => <View style={{ minWidth: 28, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 7, backgroundColor: payloadAmount(w) === 'EMP' ? '#69E6FF' : selected ? activePlayerInk : activePlayerColor }}><Copy style={{ fontSize: 13, lineHeight: 18, fontWeight: '900', color: payloadAmount(w) === 'EMP' ? '#092238' : selected ? activePlayerColor : activePlayerInk }}>{payloadAmount(w)}</Copy></View>;
    const [droneElapsed, setDroneElapsed] = useState(0);
    const [droneActive, setDroneActive] = useState(false);
    const canFire=canTarget && (!interceptionRunning || weapon === 'hellfire') && !launchPending && (weapon !== 'hellfire' || !droneActive);
    const [flyoverEnded, setFlyoverEnded] = useState(false);
    const droneTime = useRef(0);
    const dronePass = useRef(false);
    const botDronePlan = useRef<{ aim: Aim; release: number; revision: number; round: number; actor: number } | null>(null);
    const droneLaunchState = useRef<typeof game>(null);
    const tryDroneInterception=useCallback((state:Game,elapsed:number)=>{
        if(interception.current || queuedWreckage.current)return;
        const launch=droneLaunchState.current;
        if(!launch || launch.round!==state.round || launch.turn!==state.turn || launch.current!==state.current)return;
        const position=getArtilleryDronePosition(launch,elapsed);
        const defender=getArtilleryAirDefense(state,position,'drone');
        if(!defender)return;
        const reserved=consumeArtilleryAirDefenseShot(state,defender.id);
        defenseReservationRevision.current=reserved.revision;
        if(pendingLaunch.current)pendingLaunch.current.revision=reserved.revision;
        if(botDronePlan.current)botDronePlan.current.revision=reserved.revision;
        latest.current=reserved;setGame(reserved);
        const fromX=defender.x<500?-40:1040;
        interception.current={fromX,launch:reserved,actor:reserved.tanks[reserved.current].id,round:reserved.round,elapsed:0,startSeconds:elapsed,released:false};
        setInterceptionRunning(true);setInterceptionBlocking(false);
        feedbackRef.current.play('interceptor');
        setAirDefenseIntercept({drone:position,missile:{x:fromX,y:480},phase:'incoming',progress:0});
    },[]);
    const startDronePass = useCallback((elapsed = 0) => {
        if (dronePass.current||interception.current||queuedWreckage.current) return;
        droneLaunchState.current = latest.current;
        droneTime.current = elapsed;
        dronePass.current = true;
        setDroneElapsed(elapsed);
        setDroneActive(true);
        setFlyoverEnded(false);
        const state=latest.current;if(state)tryDroneInterception(state,elapsed);
    }, [tryDroneInterception]);

    useEffect(() => {
        if (paused || !game || help || settings || !droneActive || interceptionRunning) return;
        let previous = gameClock.now();
        const timer = setInterval(() => {
            const now = gameClock.now();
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
            if(dronePass.current&&latest.current)tryDroneInterception(latest.current,droneTime.current);
        }, 50);
        return () => clearInterval(timer);
    }, [!!game, paused, help, settings, droneActive, interceptionRunning, cancelLaunch, tryDroneInterception]);
    useEffect(()=>{
        if(paused||!game||!interceptionRunning||help||settings)return;
        let previous=gameClock.now();
        const timer=setInterval(()=>{
            const flight=interception.current;if(!flight)return;
            const now=gameClock.now();flight.elapsed+=now-previous;previous=now;
            const state=latest.current;
            if(!state||state.round!==flight.round){interception.current=null;setInterceptionRunning(false);setInterceptionBlocking(false);setAirDefenseIntercept(undefined);return;}
            if(flight.elapsed<ARTILLERY_AIR_DEFENSE_INTERCEPT_MS){
                const elapsed=flight.startSeconds+flight.elapsed/1000;
                droneTime.current=elapsed;setDroneElapsed(elapsed);
                const position=getArtilleryDronePosition(flight.launch,elapsed);
                const progress=flight.elapsed/ARTILLERY_AIR_DEFENSE_INTERCEPT_MS;
                const fromX=flight.fromX;
                setAirDefenseIntercept({drone:position,missile:{x:fromX+(position.x-fromX)*progress,y:480+(position.y-480)*progress},phase:'incoming',progress});
                return;
            }
            if(!flight.hit){
                feedbackRef.current.play('intercept');
                flight.hit=getArtilleryDronePosition(flight.launch,flight.startSeconds+ARTILLERY_AIR_DEFENSE_INTERCEPT_MS/1000);
                dronePass.current=false;setDroneActive(false);cancelLaunch(true);setInterceptionBlocking(true);
            }
            const progress=Math.min(1,(flight.elapsed-ARTILLERY_AIR_DEFENSE_INTERCEPT_MS)/900);
            const crashX=Math.max(15,Math.min(985,flight.hit.x+25));
            const ground=terrainHeight(state.terrain,crashX)-7;
            setAirDefenseIntercept({drone:{x:flight.hit.x+(crashX-flight.hit.x)*progress,y:flight.hit.y+(ground-flight.hit.y)*progress*progress},phase:'falling',progress});
            if(progress<1)return;
            feedbackRef.current.play('crash');
            const origin={x:crashX,y:ground};
            interception.current=null;setInterceptionRunning(false);setAirDefenseIntercept(undefined);setFlyoverEnded(true);
            if(locked.current){queuedWreckage.current={round:flight.round,origin};return;}
            // A turn that already changed must never spend the next player's missile.
            const consume=!flight.released&&state.phase==='aim'&&state.tanks[state.current].id===flight.actor&&state.turn===flight.launch.turn&&hasArtilleryWeapon(state,'hellfire');
            const next=resolveArtilleryDroneInterception(state,origin,consume,state.revision,true);
            latest.current=next;setGame(next);setInterceptionBlocking(false);
            if(consume)setWeapon('shell');
            setMessage(consume?'Enemy air defense intercepted the drone. Hellfire was lost.':'The intercepted drone crashed and left wreckage.');
        },40);
        return()=>clearInterval(timer);
    },[!!game,interceptionRunning,paused,help,settings,cancelLaunch]);
    const windAudible=!!game&&Math.abs(game.wind)>2;
    const empAudible=!!game?.tanks.some(t=>t.hp>0&&t.empTurns>0);
    useEffect(()=>{
        if(paused||help||settings||!game||(!droneActive&&!empAudible&&!windAudible))return;
        let pulse=0;const tick=()=>{if(windAudible)feedbackRef.current.play('wind');if(droneActive)feedbackRef.current.play('drone');if(empAudible&&pulse++%2===0)feedbackRef.current.play('electrical');};
        tick();const timer=setInterval(tick,650);return()=>clearInterval(timer);
    },[paused,help,settings,!!game,droneActive,empAudible,windAudible]);
    const drone = game && droneActive && !airDefenseIntercept ? getArtilleryDronePosition(droneLaunchState.current ?? game, droneElapsed) : undefined;
    const lastAimSound=useRef(0);
    const rememberAim = useCallback((patch: Partial<Pick<TankAimMemory, 'angle' | 'power'>>) => {
        const state = latest.current;
        if (!state || locked.current || state.phase !== 'aim')
            return;
        const tank = state.tanks[state.current];
        if (!tank.human)
            return;
        if(gameClock.now()-lastAimSound.current>120){feedbackRef.current.play('aim');lastAimSound.current=gameClock.now();}
        const next = setTankAim(aimCache.current.get(tank.id) ?? initialTankAim(tank.x), patch);
        aimCache.current.set(tank.id, next);
        setAngle(next.angle);
        setPower(next.power);
    }, []);
    const setHumanAngle = (value: number) => rememberAim({ angle: value });
    const setHumanPower = (value: number) => rememberAim({ power: value });
    const cancel = useCallback(() => {
        gameClock.resume();setPaused(false);
        guidedCancel.current();botGuidedPlan.current=undefined;
        interception.current=null;queuedWreckage.current=null;setInterceptionRunning(false);setInterceptionBlocking(false);setAirDefenseIntercept(undefined);
        cancelLaunch(true);
        setShieldBreakNotice([]); previousShields.current = null;
        dronePass.current = false;
        droneTime.current = 0;
        setDroneActive(false);
        setDroneElapsed(0);
        setFlyoverEnded(false);

        airstrikeNotices.current.clear();
        aimCache.current.clear();
        aimRound.current = null;
        enteredTank.current = null;
        setShieldRequest(null);
        setDefenseRequest(null);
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
        interception.current=null;queuedWreckage.current=null;
        pendingLaunch.current = null;
        if (launchTimer.current !== null) clearInterval(launchTimer.current);
        if (empVisualTimer.current !== null)
            clearTimeout(empVisualTimer.current);
        if (frame.current !== null)
            cancelAnimationFrame(frame.current);
    }, []);
    const fire = useCallback((aim: Aim, completedFlight=false) => {
        const state = latest.current;
        if (gameClock.paused || !state || locked.current || state.phase !== 'aim'||(interception.current&&aim.weapon!=='hellfire')||interception.current?.released||interception.current?.hit||queuedWreckage.current)
            return;
        if (aim.weapon === 'hellfire') {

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
            const now = gameClock.now();
            const result = fireArtilleryShot(state, aim, state.revision, { now });
            if(aim.weapon==='hellfire'&&interception.current&&interception.current.actor===state.tanks[state.current].id&&interception.current.round===state.round){interception.current.released=true;setInterceptionBlocking(true);}
            const playback = createShotPlayback(result.shot);
            const audioCues=artilleryAudioCues(result.shot);let cueIndex=0,lastFlightSound=-1000;
            const soundedImpacts=new Set<number>();
            const impactSound=(burst=0)=>{if(!result.shot.explosions.length||soundedImpacts.has(burst))return;soundedImpacts.add(burst);feedbackRef.current.play('impact',result.shot.moon?'heavy':aim.weapon);};
            if(!completedFlight)feedbackRef.current.play('fire', aim.weapon);
            setMessage(result.shot.message);
            // The missile's flight/release aim is not the tank's saved cannon aim.
            // Human adjustments already update aimCache through rememberAim.
            setShot(result.shot);
            setProgress(completedFlight?.8:0);
            setAnimating(true);
            const finish = () => {
                const now = gameClock.now();
                setClockNow(now);
                let resolved = result.shot.weapon === 'emp' && result.state.empWindow ? { ...result.state, empWindow: { ...result.state.empWindow, deadline: now + ARTILLERY_EMP_WINDOW_MS } } : result.state;
                const wreck=queuedWreckage.current;
                if(wreck&&wreck.round===resolved.round)resolved=resolveArtilleryDroneInterception(resolved,wreck.origin,false,resolved.revision);
                queuedWreckage.current=null;setInterceptionBlocking(!!interception.current);
                if(!soundedImpacts.size)impactSound();
                const damagedCover=state.obstacles.filter(o=>{const next=result.state.obstacles.find(n=>n.id===o.id);return o.hp>0 && (!next || next.kind!==o.kind || next.hp<o.hp);});
                if(damagedCover.some(o=>o.kind==='tree'||o.kind==='house'))feedbackRef.current.play('woodbreak');
                if(damagedCover.some(o=>o.kind!=='tree'&&o.kind!=='house'))feedbackRef.current.play('debris');
                for(const disruption of result.shot.aimDisruptions??[]){
                    const tank=resolved.tanks.find(t=>t.id===disruption.playerId);if(!tank||tank.hp<=0)continue;
                    const saved=aimCache.current.get(tank.id)??initialTankAim(tank.x);
                    aimCache.current.set(tank.id,{...setTankAim(saved,{angle:saved.angle+disruption.angleDelta,power:saved.power+disruption.powerDelta}),adjustments:saved.adjustments+1});
                }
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
            if (reducedMotion && aim.weapon !== 'grenade' && !result.shot.moon) {
                finish();
                return;
            }
            let start: number | undefined;

            const tick = (time: number) => {
                if(gameClock.paused){frame.current=requestAnimationFrame(tick);return;}
                time=gameClock.now();
                if (start === undefined)
                    start = time;
                const p = completedFlight ? .8+.2*Math.min(1,(time-start)/940) : playback.progressAt(time - start);
                setProgress(p);
                while(cueIndex<audioCues.length && p>=audioCues[cueIndex].at){feedbackRef.current.play(audioCues[cueIndex++].event,aim.weapon);}
                const audioFrame=shotDisplayFrame(result.shot,p);
                const impactAt=aim.weapon==='emp'?.55:aim.weapon==='bunker'?.73:aim.weapon==='grenade'?.78:.8;
                if(audioFrame.progress>=impactAt)impactSound(audioFrame.burst);
                if(!completedFlight && audioFrame.progress<impactAt && time-start-lastFlightSound>500){
                    lastFlightSound=time-start;
                    if(aim.weapon==='grenade')feedbackRef.current.play('fuse');
                    else if(aim.weapon==='hellfire'||aim.weapon==='airstrike')feedbackRef.current.play('missile');
                    else if(!(aim.weapon==='bunker'&&p>=.42))feedbackRef.current.play('flight');
                }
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
    const guided=useGuidedMissile({state:game,selected:weapon==='guided',paused:paused||help||settings,getState:()=>latest.current,
        onStart:()=>{locked.current=true;setAnimating(true);setShot(undefined);},
        onCancel:()=>{locked.current=false;setAnimating(false);},
        onState:state=>{latest.current=state;setGame(state);},
        onFinish:aim=>{locked.current=false;fire(aim,true);},
        onCue:cue=>feedbackRef.current.play(cue,'guided')});
    guidedCancel.current=guided.cancel;
    useEffect(()=>{if(!paused&&weapon==='guided'&&botGuidedPlan.current&&!animating){const aim=botGuidedPlan.current;botGuidedPlan.current=undefined;guided.begin(aim);}},[weapon,animating,paused,guided.begin]);
    const guidedView=guided.visual??(weapon==='guided'&&current&&canTarget?{x:current.x,y:current.y-43,heading:-Math.PI/2,phase:'ready' as const}:undefined);
    useEffect(() => { if(game&&defenseReservationRevision.current===game.revision){defenseReservationRevision.current=undefined;return;}cancelLaunch(true); }, [weapon, game?.revision, game?.current, game?.round, game?.phase, cancelLaunch]);
    useEffect(() => {
        if ((help || settings) && !animating && empVisualTimer.current !== null) {
            clearTimeout(empVisualTimer.current);
            empVisualTimer.current = null;
            setShot(undefined);
            setProgress(0);
        }
    }, [help, settings, animating]);
    useEffect(()=>{if((help||settings)&&pendingLaunch.current?.phase!=='armed')cancelLaunch(true);},[help,settings,cancelLaunch]);
    const armHellfire = () => {
        const state = latest.current;
        if (!state || !inputMode.current.active || inputMode.current.weapon !== 'hellfire' || dronePass.current || pendingLaunch.current || locked.current || state.phase !== 'aim' || !hasArtilleryWeapon(state, 'hellfire') || state.empWindow && gameClock.now() >= state.empWindow.deadline) return;

        const pending = { deadline: gameClock.now() + 3000, revision: state.revision, round: state.round, actor: state.tanks[state.current].id, phase: 'arming' as 'arming' | 'armed' };
        pendingLaunch.current = pending;
        setLaunchCountdown(3);
        let lastCountdown=3;
        feedbackRef.current.play('countdown');
        launchTimer.current = setInterval(() => {
            if (pendingLaunch.current !== pending || gameClock.paused) return;
            const currentState = latest.current;
            const now = gameClock.now();
            if ((pending.phase === 'armed' && (!dronePass.current || droneTime.current >= ARTILLERY_DRONE_PASS_SECONDS)) || !currentState || (pending.phase !== 'arming' && !inputMode.current.active) || inputMode.current.weapon !== 'hellfire' || locked.current || currentState.phase !== 'aim' || currentState.revision !== pending.revision || currentState.round !== pending.round || currentState.tanks[currentState.current].id !== pending.actor || currentState.empWindow && now >= currentState.empWindow.deadline) {
                cancelLaunch(true);
                return;
            }
            const seconds = Math.ceil((pending.deadline - now) / 1000);
            if (seconds > 0) { if(seconds!==lastCountdown){lastCountdown=seconds;feedbackRef.current.play('countdown');} setLaunchCountdown(seconds); return; }
            if (pending.phase === 'arming') {
                feedbackRef.current.play('launch');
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
        if (!state || !pending || pending.phase !== 'armed' || !target || !inputMode.current.active || inputMode.current.weapon !== 'hellfire' || locked.current || !dronePass.current || droneTime.current >= ARTILLERY_DRONE_PASS_SECONDS || state.revision !== pending.revision || state.round !== pending.round || state.tanks[state.current].id !== pending.actor || state.empWindow && gameClock.now() >= state.empWindow.deadline) return;
        const mark = { ...target }, origin = getArtilleryDronePosition(state, droneTime.current);
        cancelLaunch(true);
        fire({ angle, power, weapon: 'hellfire', target: mark, droneOrigin: origin });
    };
    useEffect(() => {
        const plan = botDronePlan.current, state = latest.current;
        if (!plan) return;
        if (!state || state.round !== plan.round || state.revision !== plan.revision || state.tanks[state.current].id !== plan.actor || state.phase !== 'aim' || interception.current?.hit) { botDronePlan.current = null; return; }
        if (paused || help || settings || animating || !droneActive) return;
        // React to a visible interceptor, never to the enemy's concealed defense selection.
        const emergency = !!interception.current && interception.current.elapsed >= 900;
        if (droneElapsed >= plan.release || emergency) {
            botDronePlan.current = null;
            fire({ ...plan.aim, droneOrigin: getArtilleryDronePosition(state, droneElapsed) });
        }
    }, [game, droneElapsed, droneActive, paused, help, settings, animating, fire]);
    useEffect(() => {
        if (paused || !game || game.phase !== 'aim' || game.tanks[game.current].human || animating || help || settings || shieldRequest || defenseRequest || interceptionRunning || interceptionBlocking || droneActive || botDronePlan.current)
            return;
        const revision = game.revision;
        const timer = setTimeout(() => {
            if (!gameClock.paused && latest.current?.revision === revision && !locked.current) {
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
                for (const defense of chooseArtilleryDefenses(next)) {
                    next = defense === 'shield' ? activateShield(next, next.revision) : defense === 'air' ? activateArtilleryAirDefense(next, next.revision) : activateArtilleryCrabWalk(next, next.revision);
                    if (defense === 'shield') feedbackRef.current.play('shield');
                    latest.current = next; setGame(next);
                }
                const aim = chooseArtilleryShot(next, difficulty);
                if(aim.weapon==='guided'){botGuidedPlan.current=aim;setWeapon('guided');return;}
                if (aim.weapon === 'hellfire') {
                    botDronePlan.current = { aim, release: artilleryDroneReleaseTime(next, aim), revision: next.revision, round: next.round, actor: next.tanks[next.current].id };
                    startDronePass();
                } else fire(aim);
            }
        }, reducedMotion ? 150 : 700);
        return () => clearTimeout(timer);
    }, [game, animating, paused, help, settings, shieldRequest, defenseRequest, interceptionRunning, interceptionBlocking, difficulty, fire, reducedMotion, droneActive, startDronePass]);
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
        if (defenseRequest && (!game || game.phase !== 'aim' || game.revision !== defenseRequest.revision || game.round !== defenseRequest.round || game.tanks[game.current].id !== defenseRequest.tankId || help || settings || animating || interceptionRunning || interceptionBlocking)) setDefenseRequest(null);
    }, [defenseRequest, game, help, settings, animating, interceptionRunning, interceptionBlocking]);
    useEffect(() => {
        if (!shieldRequest)
            return;
        if (!game || game.phase !== 'aim' || game.revision !== shieldRequest.revision || game.round !== shieldRequest.round || game.tanks[game.current].id !== shieldRequest.tankId || game.empWindow && gameClock.now() >= game.empWindow.deadline)
            setShieldRequest(null);
    }, [shieldRequest, game, clockNow]);
    useEffect(() => {
        if (!game?.empWindow)
            return;
        const tick = () => {
            const now = gameClock.now();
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
        if (paused || !game.rules.turnSeconds || help || settings || shieldRequest || defenseRequest || animating || interceptionRunning || interceptionBlocking || launchCountdown !== undefined || game.empWindow)
            return;
        clock.last = gameClock.now();
        const tick = () => {
            const now = gameClock.now();
            if (clock.last !== null)
                clock.remaining = Math.max(0, clock.remaining - (now - clock.last));
            clock.last = now;
            setTurnRemaining(Math.ceil(clock.remaining / 1000));
            const state = latest.current;
            if (gameClock.paused || clock.remaining > 0 || locked.current || pendingLaunch.current?.phase === 'arming' || !state || state.phase !== 'aim' || state.empWindow || `${state.round}:${state.current}:${state.turn}` !== key)
                return;
            const next = skipArtilleryTurn(state, state.revision);
            latest.current = next;
            setGame(next);
            setWeapon('shell');
            setMessage(next.lastTurnMessage ?? `${state.tanks[state.current].name} ran out of time. Turn passed.`);
        };
        const timer = setInterval(tick, 100);
        return () => {
            clearInterval(timer);
            if (clock.last !== null) {
                clock.remaining = Math.max(0, clock.remaining - (gameClock.now() - clock.last));
                clock.last = null;
            }
        };
    }, [!!game, game?.round, game?.current, game?.turn, game?.phase, game?.rules.turnSeconds, paused, help, settings, shieldRequest, defenseRequest, animating, interceptionRunning, interceptionBlocking, launchCountdown !== undefined, !!game?.empWindow]);
    useEffect(() => {
        if (game?.phase === 'aim' && !animating)
            feedbackRef.current.play('turn');
    }, [game?.round, game?.current]);
    useEffect(() => {
        if (game?.phase === 'over')
            feedbackRef.current.play('win');
    }, [game?.phase, game?.round]);
    useEffect(()=>{const noticeKey=game?`${game.round}:${game.current}`:null;if(!game?.rules.practice&&game?.phase==='aim'&&game.airstrike.unlocked&&game.tanks[game.current].ammo.airstrike>0&&noticeKey&&!airstrikeNotices.current.has(noticeKey)){airstrikeNotices.current.add(noticeKey);setMessage('Airstrike ready — this tank has one strike this round. It drops two bursts of three missiles.');}},[game?.round,game?.current,game?.phase,game?.airstrike.unlocked,game?.tanks[game?.current??0]?.ammo.airstrike]);
    const teamValid = !teamMode || (teams.slice(0, players).includes(0) && teams.slice(0, players).includes(1));
    const botNames = useMemo(() => generateArtilleryBotNames(botNameSeed, players - humans), [botNameSeed, players, humans]);
    const slotNames = useMemo(() => Array.from({ length: players }, (_, i) => i < humans ? (names[i].trim() || `Player ${i + 1}`) : botNames[i - humans]), [players, humans, names, botNames]);
    const changeTerrain = (key: 'hillHeight' | 'roughness' | 'obstacles' | 'wind', value: number) => setTerrain(old => ({ ...old, [key]: key === 'obstacles' ? Math.max(ARTILLERY_MIN_OBSTACLES, Math.min(ARTILLERY_MAX_OBSTACLES, value)) : value }));
    const randomizeScene = () => {
        const seed = 1 + Math.floor(Math.random() * 999999);
        setTerrain({ seed, hillHeight: 55 + Math.floor(Math.random() * 46), roughness: Math.floor(Math.random() * 101), trees: 1 + Math.floor(Math.random() * 4), obstacles: ARTILLERY_MIN_OBSTACLES + Math.floor(Math.random() * (ARTILLERY_MAX_OBSTACLES - ARTILLERY_MIN_OBSTACLES + 1)), wind: Math.floor(Math.random() * 31) });
        if (randomArtwork) {
            const nextStyle = (['cosmic', 'neon', 'retro', 'realistic', 'digital'] as const)[Math.floor(Math.random() * 5)];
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
        const next = createArtilleryGame({ players, humanCount: humans, names: slotNames, teamMode, teams: teams.slice(0, players), scene: { ...terrain, alienFormations: SPACE_SCENES.includes(scenery), obstacles: Math.max(ARTILLERY_MIN_OBSTACLES, terrain.obstacles), seed: 1 + Math.floor(Math.random() * 999999) }, rules: { bestOf, turnSeconds, practice: practiceMode } });
        next.tanks.forEach((tank,i)=>{tank.appearance=tankDesigns[i];});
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
        if (!request || !state || locked.current || state.phase !== 'aim' || state.revision !== request.revision || state.round !== request.round || state.tanks[state.current].id !== request.tankId || state.empWindow && gameClock.now() >= state.empWindow.deadline)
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
    const selectPayload = (next: Aim['weapon']) => {
        if (!active || interception.current || !game || !hasArtilleryWeapon(game, next)) return;
        cancelLaunch(true);
        setWeapon(next === 'hellfire' && weapon === 'hellfire' ? 'shell' : next);
        setPayloadPickerOpen(false);
    };
    const payloadButton = <Pressable accessibilityRole="button" accessibilityLabel={'Choose payload: ' + payloadLabel(weapon)} accessibilityHint="Opens payload options in a grid" accessibilityState={{ expanded: payloadPickerOpen, disabled: !active || interceptionRunning }} disabled={!active || interceptionRunning} onPress={() => setPayloadPickerOpen(true)} style={{ width: 44, height: 44, flexShrink: 0, borderRadius: 10, borderWidth: 1, borderColor: activePlayerColor, backgroundColor: activePlayerColor, alignItems: 'center', justifyContent: 'center', opacity: active ? 1 : .5 }}>
        <View style={{ transform: [{ scale: .85 }], marginBottom: 5 }}><PayloadIcon weapon={weapon} color={activePlayerInk}/></View>
        <View style={{ position: 'absolute', right: 2, bottom: 2, minWidth: 17, paddingHorizontal: 2, borderRadius: 4, backgroundColor: activePlayerInk }}><Copy style={{ fontSize: 10, lineHeight: 13, fontWeight: '900', textAlign: 'center', color: activePlayerColor }}>{payloadAmount(weapon)}</Copy></View>
    </Pressable>;
    const openDefenses = () => {
        const state = latest.current;
        if (!state || !active || pendingLaunch.current || locked.current || interception.current || queuedWreckage.current) return;
        setDefenseRequest({tankId:state.tanks[state.current].id,revision:state.revision,round:state.round});
    };
    const chooseDefense = (kind:'shield'|'air'|'crab') => {
        const state = latest.current, request = defenseRequest;
        if (!state || !request || locked.current || pendingLaunch.current || interception.current || queuedWreckage.current || state.phase !== 'aim' || state.revision !== request.revision || state.round !== request.round || state.tanks[state.current].id !== request.tankId) {setDefenseRequest(null);return;}
        const owner=state.tanks[state.current];
        if (!owner.human) return;
        if (kind==='shield') {
            if (owner.shield>0 || owner.shieldCharges<=0) return;
            setDefenseRequest(null);setShieldRequest(request);return;
        }
        if (kind==='air' ? owner.airDefenseTurns>0&&owner.airDefenseAmmo>0 || (!state.rules.practice&&owner.airDefenseCharges<=0) : owner.crabWalkArmed || owner.crabWalkCharges<=0) return;
        try {
            const next=kind==='air'?activateArtilleryAirDefense(state,state.revision):activateArtilleryCrabWalk(state,state.revision);
            latest.current=next;setGame(next);setDefenseRequest(null);
            // Defensive preparation is private to the current human player.
        } catch(error) { setDefenseRequest(null);setMessage(error instanceof Error?error.message:'Defense unavailable.'); }
    };
    useEffect(() => {
        if (Platform.OS !== 'web') return;
        const onDefenseKey = (event: KeyboardEvent) => {
            if (!event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.repeat || !active || pendingLaunch.current || locked.current || interception.current || queuedWreckage.current) return;
            const target = event.target as HTMLElement | null;
            if (target?.isContentEditable || target?.closest('input, textarea, select, [contenteditable="true"]')) return;
            const kind = event.code === 'Digit1' ? 'shield' : event.code === 'Digit2' ? 'air' : event.code === 'Digit3' ? 'crab' : null;
            if (!kind) return;
            const state = latest.current;
            if (!state || state.phase !== 'aim' || !state.tanks[state.current].human) return;
            event.preventDefault();
            try {
                const next = kind === 'shield' ? activateShield(state, state.revision) : kind === 'air' ? activateArtilleryAirDefense(state, state.revision) : activateArtilleryCrabWalk(state, state.revision);
                latest.current = next;
                setGame(next);
            } catch (error) {
                setMessage(error instanceof Error ? error.message : 'Defense unavailable.');
            }
        };
        window.addEventListener('keydown', onDefenseKey);
        return () => window.removeEventListener('keydown', onDefenseKey);
    }, [active]);
    const defensesDisabled=!active||launchPending||interceptionRunning||interceptionBlocking;
    const defenseButton = <Pressable accessibilityRole="button" accessibilityLabel="Defenses" accessibilityHint="Choose Shield, Air defense, or Crab walk. Keyboard: Shift+1 Shield, Shift+2 Air defense, Shift+3 Crab walk." accessibilityState={{disabled:defensesDisabled,expanded:!!defenseRequest}} disabled={defensesDisabled} onPress={openDefenses} style={{width:landscapeControls?92:44,height:44,flexDirection:'row',gap:8,flexShrink:0,alignItems:'center',justifyContent:'center',borderWidth:1,borderRadius:10,borderColor:activePlayerColor,backgroundColor:activePlayerColor,opacity:defensesDisabled?.45:1}}><View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:22,height:26,borderWidth:3,borderColor:activePlayerInk,borderTopLeftRadius:3,borderTopRightRadius:3,borderBottomLeftRadius:12,borderBottomRightRadius:12}}/>{landscapeControls ? <Copy style={{fontSize:12,fontWeight:'700',color:activePlayerInk}}>Defenses</Copy> : null}</Pressable>;
    const movementControls = game && game.phase === 'aim' ? <View style={{ flexDirection: 'row', flexShrink: 0, alignItems: 'center', gap: 4 }}>
        {([-1, 1] as const).map(direction => <Pressable key={direction} accessibilityRole="button" accessibilityLabel={`Move ${direction < 0 ? 'left' : 'right'} 20 units`} disabled={!active || launchPending || !current?.fuel || game.movementUsed >= 40} onPress={() => move(direction)} style={{ width: 44, height: 44, borderWidth: 1, borderRadius: 10, borderColor: theme.colors.border, justifyContent: 'center', alignItems: 'center', opacity: !active || launchPending || !current?.fuel || game.movementUsed >= 40 ? .45 : 1 }}><Copy style={{ fontSize: 24 }}>{direction < 0 ? '←' : '→'}</Copy></Pressable>)}

    </View> : null;
    const preferences = <View style={styles.setupGrid}><SetupCell><Copy style={styles.label}>Aim guide</Copy><Pressable accessibilityRole="checkbox" accessibilityLabel="Practice aim guide" accessibilityState={{ checked: practice }} {...(Platform.OS === 'web' ? { 'aria-checked': practice } : {})} onPress={() => setPractice(v => !v)} style={{ minHeight: 44, justifyContent: 'center' }}><Copy>{practice ? '☑' : '☐'} Practice aim guide</Copy></Pressable><Copy>Extended launch guide, without exact impacts. Excludes Hellfire, Guided Missile, and Airstrike.</Copy></SetupCell><SetupCell><Copy style={styles.label}>Feedback</Copy><View style={styles.wrap}><Choice label={`Sound ${soundEnabled ? 'on' : 'off'}`} selected={soundEnabled} disabled={!feedback.soundAvailable} onPress={() => { feedbackRef.current.unlock(); setSoundEnabled(v => !v); }}/><Choice label={`Haptics ${hapticsEnabled ? 'on' : 'off'}`} selected={hapticsEnabled} disabled={!feedback.hapticsAvailable} onPress={() => { feedbackRef.current.unlock(); setHapticsEnabled(v => !v); }}/></View>{feedback.soundAvailable ? <Button title="Test sound" disabled={!soundEnabled} onPress={() => { feedbackRef.current.unlock(); feedbackRef.current.play('win'); }} variant="secondary" size="sm"/> : null}{!feedback.soundAvailable ? <Copy>Sound: unavailable on this device.</Copy> : null}{!feedback.hapticsAvailable ? <Copy>Haptics: unavailable on this device.</Copy> : null}{feedback.soundAvailable ? <><Copy style={styles.label}>Sound volume</Copy><View style={styles.wrap}>{([{ label: 'Low', value: .25 }, { label: 'Medium', value: .5 }, { label: 'High', value: .8 }] as const).map(option => <Choice key={option.label} label={option.label} selected={volume === option.value} onPress={() => { feedbackRef.current.unlock(); setVolume(option.value); }}/>)}</View></> : null}</SetupCell></View>;
    const matchRules = <View style={styles.setupGrid}><SetupCell><Pressable accessibilityRole="checkbox" accessibilityLabel="Practice mode (unlimited payloads)" accessibilityState={{ checked: practiceMode }} {...(Platform.OS === 'web' ? { 'aria-checked': practiceMode } : {})} onPress={() => setPracticeMode(value => !value)} style={{ minHeight: 44, justifyContent: 'center' }}><Copy>{practiceMode ? '☑' : '☐'} Practice mode (unlimited payloads)</Copy></Pressable><Copy>Unlimited payloads, including Airstrike. Health and turns still apply.</Copy></SetupCell><SetupCell><Copy style={styles.label}>Match length · best of</Copy><View style={styles.wrap}>{([0, 3, 5, 7] as const).map(n => <Choice key={n} label={n === 0 ? 'Unlimited rounds' : `Best of ${n}`} selected={bestOf === n} onPress={() => setBestOf(n)}/>)}</View><Copy>{bestOf ? `First to ${Math.floor(bestOf / 2) + 1} round wins takes the match. Draws do not count.` : 'Keep playing rounds for as long as you like.'}</Copy></SetupCell><SetupCell><Copy style={styles.label}>Turn timer</Copy><View style={styles.wrap}>{([0, 15, 30, 60] as const).map(n => <Choice key={n} label={n === 0 ? 'Off' : `${n} seconds`} selected={turnSeconds === n} onPress={() => setTurnSeconds(n)}/>)}</View><Copy>Pauses in menus, while arming Hellfire, and during flight.</Copy></SetupCell></View>;
    const matchWinnerName = game?.matchWinner == null ? 'Draw' : game.teamMode ? TEAM_NAMES[game.matchWinner] : game.tanks.find(t => t.id === game.matchWinner)?.name ?? 'Winner';
    const finalScore = game ? (game.teamMode ? TEAM_NAMES.map((name, team) => `${name} ${Math.max(0, ...game.tanks.filter(t => t.team === team).map(t => t.wins))}`).join(' · ') : game.tanks.map(t => `${t.name} ${t.wins}`).join(' · ')) : '';
    const chooseScenery=(next:Scenery)=>{
        setScenery(next);
        const state=latest.current;if(!state)return;
        const adapted=adaptArtilleryWorld(state,SPACE_SCENES.includes(next));
        if(adapted!==state){latest.current=adapted;setGame(adapted);}
    };
    const selectStyle = (next: typeof styleMode) => { setStyleMode(next); if (!scenesForStyle(next).some(scene => scene.id === scenery))
        chooseScenery('aurora'); };
    const availableScenes = scenesForStyle(styleMode);
    const scene = availableScenes.find(s => s.id === scenery) ?? availableScenes[0];
    const appearance = <View style={{ gap: 12 }}>
    <Copy style={styles.label}>Flight deck style</Copy>
    <View style={styles.wrap}>
    <Choice label="Cosmic playground" selected={styleMode === 'cosmic'} onPress={() => selectStyle('cosmic')}/>
    <Choice label="Arcade" selected={styleMode === 'neon'} onPress={() => selectStyle('neon')}/><Choice label="Retro" selected={styleMode === 'retro'} onPress={() => selectStyle('retro')}/><Choice label="Realistic" selected={styleMode === 'realistic'} onPress={() => selectStyle('realistic')}/><Choice label="Digital Warfare" selected={styleMode === 'digital'} onPress={() => selectStyle('digital')}/>
    </View>
    <Copy>{styleMode === 'digital' ? 'Digital Warfare: tactical terrain, armored vehicles, radar markings, and five operational landscapes.' : styleMode === 'cosmic' ? 'Cosmic playground: playful sci-fi worlds, lunar frontiers, and volcanic planets.' : styleMode === 'neon' ? 'Arcade: bold illustrated landscapes, chunky outlines, and bright colors.' : styleMode === 'retro' ? 'Retro: chunky shapes, earthy colors, and a classic artillery look.' : 'Realistic: natural landscapes and cinematic planet vistas.'}</Copy>
    <Copy style={styles.label}>Choose your world</Copy>
    <ScrollView key={styleMode} horizontal accessibilityLabel="World carousel" showsHorizontalScrollIndicator directionalLockEnabled nestedScrollEnabled decelerationRate="fast" snapToInterval={worldCardWidth + 12} snapToAlignment="start" contentOffset={{ x: Math.max(0, availableScenes.findIndex(s => s.id === scenery)) * (worldCardWidth + 12), y: 0 }} style={{ flexGrow: 0, width: '100%' }} contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>{availableScenes.map(s => <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={s.name} accessibilityState={{ selected: scenery === s.id }} {...(Platform.OS === 'web' ? { 'aria-pressed': scenery === s.id } : {})} onPress={() => chooseScenery(s.id)} style={{ width: worldCardWidth, flexShrink: 0, borderWidth: 2, borderColor: scenery === s.id ? theme.colors.primary : theme.colors.border, borderRadius: 12, overflow: 'hidden', backgroundColor: theme.colors.surfaceRaised }}>
        <Image source={{ uri: sceneryUrl(s.id, styleMode) }} accessible={false} style={{ width: '100%', aspectRatio: 16 / 9 }} resizeMode="cover"/>
        <Copy style={{ fontWeight: '700', padding: 10 }}>{s.name}</Copy>
        </Pressable>)}</ScrollView>
    <Copy>{scene.description}. Choose from {availableScenes.length} landscapes for this style.</Copy>
    </View>;
    const battleActions = game && !help && !settings ? <View style={[styles.row,game.phase==='over'&&landscapeControls?{flexDirection:'column',alignItems:'stretch'}:null]}>{game.phase === 'over' ? <>
            {!game.matchOver ? <View style={{ flex: landscapeControls ? undefined : 1 }}>
            <RoundAction title="Next round" onPress={() => { cancel(); const next = nextArtilleryRound({...game,scene:{...game.scene,alienFormations:SPACE_SCENES.includes(scenery)}}); latest.current = next; setGame(next); setMessage('A fresh landscape. A new chance.'); }}/>
            </View> : null}
            <View style={{ flex: landscapeControls ? undefined : 1 }}><RoundAction title="New match" onPress={setup}/></View>
            </> : <>
            <View style={{ flex: 1 }}>
            <FireButton digital={styleMode==='digital'} onPress={() => { feedbackRef.current.unlock(); if (weapon === 'hellfire') armHellfire(); else if(weapon==='guided')guided.begin(); else fire({ angle, power, weapon }); }} disabled={!canFire} reducedMotion={reducedMotion}/>
            </View>

            </>}</View> : undefined;
    const battleIndicators = game ? <Copy testID="battle-indicators" accessibilityLabel={`Round ${game.round}${game.rules.practice ? ', Practice mode' : ''}`} style={{ fontSize: landscapeControls ? 10 : 12, lineHeight: landscapeControls ? 14 : 18 }}>{game.rules.practice ? landscapeControls ? 'P · ' : 'Practice · ' : ''}R{game.round}</Copy> : null;
    const landscapeNotice = current?.empTurns ? `EMP · ${current.empTurns} turns` : weapon === 'guided' ? 'Move pointer to steer' : weapon === 'hellfire' ? launchCountdown !== undefined ? `Launch in ${launchCountdown}` : hellfireArmed ? 'Tap target to fire' : 'FIRE to launch' : weapon === 'airstrike' ? 'Random strike' : '';
    const battlefieldStatus = game && landscapeControls ? <View pointerEvents="none" testID="battlefield-status" style={{position:'absolute',top:7,alignSelf:'center',maxWidth:'68%',paddingHorizontal:10,paddingVertical:3,borderRadius:8,backgroundColor:'#07121DDB',borderWidth:1,borderColor:activePlayerColor,zIndex:1}}><Copy numberOfLines={1} accessibilityLabel={`${game.rules.practice?'Practice mode, ':''}round ${game.round}, ${ARTILLERY_WEAPONS[weapon].name} selected`} style={{fontSize:12,lineHeight:16,fontWeight:'800',color:'#FFFFFF',textAlign:'center'}}>{game.rules.practice?'P · ':''}R{game.round} · {ARTILLERY_WEAPONS[weapon].name}</Copy></View> : null;
    const battleHud = game ? landscapeControls ? <View style={{ gap: 0 }}>
        <Copy numberOfLines={1} style={{ fontSize: 12, lineHeight: 16, fontWeight: '700' }}>{game.phase === 'over' ? 'Round complete' : `${current?.name} · ${animating ? 'in flight' : `HP ${current?.hp}`}`}</Copy>
        <View style={{ height: 14 }}>
            {landscapeNotice ? <Copy numberOfLines={1} accessibilityLiveRegion="polite" style={{ fontSize: 10, lineHeight: 14, fontWeight: '700', color: current?.empTurns ? '#092238' : theme.colors.text, backgroundColor: current?.empTurns ? '#69E6FF' : 'transparent' }}>{landscapeNotice}</Copy> : <View style={{ flexDirection: 'row', gap: 4 }}><Copy style={{ width: 44, fontSize: 11, lineHeight: 14 }}>{Math.round(angle)}°</Copy><Copy style={{ width: 44, fontSize: 11, lineHeight: 14 }}>{Math.round(power)}%</Copy></View>}
        </View>
    </View> : <View style={{ flexShrink: 0 }}><View style={{ flexDirection: 'row', alignItems: 'center', height: landscapeControls ? 18 : 28, gap: 4 }}>
        <Copy numberOfLines={1} accessibilityLiveRegion="polite" style={{ flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '700' }}>{game.phase === 'over' ? (game.matchOver ? `${matchWinnerName} wins` : 'Round complete') : `${current?.name} · ${interceptionBlocking?'drone intercepted':animating ? 'in flight' : game.empWindow ? 'extra shot' : `HP ${current?.hp}`}`}</Copy>
        {landscapeControls ? null : battleIndicators}
    </View>{landscapeControls ? battleIndicators : null}<Copy numberOfLines={1} accessibilityLiveRegion="polite" style={{ height: landscapeControls ? 18 : 24, fontSize: landscapeControls ? 11 : 12, lineHeight: landscapeControls ? 16 : 22, paddingHorizontal: 5, borderRadius: 5, backgroundColor: current?.empTurns ? '#69E6FF' : 'transparent', fontWeight: '900', color: current?.empTurns ? '#092238' : theme.colors.primary }}>{current?.empTurns ? `EMP · ${current.empTurns} TURN${current.empTurns === 1 ? '' : 'S'} — air weapons locked` : game.empWindow && !animating ? `EMP ${empRemaining.toFixed(1)}s${launchCountdown !== undefined ? ` · Hellfire in ${launchCountdown}` : hellfireArmed ? ' · Drone armed' : ''}` : weapon === 'guided' ? 'Move pointer to steer' : weapon === 'hellfire' ? launchCountdown !== undefined ? `Hellfire in ${launchCountdown}` : hellfireArmed ? 'Tap target to release missile' : flyoverEnded ? 'Flyover ended · FIRE for another pass' : 'Press FIRE to start the flyover' : game.airstrike.unlocked && (current?.ammo.airstrike??0)>0 ? 'Airstrike ready' : landscapeControls ? `${ARTILLERY_WEAPONS[weapon].name} · ${Math.round(angle)}° · ${Math.round(power)}%` : ' '}</Copy></View> : null;
    const targetRevision = game?.revision;
    const markHellfire = (target: { x: number; y: number }) => {
        if (pendingLaunch.current?.phase !== 'armed') return;
        const state = latest.current;
        if (!state || !active || !inputMode.current.active || inputMode.current.weapon !== 'hellfire' || weapon !== 'hellfire' || locked.current || state.revision !== targetRevision || state.phase !== 'aim' || !state.tanks[state.current].human || state.empWindow && gameClock.now() >= state.empWindow.deadline || !hasArtilleryWeapon(state, 'hellfire')) return;
        targetRef.current = { ...target };
        setHellfireTarget({ ...target });
        if (pendingLaunch.current?.phase === 'armed') releaseHellfire();
    };
    const battlefield = game ? <View style={{ width: landscapeBoardWidth, height: landscapeBoardWidth * 560 / 1000, alignSelf: 'center' }}>
        <ArtilleryBoard guided={guidedView} onGuidance={!paused&&weapon==='guided'&&current?.human?guided.steer:undefined} droneDirection={(droneLaunchState.current?.tanks[droneLaunchState.current.current].x ?? 0) < 500 ? 1 : -1} shieldFailure={{ ids: shieldBreakNotice, progress: shieldFade }} viewControlsOffset={{ top: 8 - (arenaSize.height - landscapeBoardWidth * 560 / 1000) / 2, left: 8 - (arenaSize.width - landscapeBoardWidth) / 2 }} state={game} empStatus={game.tanks.some(t => t.empTurns > 0 && t.hp > 0) ? { disabledIds: game.tanks.filter(t => t.empTurns > 0 && t.hp > 0).map(t => t.id), remainingTurns: Math.max(...game.tanks.map(t => t.empTurns)) } : undefined} onTankDoubleTap={requestShield} selectedWeapon={weapon} targeting={hellfireArmed && droneActive && !interceptionBlocking} extendedGuide={practice} drone={drone} airDefenseIntercept={airDefenseIntercept} target={hellfireTarget} countdown={launchCountdown} onTarget={markHellfire} angle={angle} power={power} shot={shot} progress={progress} styleMode={styleMode} scenery={scenery} onAim={(a, p) => {
            if (aimEnabled) {
                rememberAim({ angle: Math.round(a), power: Math.round(p) });
            }
        }} disabled={!active} reducedMotion={reducedMotion} backdropUrl={sceneryUrl(scenery, styleMode)}/><View pointerEvents="none" style={{ position: 'absolute', right: 0, top: 0 }}><Windsock wind={game.wind} maxWind={game.scene.wind} reducedMotion={reducedMotion} compact={compact}/></View>{game.phase === 'over' ? <View style={styles.result}>
            <Copy style={{ color: '#FFFFFF', fontSize: 16, lineHeight: 21, fontWeight: '800' }}>{game.matchOver ? `${matchWinnerName} wins the match!` : game.teamMode ? (game.winningTeam === null ? 'A cosmic draw!' : `${TEAM_NAMES[game.winningTeam]} wins!`) : (game.winner === null ? 'A cosmic draw!' : `${game.tanks[game.winner]?.name ?? 'Tank'} wins!`)}</Copy>
            {game.roundEndReason ? <Copy style={{ color: '#FFE3A2', fontSize: 13, lineHeight: 18, textAlign: 'center', fontWeight: '700' }}>{game.roundEndReason}</Copy> : null}<Copy style={{ color: '#D8E6F0' }}>{game.matchOver ? `Final score · ${finalScore}` : 'Another landscape awaits.'}</Copy>
            </View> : null}</View> : null;
    const tankStatus = game ? <View style={styles.wrap}>{game.tanks.map((tank, i) => <View key={tank.id} style={[styles.tankCard, { flex: 1, minWidth: compact ? 105 : width < 450 ? 135 : 150, borderColor: game.current === i ? (game.teamMode ? TEAM_COLORS[tank.team] : COLORS[i]) : theme.colors.border, backgroundColor: theme.colors.surfaceRaised, opacity: tank.hp <= 0 ? .55 : 1 }]}>
            <Copy numberOfLines={1} style={{ fontWeight: '700' }}>{tank.name} {tank.hp <= 0 ? '· out' : ''}</Copy>{game.teamMode ? <Copy style={{ fontSize: 14, fontWeight: '700' }}>{TEAM_NAMES[tank.team]}</Copy> : null}<View accessibilityLabel={`${tank.name}: ${tank.hp} health`} style={{ height: 5, backgroundColor: theme.colors.border, borderRadius: 3, overflow: 'hidden' }}>
            <View style={{ height: 5, width: `${Math.max(0, Math.min(100, tank.hp / ARTILLERY_START_HEALTH * 100))}%`, backgroundColor: game.teamMode ? TEAM_COLORS[tank.team] : COLORS[i] }}/>
            </View>
            {tank.empTurns > 0 ? <Copy style={{ fontSize: 14, fontWeight: '900', color: '#092238', backgroundColor: '#69E6FF', padding: 5, borderRadius: 5 }}>EMP · {tank.empTurns} TURN LEFT</Copy> : null}<Copy style={{ fontSize: 14 }}>{tank.hp}/{ARTILLERY_START_HEALTH} HP · {Math.round(tank.fuel)} fuel{tank.shield ? ` · shield ${tank.shield}/50 · ${tank.shieldTurns} turns` : ''} · {tank.wins} wins</Copy>
            </View>)}</View> : null;
    const shotMessage = game ? <Copy accessibilityLiveRegion="polite" style={{ fontSize: 14 }}>{animating ? 'Shot in flight…' : !current?.human && game.phase === 'aim' ? `${current?.name} is aiming…` : message}</Copy> : null;
    // A sibling of the board: adjusting controls never reaches canvas pan/aim gestures.
    const arenaToolbar=game?<View testID="battle-toolbar" style={{height:game.rules.turnSeconds?40:28,flexDirection:'row',alignItems:'center',gap:8,marginBottom:4}}>{game.phase !== 'over' && game.rules.turnSeconds>0 ? <View testID="turn-countdown" style={{flexDirection:'row',alignItems:'center',gap:8,paddingRight:game.rules.turnSeconds?10:0,borderRadius:8,backgroundColor:'#101A27DD'}}><Pressable accessibilityRole="button" accessibilityLabel={paused?'Resume game':'Pause game'} onPress={togglePause} hitSlop={4} style={{width:36,height:36,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#7193a5',borderRadius:7,backgroundColor:paused?'#75e6ff':'#102538'}}>{paused?<View style={{width:0,height:0,borderTopWidth:7,borderBottomWidth:7,borderLeftWidth:10,borderTopColor:'transparent',borderBottomColor:'transparent',borderLeftColor:'#082338',marginLeft:3}}/>:<View style={{flexDirection:'row',gap:4}}><View style={{width:3,height:14,backgroundColor:'#e7f8ff',borderRadius:1}}/><View style={{width:3,height:14,backgroundColor:'#e7f8ff',borderRadius:1}}/></View>}</Pressable>{game.rules.turnSeconds>0?<Copy accessibilityLabel={`${turnRemaining} seconds remaining in turn`} style={{color:turnRemaining<=5?'#FFB493':'#FFFFFF',fontSize:32,lineHeight:40,fontWeight:'900',fontVariant:['tabular-nums']}}>{turnRemaining}s</Copy>:null}</View>:null}<View pointerEvents="none" style={{flex:1,minWidth:0}}><BattleScoreboard current={game.current} entries={game.tanks.map(tank=>({id:tank.id,name:tank.name,score:tank.score??0,color:game.teamMode?TEAM_COLORS[tank.team]:COLORS[tank.id%COLORS.length]}))}/></View></View>:null;
    const aimOverlay = game && game.phase === 'aim' && aimExpanded && weapon !== 'hellfire' && weapon !== 'airstrike' && weapon !== 'guided' ? <DraggableAimPanel initialPosition={aimPanelPosition} onPositionChange={setAimPanelPosition} bounds={aimBounds} compact={compact} color={activePlayerColor}>
        {compact ? <><VerticalRange trackHeight={height < 400 ? 88 : 112} label="Angle" value={angle} min={5} max={175} unit="°" onChange={setHumanAngle} disabled={!aimEnabled} onInteractionChange={setControlDragging}/><VerticalRange trackHeight={height < 400 ? 88 : 112} label="Power" value={power} min={10} max={100} unit="%" onChange={setHumanPower} disabled={!aimEnabled} onInteractionChange={setControlDragging}/></> : <><Dial dense onInteractionChange={setControlDragging} label="Angle" value={angle} min={5} max={175} onChange={setHumanAngle} disabled={!aimEnabled}/><Dial dense onInteractionChange={setControlDragging} label="Power" value={power} min={10} max={100} onChange={setHumanPower} disabled={!aimEnabled}/></>}
    </DraggableAimPanel> : null;
    const aimButton = <Pressable accessibilityRole="button" accessibilityLabel={aimExpanded ? 'Hide aim controls' : 'Show aim controls'} accessibilityState={{ expanded: aimExpanded, disabled: weapon === 'hellfire' || weapon === 'airstrike' || weapon === 'guided' }} disabled={weapon === 'hellfire' || weapon === 'airstrike' || weapon === 'guided'} onPress={() => setAimExpanded(value => !value)} style={{ width: 44, height: 44, borderRadius: 8, borderWidth: 1, borderColor: activePlayerColor, backgroundColor: activePlayerColor, alignItems: 'center', justifyContent: 'center', opacity: 1 }}><Copy style={{ fontSize: 13, fontWeight: '700', color: activePlayerInk }}>Aim</Copy></Pressable>;
    const battleControls = game && game.phase !== 'over' ? landscapeControls ? <View style={{ gap: 2, flexShrink: 0 }}>
        <View style={{ flexDirection: 'row', gap: 4 }}><Copy style={{ width: 44, fontSize: 10, lineHeight: 14 }}>Fuel {Math.round(current?.fuel ?? 0)}</Copy><Copy style={{ width: 44, fontSize: 10, lineHeight: 14 }}>Move {Math.max(0, 40 - game.movementUsed)}</Copy></View>
        <View style={{ flexDirection: 'row', gap: 4 }}>{payloadButton}{aimButton}</View>
        <View>{movementControls}</View>
        <View>{defenseButton}</View>
        <View style={{ width: 92 }}>{battleActions}</View>
    </View> : <View style={{ gap: 4, flexShrink: 0 }}>


        <View><Copy numberOfLines={1} style={{ height: 18, fontSize: 12, lineHeight: 18 }}>{ARTILLERY_WEAPONS[weapon].name} · {weapon !== 'hellfire' && weapon !== 'airstrike' && weapon !== 'guided' ? `${Math.round(angle)}° · ${Math.round(power)}% · ` : ''}Fuel {Math.round(current?.fuel ?? 0)} · Move {Math.max(0, 40 - game.movementUsed)} left</Copy><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}><View style={{ flexDirection: 'row', gap: 4, flexShrink: 0 }}>{payloadButton}{aimButton}{defenseButton}</View>{movementControls}<View style={{ flex: 1, minWidth: 56, maxWidth: compact ? undefined : 120 }}>{battleActions}</View></View></View>
    </View> : <View style={{ flexShrink: 0 }}>{battleActions}</View>;
    const payloadDialog = <Modal visible={payloadPickerOpen && !!game && !help && !settings} transparent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={() => setPayloadPickerOpen(false)}><View style={{ flex: 1, padding: 16, backgroundColor: '#081222BB', alignItems: 'center', justifyContent: 'center' }}><View accessibilityViewIsModal {...(Platform.OS === 'web' ? { role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'payload-picker-title' } : {})} style={{ width: '100%', maxWidth: 560, maxHeight: Math.max(180, height - 32), padding: 12, gap: 10, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceRaised }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Copy nativeID="payload-picker-title" accessibilityRole="header" style={{ flex: 1, fontSize: 20, fontWeight: '800' }}>Choose payload</Copy><Button title="Close" onPress={() => setPayloadPickerOpen(false)} variant="ghost" size="sm"/></View><ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 4 }}>{ARTILLERY_WEAPON_ORDER.filter(w=>w!=='watermelon'||!!game&&hasArtilleryWeapon(game,w)).map(w => {
        const selected = weapon === w, unavailable = !active || interceptionRunning || !game || !hasArtilleryWeapon(game, w), color = selected ? activePlayerInk : theme.colors.text;
        return <Pressable key={w} accessibilityRole="button" accessibilityLabel={payloadLabel(w)} accessibilityState={{ selected, disabled: unavailable }} {...(Platform.OS === 'web' ? { 'aria-pressed': selected } : {})} disabled={unavailable} onPress={() => selectPayload(w)} style={{ flexBasis: width >= 600 ? '30%' : '46%', flexGrow: 1, minHeight: 84, padding: 8, borderRadius: 10, borderWidth: 1, borderColor: selected ? activePlayerColor : theme.colors.border, backgroundColor: selected ? activePlayerColor : theme.colors.surface, alignItems: 'center', justifyContent: 'center', gap: 6, opacity: unavailable ? .45 : 1 }}><PayloadIcon weapon={w} color={color}/><Copy style={{ color, fontSize: 13, lineHeight: 18, fontWeight: '700', textAlign: 'center' }}>{ARTILLERY_WEAPONS[w].name}</Copy>{ammoBadge(w, selected)}</Pressable>;
    })}</ScrollView></View></View></Modal>;
    const defenseDialog = <Modal visible={!!defenseRequest} transparent animationType={reducedMotion?'none':'fade'} onRequestClose={()=>setDefenseRequest(null)}>
        <View style={{flex:1,padding:16,backgroundColor:'#081222BB',alignItems:'center',justifyContent:'center'}}>
            <View accessibilityViewIsModal {...(Platform.OS==='web'?{role:'dialog','aria-modal':true,'aria-labelledby':'defenses-title'}:{})} style={{width:'100%',maxWidth:520,maxHeight:Math.max(180,height-32),padding:12,gap:10,borderRadius:16,borderWidth:1,borderColor:theme.colors.border,backgroundColor:theme.colors.surfaceRaised}}>
                <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Copy nativeID="defenses-title" accessibilityRole="header" style={{flex:1,fontSize:20,fontWeight:'800'}}>Defenses</Copy><Button title="Close" onPress={()=>setDefenseRequest(null)} variant="ghost" size="sm"/></View>
                <Copy style={{fontSize:12,lineHeight:17}}>Keyboard shortcuts activate a defense without opening this menu.</Copy>
                <ScrollView contentContainerStyle={{flexDirection:'row',flexWrap:'wrap',gap:8,paddingBottom:4}}>
                    {current?.human && ([
                        {kind:'shield' as const,name:'Shield',shortcut:'Shift+1',armed:current.shield>0,charges:current.shieldCharges,status:current.shield>0?`${current.shield}/50 energy · ${current.shieldTurns} turns`:'Absorbs damage · lasts up to 5 turns'},
                        {kind:'air' as const,name:'Air defense',shortcut:'Shift+2',armed:current.airDefenseTurns>0&&current.airDefenseAmmo>0,charges:current.airDefenseCharges,status:current.airDefenseTurns>0&&current.airDefenseAmmo>0?`${current.airDefenseAmmo}/2 interceptors · ${current.airDefenseTurns} turns`:'Local protection · 2 interceptors · 4 turns'},
                        {kind:'crab' as const,name:'Crab walk',shortcut:'Shift+3',armed:current.crabWalkArmed,charges:current.crabWalkCharges,status:current.crabWalkArmed?'Armed · one automatic dodge':'One automatic dodge · up to 40 units'},
                    ]).map(item=>{
                        const unlimited=!!game?.rules.practice&&item.kind==='air';
                        const disabled=item.armed||(!unlimited&&item.charges<=0);
                        return <Pressable key={item.kind} accessibilityRole="button" accessibilityLabel={`${item.name}, ${item.shortcut}`} accessibilityHint={`${item.status}. ${unlimited?'Unlimited charges':`${item.charges} charge remaining`}`} accessibilityState={{disabled}} disabled={disabled} onPress={()=>chooseDefense(item.kind)} style={{flexBasis:width>=500?'30%':'46%',flexGrow:1,minHeight:112,padding:10,gap:6,borderWidth:1,borderRadius:12,borderColor:activePlayerColor,backgroundColor:item.armed?activePlayerColor+'22':theme.colors.surface,opacity:disabled&&!item.armed?.5:1}}><Copy style={{fontSize:16,fontWeight:'800',color:theme.colors.text}}>{item.name}</Copy><Copy style={{fontSize:12,lineHeight:16,fontWeight:'800',color:activePlayerColor}}>{item.shortcut}</Copy><Copy style={{fontSize:13,lineHeight:18}}>{item.status}</Copy><Copy style={{fontSize:13,fontWeight:'700'}}>{unlimited?'Unlimited':`${item.charges} charge`}</Copy></Pressable>;
                    })}
                </ScrollView>
            </View>
        </View>
    </Modal>;
    const shieldDialog = <Modal visible={!!shieldRequest} transparent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={() => setShieldRequest(null)}><View style={{ flex: 1, backgroundColor: '#081222BB', padding: 20, alignItems: 'center', justifyContent: 'center' }}><View accessibilityViewIsModal {...(Platform.OS === 'web' ? { role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'shield-confirm-title' } : {})} style={{ width: '100%', maxWidth: 380, padding: 20, gap: 16, borderRadius: 18, borderWidth: 2, borderColor: theme.colors.primary, backgroundColor: theme.colors.surfaceRaised }}><Copy nativeID="shield-confirm-title" accessibilityRole="header" style={{ fontSize: 24, lineHeight: 30, fontWeight: '800' }}>SHIELDS UP??</Copy><Copy>Raise this tank's one-use shield? It loses 10 energy per completed turn, lasts at most five turns, absorbs ordinary damage, and blocks EMP. Your aim stays unchanged.</Copy>{game?.empWindow ? <Copy>The EMP extra-shot countdown keeps running.</Copy> : null}<Button title="Raise shields" onPress={confirmShield}/><Button title="Cancel" onPress={() => setShieldRequest(null)} variant="secondary"/></View></View></Modal>;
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
            }} variant="ghost" size="sm"/>} >{shieldDialog}{defenseDialog}{payloadDialog}
 {help ? <ScrollView key="help" scrollEnabled={!controlDragging} contentContainerStyle={styles.page}>
        <Copy style={styles.heading}>Make a little impact.</Copy>
        <Copy>Last team standing wins in Teams; last tank standing wins in Free-for-all. At 80 turns, the side with more total health wins; tied health is a draw. Take turns, carve craters, and use the landscape to your advantage.</Copy>{[
                ['1 · Aim your arc', 'Drag anywhere on the battlefield, or adjust Angle and Power. 0° points right, 90° points straight up, and 180° points left. Controls allow 5–175°. More power sends your shot farther. Each tank remembers its angle and power. Returning turns and successful movement make small settling adjustments; blocked moves, shields, and menus leave your aim unchanged.'],
                ['2 · Read the wind', 'The windsock shows the direction and strength of the breeze. Wind holds steady for two to four completed turns before changing, and stays fixed while you aim or fire. Your aim guide is a starting direction, so watch each shot and adjust.'],
                ['Match scores', 'The compact scoreboard sits above the battlefield beside Pause and the timer. Earn one point per enemy health point damaged and lose one point per damage to houses only. Other obstacle types carry no penalty. Ground-fired payloads earn an extra 10% per 200 units of horizontal range, smoothly scaled up to 50%. Airstrike, Hellfire, Guided Missile, and the falling moon receive no distance bonus. House penalties are not multiplied. Shields, self-damage, and friendly damage earn no points. Scores carry across rounds; a new match starts at zero. Survival still decides the round winner.'],
                ['3 · Choose your impact', 'Standard shells are unlimited. Burst spreads three shots; Ricochet bounces once or twice off terrain and any obstacle surface, losing speed; direct tank and shield hits detonate immediately; Quake sends a ground shock through tanks and cover within 150 units while leaving a smaller 45-unit crater at impact. Quake also disturbs aim and power: closer shocks and greater damage cause larger adjustments; Heavy hits harder; EMP deals damage and disrupts air weapons and guided missiles without digging terrain or breaking cover. Active shields block EMP damage and disable effects entirely. An unshielded enemy hit by EMP loses Airstrike, Hellfire and Guided Missile for its next two turns. Electrical currents persist around the tank and its badge counts down remaining turns; normal payloads and movement still work. Shields block both EMP damage and disruption. Each tank gets one airstrike per round after a late shared unlock. The first burst sweeps broadly across the battlefield; the second lands in a separate, tighter area. It does not use angle or power. Another tank using its airstrike does not spend yours. Bunker Buster drills deep at a slight angle through cover and soil before a visible underground blast; Shell Shock splits overhead into five falling bomblets. Hellfire uses timed release: select it and press FIRE for the local 3–2–1 countdown above your tank. The drone then flies in from your side of the battlefield. When the drone has cleared cover, click or tap once to launch at that point. The themed target cursor appears during the flyover. No preliminary target mark is needed. It dives toward the clicked point with limited steering, then commits to its path: early releases can hit cover and late releases can miss. Guided Missile has two rounds: it rises from the tank, counts down locally, then follows your pointer or touch drag with gradual turns. EMP disables it. Grenade has three rounds and a five-second fuse, with a lighter 28-damage compact blast. Air defense has one activation per round with two interceptor missiles and secretly protects you and nearby teammates within 240 units for four completed turns, activated from Defenses without ending your turn. Crab walk has one charge per round: arm it for one automatic dodge when an incoming impact threatens within 90 units. It moves up to 40 units using fuel, and cover, craters, and slopes can block escape. Crab walk is limited to one use per round, including Practice mode. Shield also has one charge per round in all modes. Practice mode allows unlimited Air defense activations. If the drone enters a protected local area, one interceptor is spent and hits it after 2.4 seconds and it falls into destructible wreckage. Release Hellfire before interception or lose the missile and your turn. A Hellfire missile already released continues to its target. Air Defense also warns before launching at Guided Missiles in its local area. After a brief warning, the interceptor keeps flying and pursues with limited turning ability. Steer to evade it: only actual contact destroys your missile, and a missed interceptor eventually runs out of fuel. Each launched interceptor uses one of the two rounds, even if the missile lands first. Direct missile impacts drain full missile damage from shield energy; any excess damages the tank. Airstrikes show brief impact warnings but are not intercepted by Air Defense. An intercepted guided missile loses its ammo and turn without causing blast damage. Menus pause the interception. Ammo is normally spent on release; an intercepted unreleased drone also costs its Hellfire. The drone continues until it exits. Toggle Hellfire off or change payload to disarm. If the pass ends unused, press FIRE for another countdown. The ordinary turn timer pauses during the countdown but resumes during the flyover. In Practice mode every payload is unlimited and Airstrike is available from the start. Normal special ammo refills each round. Check the counts beside each weapon.'],
                ['4 · Protect your crew', 'Tanks start each round with 150 HP. Use the Shield button by movement, or double-tap your active tank, then confirm SHIELDS UP?? before firing. It loses 10 energy each completed turn in addition to damage taken, lasting at most five turns, and completely blocks EMP; it expires sooner if its energy is depleted. The shield flickers out when it expires or breaks. Terrain can still collapse beneath you. Falling into a crater can hurt.'],
                ['5 · Keep the match moving', 'At turn 80, the team with the most total health wins (or the healthiest tank in Free-for-all). A tie is a draw. Next round creates fresh terrain and keeps your win totals.'],
                ['Build your battlefield', 'Scene generator controls hills, roughness, and maximum wind. Trees, mountain outcrops, buildings, eight smaller house styles, boulders, and rocks provide destructible cover matched to your world. The exact terrain and cover placement are a surprise, revealed when the match launches. Each launch and next round makes fresh terrain with your chosen settings.'],
                ['Team up', 'Choose Teal or Orange for every tank, including bots. Allies can cooperate against another team. Three tanks make a 2-versus-1 match. Shots do not damage teammates, but you can still hurt yourself; falls remain dangerous.'],
                ['Move with care', 'Move up to 40 units per turn in 20-unit steps, using fuel. Every tank gets 100 fuel per round. Craters, cover, and steep slopes can block a move. Movement does not reset the turn timer.'],
                ['Set the pace', 'Choose unlimited rounds or best of 3, 5, or 7. Timed turns pass automatically when time runs out, without consuming ammo. The practice aim guide extends the approximate opening arc without revealing an exact trajectory or impact; sound and haptics are separate optional settings.'],
                ['Bring the whole couch', 'Choose 2–4 tanks and up to four humans. Pass the device when the active name changes. Bots take their own turns. Settings and this guide pause bot decisions.'],
            ].map(([title, body]) => <View key={title} style={{ gap: 6 }}>
            <Copy style={styles.label}>{title}</Copy>
            <Copy>{body}</Copy>
            </View>)}<Button title="Ready to roll" onPress={() => setHelp(false)}/>
        </ScrollView> : settings ? <ScrollView key="settings" scrollEnabled={!controlDragging} contentContainerStyle={styles.page}>
        <Copy style={styles.heading}>{styleMode==='digital'?'Field configuration':'Your corner of the cosmos'}</Copy>{shotMessage}{tankStatus}<Copy style={styles.label}>{ARTILLERY_WEAPONS[weapon].name}</Copy><Copy>{ARTILLERY_WEAPONS[weapon].description}</Copy>
        <Copy>World changes keep terrain and obstacle positions, while adapting cover shapes to the setting. Choose new setup to change match rules or use the scene generator again.</Copy>{preferences}{appearance}<Copy style={styles.label}>Bot difficulty</Copy>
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
            <Copy style={styles.label}>Tank {i + 1} · {i < humans ? 'Human' : 'Bot'}</Copy>{i < humans ? <TextInput accessibilityLabel={`Player ${i + 1} name`} value={names[i]} onChangeText={text => setNames(old => old.map((n, j) => j === i ? text : n))} maxLength={20} style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceRaised }]}/> : <View style={{height:48,justifyContent:'center'}}><Copy numberOfLines={1}>{name}</Copy></View>}<TankAppearancePicker selected={tankDesigns[i]} onSelect={design=>setTankDesigns(old=>old.map((value,index)=>index===i?design:value))} playerLabel={name} color={COLORS[i]} styleMode={styleMode}/>{teamMode ? <View style={styles.wrap}>{TEAM_NAMES.map((label, team) => <Choice key={label} label={label} selected={teams[i] === team} onPress={() => setTeams(old => old.map((t, j) => j === i ? team : t))}/>)}</View> : null}</View>)}</View>{!teamValid ? <Copy accessibilityLiveRegion="polite" style={{ color: theme.colors.error }}>Each team needs at least one tank.</Copy> : null}{humans < players ? <View style={styles.setupGrid}><SetupCell>
            <Copy style={styles.label}>Bot difficulty</Copy>
            <View style={styles.wrap}>{(['easy', 'normal', 'hard'] as const).map(d => <Choice key={d} label={d[0].toUpperCase() + d.slice(1)} selected={difficulty === d} onPress={() => setDifficulty(d)}/>)}</View>
            </SetupCell></View> : null}{matchRules}{preferences}{appearance}<View style={{ gap: 8, paddingTop: 4 }}>
        <Copy style={styles.heading}>Scene generator</Copy>
        <Copy>Choose the character of your battlefield. Its exact layout stays hidden until launch. Include {ARTILLERY_MIN_OBSTACLES}–{ARTILLERY_MAX_OBSTACLES} trees, outcrops, buildings, eight smaller house styles, boulders, and rocks for destructible cover. Trees count toward the obstacle total, alongside the other cover types. Planetary worlds replace all Earth structures with alien crystal growths, spires, and mineral formations.</Copy>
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
        <View onLayout={event=>{const {width,height}=event.nativeEvent.layout;setAimBounds(old=>old.width===width&&old.height===height?old:{width,height});}} style={{ flex: 1, minHeight: 0, minWidth: 0, position:'relative' }}>{compact ? null : battleHud}{arenaToolbar}<View onLayout={event => { const { width: nextWidth, height: nextHeight } = event.nativeEvent.layout; setArenaSize(old => old.width === nextWidth && old.height === nextHeight ? old : { width: nextWidth, height: nextHeight }); }} style={{ flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#101A27', borderRadius: 12, overflow: 'hidden' }}>{battlefield}{battlefieldStatus}{paused?<View pointerEvents="none" style={{position:'absolute',top:'42%',alignSelf:'center',paddingHorizontal:18,paddingVertical:10,borderRadius:8,backgroundColor:'#07121DEB',borderWidth:1,borderColor:'#7193a5'}}><Copy accessibilityLiveRegion="polite" style={{color:'#FFFFFF',fontSize:20,fontWeight:'900',letterSpacing:2}}>PAUSED</Copy></View>:null}</View>{aimOverlay}</View>
        <View style={{ width: compact ? railWidth : '100%', justifyContent: 'center', flexShrink: 0, zIndex: 2 }}>{compact ? battleHud : null}{battleControls}</View>
        </View>}
 </GameShell>;
}
const styles = StyleSheet.create({ setupGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'stretch' }, page: { paddingVertical: 16, gap: 18, paddingBottom: 24 }, row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, label: { fontSize: 16, fontWeight: '700' }, heading: { fontSize: 28, lineHeight: 35, fontWeight: '800' }, hero: { padding: 24, borderRadius: 22, gap: 16 }, choice: { minHeight: 44, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 2, borderRadius: 12, justifyContent: 'center', alignItems: 'center' }, input: { fontFamily: 'Inter', fontSize: 16, minHeight: 48, padding: 12, borderWidth: 1, borderRadius: 10 }, tankCard: { padding: 9, borderWidth: 2, borderRadius: 12, gap: 5 }, result: { position: 'absolute', left: 8, right: 8, top: '15%', padding: 8, backgroundColor: '#101D35F2', borderColor: '#73E8D0', borderWidth: 2, borderRadius: 18, alignItems: 'center', gap: 8 } });
