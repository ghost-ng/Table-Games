# Crater Clash design and implementation plan

An original modern artillery game inspired by Scorched Earth, integrated into the existing offline Expo PWA. Preserve angle/power aiming, wind, deformable hills and turn-based tank survival; use original graphics and code rather than bundling the DOS game. Reference: the original Scorched Earth 1.5 manual, https://www.abandonwaredos.com/docawd.php?idg=1912&sf=scorchedearthmanual.txt&sg=Scorched+Earth&st=manual .

Selected art directions: playful sci-fi and neon arcade, both available across four original generated landscapes. A bright readable HUD and actual interactive game complete the implementation.

## Scope
- Two to four tanks, one to four named humans; remaining seats are local AI.
- Procedural destructible terrain, angle/power controls, drag aiming, wind, animated projectiles and explosions, health and fall damage.
- Unlimited standard shells, limited burst and quake shells; one shield charge per round. Distinct tactical effects without a complex shop.
- Last tank standing wins, simultaneous elimination draws; finite round safeguard. New rounds retain wins while restoring health/ammo.
- Clear how-to-play, reduced-motion support, responsive landscape/portrait, keyboard-accessible controls, reliable Back navigation.
- Everything bundled for offline play. Uses the existing Expo asset loader, declared directly at the same version already bundled by Expo; no new rendering or game libraries.

## Architecture
Pure TypeScript simulation in src/engines/artillery.ts and local AI in src/ai/artillery-ai.ts. Canvas renderer in src/components/games/artillery/ArtilleryBoard.web.tsx; native fallback in ArtilleryBoard.tsx. Game screen app/games/crater-clash.tsx owns setup, input and animation timing. Renderer does not apply rules. React Native controls remain accessible outside the canvas.

## Tasks
- [x] Implement and test deterministic terrain, projectile collisions, damage/craters, ammo, shields, round rotation and AI.
- [x] Create original visual assets and animated renderer, with touch aiming and readable health indicators.
- [x] Implement setup, play, help and results UI; integrate home card and README.
- [x] Test simulated games, type checking, production/Pages builds, phone/desktop interaction, reduced motion and offline loading; fix review findings.

## Review focus
Reject stale/double shots; prevent AI timers firing after reset; preserve immutability; all tank positions stay on terrain; miss/self-hit/last simultaneous death terminate safely; live projectile animation matches resolved physics; controls and Fire remain visible on short screens; invalid numeric input never poisons simulation; no copied DOS assets or runtime network fetches.

## Teams, cover and generated battlefields
User requested team options, protective obstacles and a scene generator. Matches with more than two tanks default to two teams; free-for-all remains selectable. Team members occupy the same end of the battlefield, opposing teams start far apart, and each slot can be assigned to either team. Three tanks form an explicitly labeled 2-v-1 match. A team's survivors share the round result; AI targets opponents. Friendly fire is off, while self damage and the environmental storm remain hazards.

Destructible crystal cover blocks projectiles and shows damage. A seeded generator exposes hill height, roughness, obstacle count and wind strength with a live preview. Shuffle terrain preserves the settings; randomized scene generation offers variation across the four original landscapes and two styles. Terrain changes happen before launching a match. A distinctive arcade launch control always reads FIRE, with shot/bot status outside the button.

Verification: deterministic seeds and bounds; team spawn separation, victory and score carry; ally protection and AI targeting; cover collision and destruction; responsive generator and launch controls; normal/reduced-motion firing; offline scene assets.

Final verification: 205 unit tests, artillery asset checks, typecheck, public-readiness gate and Pages-base production build passed. Chromium browser checks passed at 320x568, 390x844, 844x390 and 1440x1000, including normal/reduced motion, custom alternating teams, seed validation, live preview/shuffle, shield aim preservation, persistent FIRE control, and an offline solo team round followed by Next round. Native platform rendering is typechecked; no physical iPhone/native device run was performed.

