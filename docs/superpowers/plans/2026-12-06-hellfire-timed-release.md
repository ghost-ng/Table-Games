# Hellfire timed release
Approved: mark area, start countdown/flyover with FIRE, release with a second FIRE. Payload menu unchanged; no enemy shortcuts. Marking never launches. No ammo before release. One pass continues after firing; no looping. Preserve expiry/revision/menu/toggle safeguards and fixed projectile playback speed.
1. Engine: replace lob with forward downward launch, bounded steering, finite guidance, straight committed finish; tests cover clear approach, blocked early release, late miss.
2. Screen: remove auto-fire from marking/countdown; second FIRE validates pending actor/revision/EMP and visible drone, consumes once. Retarget allowed until release. First FIRE requires mark. Full-screen countdown and unchanged controls retained.
3. AI: evaluate legitimate release positions for normal/hard; Easy remains standard-only.
4. Verify unit/type/build and browser countdown, no auto-fire, retarget, manual release, ammo, one-pass exit, stable layout, and expired pass behavior. Update help/docs. No commit/push requested.
