# Crater Clash artwork

Original project artwork generated with the built-in image_gen tool on 2026-12-05. Full-resolution PNG originals are in source/; the PWA uses compact WebP derivatives. Regenerate derivatives with npm run assets:artillery. Tanks, turrets, terrain, trails, shields, craters and explosions in the game are drawn live by ArtilleryBoard, not baked into these backdrops. No artwork from the original DOS game is used.

## Prompt set

All scenery prompts requested a finished production background for an original sci-fi artillery game, a wide 3:2 composition, atmospheric sky in the upper three quarters and distant landscape in the bottom quarter. All excluded text, logos, borders, UI, tanks, vehicles, weapons, people and close foreground objects. These are scenery assets, not screenshots or mockups.

- **aurora.png — Aurora Canyon:** Polished hand-painted 3D animation-film style, rich teal midnight sky, flowing emerald and magenta aurora curtains, tiny stars, two small distant moons, layered violet canyon mesas on the bottom quarter, clean luminous sky and subtle atmospheric depth.
- **sunset.png — Ringworld Dunes:** A gigantic softly luminous lavender ringed planet in a golden apricot and peach sunset sky, layered distant coral dunes and floating sandstone mesas confined to the bottom quarter. Playful premium sci-fi animated-film illustration, warm coral orange versus cool indigo shadows, spectacular atmospheric clouds, calm open middle sky.
- **crystal.png — Prism Peaks:** Retro neon arcade art elevated to premium modern graphics: deep indigo night sky, cyan and violet aurora haze, distant angular crystalline mountains on the lowest quarter outlined by magenta/cyan luminous seams, sparse shining stars, polished stylized painterly rendering with subtle geometric synthwave accents. Large clear central sky, not a busy abstract texture.
- **synthwave.png — Midnight Circuit:** Retro neon arcade landscape, deep navy/purple night sky with a large striped coral sun low on the distant horizon, glowing cyan and magenta mountain silhouettes and a tiny distant futuristic city confined to the bottom quarter, tasteful synthwave neon glow, premium modern painted game scenery, a few stars, vast clear upper sky. No foreground ground grid because interactive terrain covers it.
- **cover.png — Game card:** Polished 4:3 illustration. Two chunky charming unmanned sci-fi mini tanks face each other across a small crater on rounded alien hills: mint teal tank in left foreground and tangerine orange tank in right midground, large readable silhouettes, rounded armored chassis, articulated treads, stubby oversized energy cannon barrels aiming upward, cyan cockpit lights. A bright friendly glowing projectile arc crosses the sky between them. Vivid teal and purple aurora and ringed moon overhead, violet canyon scenery, premium stylized 3D animated-film rendering, clean controlled lighting, playful toy-like character. Full composition fills frame with tanks prominent. No text, logos, UI, humans, gore, camouflage or photorealistic military equipment.

## Additional styles

Ten additional backgrounds were generated using the built-in image_gen tool on 2026-12-05. Arcade and Retro each have distinct artwork for all four worlds; Realistic is limited to natural aurora mountains and sunset sandstone mesas. Original PNG files and exact prompts are in source/style-prompts.json and source/realistic-prompts.json. The game uses optimized WebP derivatives. Realistic mode avoids neon tinting and decorative space objects, with muted terrain to match the natural backgrounds.

## Natural landscape expansion

Forest Valley, Coastal Cliffs and Alpine Lake were generated with the built-in image_gen tool on 2026-12-05. Full-resolution originals are source/realistic-forest.png, source/realistic-coast.png and source/realistic-alpine.png; optimized production WebP files use matching names in this directory. Exact generation prompts are retained in source/nature-prompts.json. These three scenes are exclusive to Realistic mode, alongside the existing natural aurora and desert scenes.

## Planet scenes

Lunar Frontier, Gas Giant Horizon and Volcanic Planet were created using built-in image_gen on 2026-12-06. Source PNGs are source/space-lunar.png, source/space-gasgiant.png and source/space-volcanic.png. Production WebP files use matching names in this directory. Exact prompts are in source/space-prompts.json. The scenes are selectable in Cosmic and Realistic, with matching terrain and cover palettes.

## Digital Warfare

The five digital-*.webp landscapes are original vector illustrations: Nightwatch Basin, Dustline Sector, Green Zone, Harbor Front, and Highland Relay. Editable SVG sources are in source/. Regenerate them with node scripts/build-digital-artillery-assets.mjs (also included in npm run assets:artillery). Graphite/olive ridges, desaturated operational scenery, and faint survey markings match the live armored tanks and tactical terrain renderer. These assets do not use external photographs or third-party game artwork.