## Scene-specific natural cover
Replace rectangular crystal blocks with five seeded obstacle families: trees, mountain outcrops, buildings, boulders and rocks. Use scene-specific stone, foliage, weathering, snow and lighting; retain stylized game readability while making forms and materials recognizable. Shared normalized silhouettes drive both projectile collision and drawing. Show health meters only after damage. A shuffled kind deck gives mixed scenes variety; requested obstacle counts and safe spawn clearances remain intact.

Obstacle overhaul verification: 210 unit tests and typecheck passed; production build succeeded. Reviewed all four scene renderings, tested 320/390-pixel phones, landscape and desktop controls, and completed an offline AI team round followed by Next round. Layout tests cover 1,200 seeded combinations, exact mixed-kind counts, spacing, polygon collision and grounding.


## Touch controls, landscape arena and tactical payloads
Scene controls become 104px rotary dials with touch capture, keyboard support and 44px increment targets. Landscape uses a measured arena plus a scrollable control rail with persistent FIRE. Rotation preserves the match and the battlefield aspect ratio.

A striped windsock shows the actual signed wind and magnitude. Wind changes every six seconds while aiming, pauses for menus and flight, and never changes during a resolved trajectory. Reduced motion stops decorative flutter.

Standard shells are unlimited. Per-round ammunition: Burst 3; Quake, Heavy, Drill and EMP 2 each. Heavy concentrates damage; Drill penetrates terrain after ground impact; Active shields fully block EMP without losing strength. An EMP hit on a surviving unshielded enemy grants one follow-up shot within 25 seconds after impact, with a visible countdown. EMP cannot be chained in that window. Unused windows expire and advance play; opening a menu does not extend the deadline.

Tactical controls verification: 222 unit tests, typecheck and production build passed. Browser checks covered rotary dragging including the end-stop seam, keyboard controls, 844x390/1024x768/390x844/568x320 rotation preserving match state, all payload counts, effective EMP bonus/expiry, a throttled-flight regression ensuring eight full seconds after impact, periodic windsock updates and frozen in-flight wind. Mobile/desktop team checks and an offline AI round plus Next round passed.


## Boundary and gesture corrections
Reproduced a 64px ScrollView jump when touching a partially visible scene dial. Prevent focus scrolling and let controls own drag gestures, restoring normal page scrolling on release/cancellation. Landscape aiming ranges are vertical with 44px touch targets. AI names use a unique randomized roster per match, stable across setup edits and rounds.

The top-edge marker looked like a shell moving along a ceiling even though projectile coordinates were unclamped. Remove it. Continue horizontal off-screen flight instead of ending it at the frame; collision tests apply only inside the battlefield. Regression coverage includes high arcs, side exits, wind-driven returns and misses with no edge damage. Visual QC spans portrait phones, short landscape phones, tablets, desktop and ultrawide displays.

Boundary/gesture verification: 226 unit tests passed. Reproduced dial focus scroll jump of64px; fixedbuild shows0px movement with changedvalue and normal scrolling afterrelease. 14viewport screenshots/checks passed from320x568 to2560x1080; visualreview found andfixed retainedsetupscroll cropping plus hiddenpayloads onshortlandscape. Verticaltouchrange, randomizednamespreviewconsistency, productionbuild,typecheck andofflinefullroundpassed. Browseremulation, notphysicaliPhonevalidation.


## Readable portrait controls and distinct styles
Portrait aiming uses two full-width horizontal tracks immediately under the battlefield, ahead of scorecards. Landscape keeps vertical aiming. Arcade gets a distinctly electric palette and treatment; Retro adds limited-palette pixel-inspired rendering without making labels unreadable. Cosmetic choices never change game physics. The wind indicator becomes a transparent64x44 windsock at the battlefield's top-right corner, with no rectangular panel or border.

Raise the obstacle cap to16 and use seeded mixed sizes with adaptive dense-layout packing. Keep counts, collision silhouettes, grounding and spawn safety consistent; large sparse landmarks and smaller dense cover should remain visibly varied.

Style/portrait/density verification: 228 unit tests, typecheck and production build passed. Density coverage checks 8,500 seed/layout/count combinations. Browser checks confirm 16-obstacle selection; visibly distinct Arcade/Retro rendering across all four worlds; transparent64x44 windsock at the exact top-right; full-width horizontal Angle/Power visible above FIRE at320x568; 14screenlayouts; and no scrolling during rotary/vertical drags with normal scrolling restored afterward. No browser errors.


