# Mahjong design

Add a four-seat tile game to the existing offline Expo application. One to four named human players share the device; local computer players fill every remaining seat. Both modes use traditional Mahjong tiles, not a solitaire tile layout.

## Rules profiles

Chinese mode implements the documented Hong Kong Old Style profile, with a three-faan minimum and ten-faan cap. The precise scoring table, special hands and bonus-tile treatment are defined in the accompanying Mahjong rules document and evaluator fixtures. American mode uses the original Table Games house card, clearly identified in setup and help; it is not an official annual association card.

American passing includes mandatory right/across/left, unanimous optional left/across/right and opposite-pair courtesy passes of the minimum agreed count from zero to three. Each participant selects passing tiles from their own hand; blind passing is not part of this house passing profile. Jokers cannot be passed or claimed from discards. Flowers stay in American hands; Chinese flowers are exposed and replaced.

## Architecture and alternatives

Use pure immutable TypeScript state and separate variant evaluators. This follows the application's existing engine/screen/AI split. A monolithic screen containing rules would make claim arbitration and private state hard to audit. A remote game server would add connectivity and account infrastructure inconsistent with the current offline, same-device product. No additional runtime graphics or multiplayer dependencies are required.

The shared engine owns tile inventories, shuffled wall, dealing, actions, claim responses, transfers, scores, dealer continuity and round progression. A revision token rejects stale commands from delayed computer turns. Physical tile IDs remain unique even when faces match. All three opponents respond to a discard; win claims have priority over other calls, with seat order resolving same-priority choices, and chow follows pung/kong claims.

Strategy receives only a player observation, their legal actions, and optional random generator. Opponent hands and the wall are omitted. Concealed opposing kong identities and hidden draw IDs are removed from the observation. Computer decisions must not inspect the engine's authoritative state.

## Presentation and privacy

Reuse GameShell and current theme materials. Dedicated rectangular tiles have original deterministic face art with traditional suit symbols and readable rank labels. They have shallow opaque edges without diffuse wrapper halos. Phones use a wrapped rack with usable touch targets; short phones and landscape use a swipeable rack. Seat summaries sit above the shared discard table. Public exposures and discards remain inspectable.

For multiple human players, each private decision begins with a neutral handover screen. Private racks are unmounted, including accessibility labels, until the named player explicitly reveals the hand. This applies during normal turns, discard claims and passing. No human decision timer automatically forfeits a response.

## Completion criteria

Both variants support complete rounds, wins and wall exhaustion, all human counts, AI decisions, competing claims, legal kong replacement/robbing, and next-round score carry. Modern, Retro and Arcade render readable tiles on phones and desktop. Reduced motion stays immediate. Rules fixtures, randomized game simulations, privacy checks and offline production browser checks must pass before release.

Hong Kong's dealer retains the seat after a dealer win or exhausted wall; otherwise the dealer moves to the next seat. American dealer rotates after every hand. Scores carry between rounds. The Hong Kong prevailing wind advances after four dealer changes.
