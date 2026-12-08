# Table Games

Table Games is an offline-first collection of table games and game-night tools built with Expo, React Native, and TypeScript. Play solo against local AI where supported, share a device in Pass & Play, and choose Modern, Retro, or Arcade themes. The web build is an installable progressive web app (PWA).

Games: Scorch, Mahjong, Tic Tac Toe, Four in a Row, Checkers, Chinese Checkers, Mancala, Pop & Race, Dots & Boxes, Hangman, Word Search, Crossword, Word Grid, and Word Guess.

Tools: Coin Flip and Dice.

Scorch is an original turn-based artillery game with two to four tanks, one to four human players, and local AI opponents with randomized names. Choose Cosmic Playground, Arcade or Retro artwork for the original worlds, or Realistic scenery for northern mountains, sunset mesas, forest valleys, coastal cliffs and alpine lakes. Cosmic and Realistic also include Lunar Frontier, Gas Giant Horizon and Volcanic Planet. Aim with angle/power controls or drag on the battlefield; wind, destructible terrain, limited special shells, and shields make each round different. Team play groups allies on opposite sides of the arena, with shared victories and no friendly fire. Free-for-all is also available. Choose hill height, roughness, destructible cover and wind limits; taller peaks and stronger elevation changes shape the default terrain, and randomized hills favor higher settings; the exact battlefield stays hidden until launch and gets a fresh random seed. Mix 6–16 scene-themed trees, mountain outcrops, buildings, eight smaller house styles, boulders, rocks, bridges and towers, with randomized sizes and silhouettes that match projectile collisions. Choose unlimited rounds or best-of 3/5/7, optional turn timers and a practice trajectory guide. Tank positions are randomized each round with clear launch pads and allies grouped on their side. Tanks start each round with 150 health and 100 fuel and a 40-unit movement limit per turn; deep craters confine movement. Ricochet shells bounce once or twice, while standard shells stay unlimited. Grenades have a five-second fuse from launch, lob through the air, roll along terrain and ricochet off cover with reduced speed before exploding; each tank carries three. Payloads detonate on contact with the visible shield dome, including grenades before their fuse expires. Wood splinters, stone fractures, and metal bends as cover takes damage; bridge and tower supports can collapse into material-matched rubble. Shields block EMP completely; successful unshielded EMP hits deal damage and block Airstrike, Hellfire and Guided Missile until the victim finishes its next two turns. Wind holds steady for two to four completed turns. Each tank remembers its aim, with small adjustments after movement and returning turns. Open the shield-icon Defenses menu for Shield, Air Defense, or Crab Walk; double-tapping your tank still opens shield confirmation. Crab Walk has one use and one automatic dodge per round, including Practice: it detects incoming projectiles within 90 units, moves up to 40 units using fuel and normal terrain limits, and recalculates the shot against the new position. Payload, defense, and Aim highlights follow the active tank color. Shields lose 10 energy each completed turn in addition to damage taken, lasting at most five turns, with a brief shield flicker on expiry or destruction. Air Defense is a concealed, once-per-round activation lasting four completed turns without consuming your shot. Enemy Hellfire drones trigger an off-screen interceptor with a 2.4-second response window; release before impact to save the missile. The drone falls into destructible wreckage. Quake shakes and damages nearby ground; destroyed obstacles leave rubble scaled to their height that later shots can clear. Larger mountains have more durability and resist Hellfire. One shared airstrike unlocks late each round and drops two bursts of three missiles with 36 peak damage each across the battlefield. Bunker Buster drills deep at a slight angle with a visible underground explosion, 28 peak blast damage and at most 12 additional crater-fall damage; Shell Shock bursts overhead into five small bomblets. Hellfire toggles on and off in the payload list. Press FIRE for a local 3–2–1 countdown above the firing tank with audible beeps and one continuous drone flyover. Once the drone clears cover, click or tap once to launch at that location; a themed target cursor indicates launch mode. No preliminary target click is needed. The missile dives downward, turns at a limited rate with a limited total turn, then commits to a straight path; the drone continues until it leaves the screen. Selecting Hellfire preserves the battlefield layout and does not start a drone. Easy bots favor standard shells with wider aiming errors, consider special payloads every fourth turn, and look for alternatives when ordinary shots are blocked. Normal bots have moderate aiming errors and consider the full arsenal every third turn; Hard uses more precise aiming. Bots search each payload independently, value clearing blocking cover, conserve scarce ammo, and respect EMP restrictions. They choose Shield, Air Defense, or Crab Walk based on threats, health, fuel, and legal escape routes. Hellfire releases during a visible drone flyover. Trajectory samples play at a fixed rate, so short-range impacts arrive sooner instead of slowing down. Drilling and extended explosion phases use separate timing. Practice mode provides unlimited payloads, including repeat airstrikes. Quake affects a wider area, and EMP-disabled tanks display a prominent remaining-turn disruption badge and persistent electrical currents. The scenery extends beyond the battlefield. Each round starts at 150% with every tank visible; zoom out immediately through 125% to the full 100% scenic overview. Compact corner controls include Pan and Fit, which returns to the starting battlefield view. Depleted shields flicker and fade without an overlay. Main gameplay controls fit the viewport; details are in Menu, and every layout uses a compact payload button beside Aim and Defenses to open the payload grid. Arcade uses bold illustrated scenery distinct from Cosmic Playground. Sound and haptics can be enabled separately on supported devices, with a Test sound button to check audio. Everything is bundled for offline play.