### Match rules and scenery update

Crater Clash now offers unlimited rounds or best-of 3/5/7, optional 15/30/60-second turn clocks, an optional full practice trajectory, and independent sound/haptics switches. Audio requires browser support and an initial user gesture; native audio is marked unavailable. Standard shells remain unlimited; Ricochet has two shots per round and makes one or two terrain bounces before detonation (direct tank/cover hits detonate immediately).

Each tank receives 100 fuel per round and can travel at most 40 world units per turn. Actual travel consumes fuel; steep slopes, cover and other tanks block movement. A tank trapped in a deep crater can only move within that crater. Turrets remain above the chassis. Successful EMP windows do not replenish the movement allowance.

Artwork includes separate Cosmic, Arcade and Retro backgrounds for all four worlds. Realistic mode is limited to Aurora Canyon and Sunset Mesas, with natural generated photographic scenery and muted terrain. Artwork provenance and exact prompts are under assets/artillery/.

### Phone controls, EMP readability and balance

Small portrait screens keep the full-width battlefield visible above a dedicated scrolling control area. Compact 44px aim rows and a swipeable payload strip precede movement controls; crew details collapse and FIRE stays fixed. Aim and scene +/- controls step once on press, repeat after 350ms every 85ms, and stop on release, cancel, blur, deactivation, or disable.

Payload direct damage is reduced by roughly 15%: Standard 38, Burst 26 per shell, Quake 47, Heavy 64, Drill 34, Ricochet 43, EMP 17. Radii, terrain behavior, fixed ammunition and the 25-second EMP bonus apply. EMP uses a 2200ms flight/impact presentation, with three capped electronic waves and an exact-radius boundary. Reduced motion shows a static 700ms field while aiming remains available.

Payload selection now uses seven decorative, platform-consistent icons alongside names and remaining ammunition. The 48px horizontal strip supports touch swipes and 44px Previous/Next buttons on every layout. Selection returns into view after a weapon or turn change while manual browsing remains undisturbed.

### Shield protection, higher health and natural scenery

Starting health is 150 each round; fuel remains 100. Any positive shield blocks EMP health damage and disabling without losing shield strength. A mixed pulse can still disable unshielded enemies; shielded tanks never contribute to earning a bonus. The successful EMP bonus window is 25 seconds from actual impact resolution, replacing the earlier eight-second behavior. Forest Valley, Coastal Cliffs and Alpine Lake expand Realistic mode to five landscapes; other visual styles retain their four original worlds.

### Space planet scenery

Lunar Frontier, Gas Giant Horizon and Volcanic Planet add three cinematic backdrops with matching gray lunar, icy moon and ember-basalt terrain materials. Cosmic offers seven scenes and Realistic eight; Arcade and Retro keep their original four. Style changes reset incompatible scene choices safely, and scene randomization uses only the current style's eligible choices. All twenty backdrops are included offline. Exact generation prompts and source PNGs are under assets/artillery/source/.

### Scorch tactics update

The public game name is Scorch; the existing crater-clash route and asset paths remain compatible. Shields now sit by movement and require a SHIELDS UP?? confirmation, also available by double-tapping the active tank. Opening that prompt does not change aim. Each human tank keeps independent angle/power settings, gently nudged after successful movement and when its turn returns.

Wind now remains stable for a seeded two to four completed ordinary turns, replacing the six-second update. EMP bonus creation does not advance weather. Quake makes a 45-unit crater and a visible 100-unit ground shock that damages tanks and cover. Collapsed buildings become collidable 30-HP rubble; subsequent hits can clear it.

An eighth payload, Airstrike, is shared once per round. A seeded threshold unlocks it at 35–50% remaining total starting health or turn 18–26. Three modest 24-radius/24-damage missiles fall vertically, one at a random point in each third of the scene. Cover intercepts missiles. Use consumes it for every tank; the next round starts locked again. No aiming is needed; shield and movement controls remain usable.
