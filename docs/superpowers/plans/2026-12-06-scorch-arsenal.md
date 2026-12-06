# Scorch expanded arsenal implementation plan

Goal: Add Bunker Buster, Shell Shock and drone-launched Hellfire, approximate guides, taller buildings, shield and defeat icons. Preserve all current tactics and offline support. Work on master as previously requested; no commit/push. The user requested implementation and previously opted out of mockups/approval loops.

Architecture: existing deterministic engine owns collision/damage and flight paths; board renders paths; screen owns drone presentation time and launch intent. No dependencies/assets required. Extend canvas/native artwork in each scene style.

Contracts (coordinate changes through root):
- Weapon IDs bunker, shellshock, hellfire, plus all existing weapons. Ammo 2,2,1 per tank/round. Bunker radius48 damage48; Shell Shock 5 child blasts radius17 damage14 each; Hellfire radius30 damage46. Existing Drill remains.
- ArtilleryAim optional target?: ArtilleryPoint, droneOrigin?: ArtilleryPoint. Required finite in-world target for Hellfire; origin optional defaults to getArtilleryDronePosition(state,0); origin finite x40..960,y30..100. UI passes current drone position when firing.
- getArtilleryDronePosition(state, elapsedSeconds): ArtilleryPoint, triangular traversal x70..930, y60, ~12s cycle, deterministic seed-based phase. Reduced motion holds elapsed0.
- Hellfire: launch .2s without steering, guidance .2..1.0s at max100deg/sec and total70deg correction budget, then locked heading with mild gravity. Snapshot target; no homing/reacquisition. Physical collisions throughout; missiles can miss/offscreen. Flight uses small fixed timestep. AI uses valid target/origin and ammo.
- Shot optional droneOrigin, target, guidanceEndIndex (path index), splitPoint, splitIndex, burrowStart. Shellshock path parent then paths full parent+children for shared renderer; burst at descending overhead point (about80 above ground) or apex if low shot; cover can intercept parent before split; child collision real. Bunker drills vertically up to85 into soil or through struck cover then modest underground blast; direct tank collision detonates. Avoid offworld terrain.
- Board props selectedWeapon?: engine weapon union; extendedGuide?:boolean; drone?:point; onTarget?:(point)=>void. Keep existing practiceShot prop for compatibility but NEVER render exact practice paths/explosion/bounce markers. Opening guide dots 7 normal /11 extended, fading, same launch model; hide all guides for airstrike/hellfire even without practiceShot. Screen removes traceShot practice calculation and passes extendedGuide.
- Screen shows drone only for Hellfire selection; 50ms presentation update while active, frozen in menus/modal, reset on selection/turn; callback reads latest drone origin. A deliberate battlefield tap/click fires immediately at clicked target; drag cancels. Doubletap active tank stays shield action. Accessible enemy-target buttons provide alternative. Disable ordinary FIRE/angle/power while Hellfire selected, explain tap to launch.
- Drone remains at shot.droneOrigin during firing. Draw banked missile with launch then curved limited-steering path; discrete tracking/committed visual helpful but not required. Shellshock overhead pop then falling bomblets, bunker visible boring/dust/underground blast.
- Shield decorative icon with stable accessible name. Dead board icon skull and crossbones; status text out remains accessible.
- Building maximum height240 (was140), baseheight120 (was70), clamp top within scene after grounding. Preserve packing/spawn corridors and other obstacle limits.

Tasks:
1 Engine+AI: failing behavioral tests first; ammo, validation, traces/collisions, guidance commitment, taller buildings. Existing unit suite must pass, update intended changed height constraints only.
2 Board: extend types/web/native, drawing/gestures/guide. Syntax/typecheck and browser screenshot checks.
3 Screen+icons: targeted Hellfire input mode, drone lifecycle, accessible targeting, guide copy, payload icons, shield icon; preserve shield/EMP/timer safeguards.
4 Integrate and review all contracts; unit/typecheck/build, phone and landscape visual tests, tap/drag/stale input tests, final preview on4202.

Review focus: invalid/missing/NaN targeting; offworld flight; one use and stale turns; shield doubletap must never fire; guide suppression under every state; parent cover hits cannot spawn underground rain; guidance is bounded then truly locked; tall building bases stay collision-aligned.

Implementation rulings from follow-up requests:
- Main gameplay fits the viewport without vertical scrolling; portrait aiming horizontal, landscape vertical. Crew/settings remain optional panels. Payload selection remains horizontally scrollable.
- Remove exact setup preview/seed entry and choose a fresh seed at each launch. General generator options remain; only terrain and cover placement are promised as surprises.
- Replace all four Arcade backgrounds with bold cel-shaded cabinet-game art and remove Arcade-only scanline/grid/glow overlays. Cosmic remains atmospheric. Built-in imagegen prompts at assets/artillery/source/arcade-v2-prompts.json.

Final verification (2026-12-06):
- Integrated typecheck passed. 261 engine/unit tests plus 3 nested aim-memory tests passed; 66 asset checks passed.
- Independent static review: no blocking correctness findings. Bunker penetrates up to85 from first cover contact; the established heightfield model opens craters to the surface.
- Production PWA build f0d59bb4a900, 242 precached files,8.9MB.
- Playwright Chromium:14 viewports320x568 through2560x1080, all main controls in frame, no vertical gameplay scroll, Aim panel expanded/collapsed, hidden setup/seed removal, touch Hellfire launch, drag cancellation, shield doubletap isolation, finite payloads, timed airstrike unlock and one shared use, no console/page errors.
- Visual inspection:4 Arcade scenes and themed cover, moving drone, Hellfire, Shell Shock, Bunker Buster. Physical iPhone/native runtime not tested.
- User chose whole battlefield at once in portrait. Aim controls now collapse by default behind compact toolbar; smaller FIRE and lighter payload controls retain44px touch targets. Full world aspect is preserved.
- Preview confirmed HTTP200 at10.10.0.5:4202/Table-Games/games/crater-clash. No commit/push.
