# Mahjong implementation plan

1. Define physical tiles, four seats, rules profile, immutable state/actions and observation contracts.
2. Implement and verify Hong Kong Old Style scoring and original American house-card matching independently, including invalid close matches and joker restrictions.
3. Implement shuffled deal, flower replacements, turn phases and revision checks. Add claim collection and priority, kong replacement/robbing, Charleston and courtesy transfers, payout and next-round continuity.
4. Implement local computer decisions using observations and legal actions only. Verify hidden-state independence and complete seeded games with wins and finite termination.
5. Create deterministic rectangular tile graphics, accessible selection and public table components. Add variant/human setup, private handovers, rack, claims, passing, rules/card help and round results.
6. Integrate the Mahjong route and home thumbnail without changing existing games' mode selection. Bundle all artwork for offline use.
7. Run targeted rules/engine/AI tests, tile-conservation and immutability simulations, TypeScript, production builds and browser checks. Exercise all themes, one through four humans, desktop/phone layouts and reduced motion.
8. Resolve findings, verify the final source tree and release according to the user's commit/deployment instruction.

## Important validation cases

- 144 Chinese or 152 American physical tiles conserved after all transfers.
- Claim resolution waits for all other seats and never awards a lower-priority call early.
- A discarded joker cannot be claimed, including to win.
- Claiming a meld cannot turn a discard into a self-draw win or permit an out-of-sequence kong.
- Chinese flowers and kongs draw replacements; American flowers and exposures do not.
- Optional Charleston requires unanimous agreement; courtesy counts match opposite partners.
- Opponent concealed tile identities never enter the projected UI/AI observation.
- Dealer continuation, prevailing winds and zero-sum match scores survive next-round creation.
- Application callbacks cannot mutate a restarted or advanced game using stale revisions.
