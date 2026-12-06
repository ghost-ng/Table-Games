# Scorch payload feedback and practice plan

User requests: Bunker Buster needs deep, slightly angled drilling and a dedicated visible explosion, distinct from straight Drill. Hellfire must wait for FIRE then allow3seconds to adjust target. Drone must never reverse. Add practice mode with unlimited payloads. Preserve compact toolbar, entire battlefield, horizontal world carousel, responsive banner image fullfill, hidden scene setup, latest Arcade palettes.

Implementation contracts:
- Rules practice:boolean defaultfalse via normalize. Setup checkbox Practice mode (unlimited payloads), separate from Practice aim guide. Practice bypasses all ammo decrement and makes Airstrike immediately/repeatedly available, no sharedusedflag; EMP bonus cannotchainEMP, normalturn/HP/rules stillapply. Mode fixed atmatchlaunch; nextRound retains. Finiteammo values remain stored forvalidation, UI displays∞forallpayloads. Normal unchanged.
- getArtilleryDronePosition(state,elapsedSeconds) one-direction left-to-right sawtooth patrol12sec, x=-40..1040,y60; wraps offscreen. Hellfire origin validation extends x[-50,1050], y[30,100]; physical outworldflight remains valid. No reverseflightonvisiblepath.
- Bunker penetration130units vertically maxdepth550, tilted14degrees fromvertical, direction based on incoming pathhorizontaltravel (fallbacktankaim). xchanges about32over130depth. Stop/miss legitimately if leavesworld, noedgeclamp. Directtankcontact stilldetonates. Drill stays45unitsstraight. Burrow metadata startpoint and NEW burrowStartIndex?:number marking firstcontact in finalpath. Maintain radius48damage48, no extra damage phases.
- BoardShot adds burrowStartIndex. ArtilleryBoardProps adds target?:point for Hellfire marker, countdown?:number forvisible3/2/1 nearreticle/drone. Existing onTarget continuesdeliberatetapselection (dragcancelokay); screen callback now onlysetsmarkedtarget, neverfiresdirectly. Noexactguidelines.
- Bunker presentation2800ms: flight0..0.42, drilling0.42..0.73, detonation0.73..1. Use metadata to interpolatematchingpathsegments. Clearlyvisible xray/boretip angledchannel, surface dust, then distinctive undergroundflash/rings/fragments andsurfaceplume; reducedmotion static blast800ms whilecontrolsremainusable, cleanupnextshot/menu/newround. Board input/shotInFlight must allow completed staticBunker overlays justlikeEMP.
- Hellfire initiallyno target. Tappingboard or enemybutton selectsreticle. FIRE enabledonlywithtarget. FIRE arms3000ms countdown, shows3/2/1, accepts targetretaps untilzero; atzero snapshotlatesttarget+currentdroneorigin andfireonce. Cancel launch button. Changesweapon/menu/help/newmatch/round/actor/revision cancel; stalecallbacksneverfire. Movement/shield disablewhilecountdown; ordinaryturnclockpausedduringcountdown, EMPdeadlinecontinuesandcancelsonexpiry. Dronecontinuesonewayduringcountdown; noammoconsumeduntilactualfire. ExistingAI directenginefire remains unchanged.
- UI countdowntargetsfit existingHellfire88px area; normal FIRE remainsonlytextFIRE. ModeindicatorPractice visible without breakingcompactHUD. Updatehelp descriptions.

Tasks and ownership:
1 Engine+AI/tests: rules/ammo/patrol/angleddepth/validation. Meaningful regression testsred->green, normalammo/tacticsretained.
2 Boardweb/native/types: metadata phases/dedicatedexplosion/reticle+countdown/styleappropriate rendering, staticBunker inputunblocked.
3 Screen: practicecheckbox/labels, markedtarget+countdownlifecycle, correcttimers/inputguards, 2800msBunker and800msstaticpresentation.
4 Root integrationreview,typecheckunitbuild, browserregressionsnormal/reducedmotion, countdownretarget/cancel/EMPexpiry, repeatedpracticepayloads+Airstrike, allsmalllayouts, lastcarouselbannercheck.

No commitpush. Work actualrepo onmasterperprioruserinstruction, agentsstageoutsideactualrepo; rootcopiesownedfiles. No imagegeneration needed for code-native effects.

Follow-up user rulings (supersede above where noted):
- FIRE does not require an initial Hellfire target. It starts3sarming. Atzero, launch iftargetexists; otherwise stayarmed withdroneinflight, andfirsttargettap thenfiresimmediately. Targetmaybemarked/adjustedduringarming. BeforeFIRE,tapsjustmark. Cancelalwaysavailable; noammoearly. Ordinaryturntimerpausedonlyduringarming3s, resumeswhilearmedwaiting; EMPdeadlinealwaysruns. Screen mustsafeguardpendingref/state races.
- Quake shockRadius150 (diameter300), up50% from100. Keepcraterradius45 andpeakdamage47. Matchrenderedshaking+damagefield; testsreachbetween100and150, nonebeyond150. Updatehelp.

Additional follow-up rulings:
- Persistent EMP badge/countdown on every disabled tank for activeempWindow (notjustblast), accessibilitystatus included; nochangeEMPmechanics.
- SelectingHellfire mustnotrepositionboard/layout. UseexistingfixedHUD/toolbar/payloadslots forinstructions,targetcontrols,cancel. PreserveAimexpandedfootprint ratherthanconditionalHellfire88pxpanel.
- Hellfire missile lofts upward35deg, coasts.25s, steers .25..0.95s at75deg/sec max50deg total, then gravity180 withcommittedhorizontalvelocity. Physicalcollisions/misses remain.
- Drone isonecontinuous12s left-to-right pass x-40..1040, clampedafter12, noloop/reversal. Screenlifetime independentweapon/turn/shot; continuesafterlaunch. Onlyoneactivepass. Onexit cancelsunlaunchedpending/noammo, FIREcanrequestnewpass. Menusmaypausevisualpass; EMPdeadlinealwaysruns. Reducedmotionstaticcenterwithsamepasslifetime. Boarduseslivepropsdrone ratherthanfreezingatshotorigin.
- DirectBunkertankhit/miss withoutburrowmetadata mustnotvanishbetween.42and.73; usecontinuousflighttilldetonation.

Verification completed: typecheck, 269 unit tests, and production PWA export passed (build e3fa518db806). Browser checks passed for countdown/retarget/cancel, armed targeting, ordinary timers and EMP expiry, repeat practice airstrikes, static Bunker input, and stable layout at five portrait/landscape/desktop sizes. Normal-motion visual checks passed for Bunker phases, Hellfire lob, continuous drone exit without looping, wider Quake, and persistent EMP. No browser errors. LAN preview returned HTTP 200. No commit or push performed.