Mahjong offers Hong Kong Old Style (the documented Table Games scoring profile) and American Mahjong with an original built-in house card. Choose 1–4 named human players; local AI fills the remaining seats at a four-player table. Multiple humans share one device with private handoff screens. The American house card is not an official NMJL annual card. See [Mahjong rules](docs/design/mahjong-rules.md) for the supported rules and scoring.

Game labels use generic or descriptive names and should avoid implying affiliation with or endorsement by another product or rights holder. If a rights holder raises a concern about a label, change it to an appropriate alternative; this naming policy makes no legal guarantees.

The source is publicly visible for inspection. It is proprietary and is not open source; see the [no-reuse terms](LICENSE).

## Install in WSL 2 / Linux

Use Bash, Git, **Linux Node.js 22.x**, and npm 10 or newer. Run these commands from the repository root in a WSL 2 or compatible Linux shell. Paths containing spaces are supported. Use the Linux Node/npm installation rather than executables inherited from the Windows PATH. A global Expo CLI is not required.

With [nvm](https://github.com/nvm-sh/nvm) already installed:

```bash
nvm install
nvm use
./scripts/wsl/install.sh
```

The `.nvmrc` selects Node 22. The installer validates the toolchain and runs `npm ci`, installing the committed lockfile without updating dependencies. With the correct toolchain already selected, `npm ci` is the equivalent clean-install command. No account credentials or environment secrets are required for local web use.

## Develop, verify, build, and preview

Start the Expo web development server:

```bash
./scripts/wsl/run.sh dev
# Equivalent: npm run dev
```

The development server prints its local URL. An optional port is supported, for example `./scripts/wsl/run.sh dev 8081`. For native development, `npm run start:native`, `npm run android`, and `npm run ios` are available; native platforms require their own development environment, and an iOS simulator requires macOS.

Run the WSL wrapper checks, application unit tests, TypeScript checking, and production PWA build:

```bash
./scripts/wsl/verify.sh
# Equivalent: npm run verify:all
npm run test:public
npm run check:public
```

Individual checks are `npm run test:wsl`, `npm run test:unit`, and `npm run typecheck`. `npm run verify` runs the application tests, typecheck, and production build. The public-readiness gate validates policy documents and scans tracked files for generated artifacts, internal documentation, account placeholders, and likely credentials; it is a heuristic check, not a complete security audit.

Build and serve the production PWA:

```bash
./scripts/wsl/build.sh
# Equivalent: npm run build
./scripts/wsl/run.sh preview
# Equivalent: npm run preview
```

The build writes `dist/`; the preview runs at `http://localhost:4173`. Use `./scripts/wsl/run.sh preview 4174` or `npm run preview -- 4174` for another port. `npm run clean` removes only generated `dist/` and `.expo/` directories.

For GitHub Pages at the repository base path:

```bash
npm run build:pages
# Equivalent: EXPO_BASE_URL=/Table-Games ./scripts/wsl/build.sh
```

That build targets `/Table-Games/`; a custom deployment can set `EXPO_BASE_URL` to its own base path. Use a root-path build for the root-path local preview above. Pages deployment uses the workflow in `.github/workflows/deploy-pages.yml` and requires GitHub Pages configured for GitHub Actions in repository settings.

## Architecture

Each game is generally split among its screen under `app/games/`, a pure rules/state engine under `src/engines/`, and AI or strategy code under `src/ai/` where applicable. The screen coordinates player input and rendering; the engine handles game state independently of the interface.

`ModeSelector` in `src/components/ui/` is the reusable pre-game choice pattern for games that need Solo or Pass & Play selection. Some tools and utilities intentionally open directly: Coin Flip and Dice bypass the full pre-game selector and game-flow entry pattern while still reusing the shared `GameShell` layout.

| Location | Responsibility |
| --- | --- |
| `app/` | Expo Router screens, home, settings, and game routes |
| `src/engines/` | Game rules and state transitions |
| `src/ai/` | Local computer-player strategies |
| `src/components/` | Shared interface and game components |
| `src/theme/` | Modern, Retro, and Arcade theme definitions and providers |
| `src/storage/` | AsyncStorage settings, game results, and session data |
| `src/data/` | Bundled word lists and puzzles |
| `src/ads/`, `src/iap/` | Simulated advertising and purchase behavior |
| `src/pwa/`, `public/`, `scripts/build-pwa.mjs`, `scripts/sw.template.js` | Install/update UI, web manifest, icons, and generated service worker |
| `scripts/wsl/` | Linux toolchain checks and install/build/run/verify wrappers |

## Offline use and privacy

Open the production PWA online once so the service worker can cache the application and bundled assets. Subsequent visits can work offline in the same browser profile while that cache remains available. The development server does not represent the production offline behavior. Browsers may evict site storage; offline use is not guaranteed before the first successful cache or after clearing site data.

The application stores settings, theme choices, game results, session timing, and mock ad-free purchase status locally through AsyncStorage (browser local storage on web). Game logic and AI run on the device. There is no application account, cloud save, analytics integration, real ad network, or payment processing in this release. Initial downloads and update checks still contact the hosting server, which may keep its own access logs.

Clearing the browser's site data removes local progress, preferences, cached offline assets, and mock purchase status. Data is not synchronized between browsers or devices. Service-worker updates wait until the user chooses **Restart**; an update does not force a running game to reload.

## Known limitations

- Advertising and in-app purchases are mocked. The displayed ad-free price and purchase/restore flows are demonstrations; they do not charge money or establish a real store entitlement.
- Word Grid has a known timed Pass & Play handover bug: when player one's countdown reaches zero, the round-end effect can mark the match over during the pass-device phase before player two starts. This release documents the defect; the game behavior has not been changed.
- Native build profiles remain in `eas.json`, but store submission requires the owner's real account configuration and is not set up by this repository.

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Do not include credentials or private data in public issues.

## Proprietary terms

Copyright 2026 ghost-ng. All Rights Reserved. Public visibility allows inspection only. Copying, modification, distribution, sublicensing, commercial use, and other reuse of project-owned material require prior written permission from ghost-ng. Publication does not grant contribution or reuse rights. Read the complete [LICENSE](LICENSE); the npm package remains private and `UNLICENSED`.

Bundled third-party fonts retain their own terms: [font copyright notices](public/licenses/FONT-NOTICES.json) and the complete [SIL Open Font License 1.1](public/licenses/OFL-1.1.txt). These files are also included in the production PWA at `licenses/FONT-NOTICES.json` and `licenses/OFL-1.1.txt` under the deployment base path, including `/Table-Games/licenses/` on Pages. The project's proprietary restrictions do not override the fonts' license.

The photographed U.S. quarter sprites retain their original Creative Commons terms and attribution in [asset notices](public/licenses/ASSET-NOTICES.md). That notice is included in the production PWA at `licenses/ASSET-NOTICES.md`; the project's proprietary restrictions do not apply to those source photographs or their adapted cutouts.

Scorch Easter egg: an exceptionally high shot can trigger SHOOTING THE MOON once per game (across all rounds), bringing a cratered moon down for a damaging impact and a lasting debris pile.

Guided Missile carries two rounds (unlimited in Practice). A tank-top missile readies, counts down locally for three seconds, then rises straight up until post-launch mouse movement or touch dragging guides it at constant speed with limited turning. It detonates on contact and is disabled by EMP. Active enemy Air Defense can intercept it after 2.4 seconds of flight, consuming the shot without ground damage; earlier impacts still count. Off-screen arrows track projectiles at the viewport edge without visible text labels, including when zoomed or panned.

Digital is an app-wide tactical theme with charcoal surfaces, mint/cyan indicators, amber highlights, and readable mono headings. Select it with the Theme button on the home screen; the choice persists across restarts. Scorch separately offers Digital Warfare under its visual styles, with angular armored tanks, tactical terrain markings, an amber FIRE control, and five bundled operational landscapes. Both are cosmetic and preserve game rules.
