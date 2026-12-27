# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

beta.63: A-G > Strike page (runway attack and high drag bombs), before Target. Preview approved by the user (2026-12-27); no code yet.

## Cause and decisions

- Name "Strike", tab before Target. Valid: STRIKE, OCA STRIKE, DEEP STRIKE, AI STRIKE, STEALTH STK, STRAT STRIKE (BMS "STRAT BOMB", mission 18 of the Technical Manual): the tab has no colour (the pages warn only for a mission that does not fit). Other missions: orange tab and orange Weapon settings card (`wlow`) with the sentence "<callsign> flies <mission>: Strike is planned for a Strike, OCA Strike, Deep Strike, AI Strike, Stealth Strike or Strat Strike flight." (as `tasmoCtx`, `casCtx` in app/pages.js); the page stays usable. Same as the other pages: class `warn` on the tab, the sentence "The flight is not a Strike flight." as the tab title and as orange text in Weapon settings (`tabWarn`, `loadWarn` in core/weaponspage.js, `misFit` in app/pages.js). Interdiction (AI, BAI, SCAR) and A-A OCA (SWEEP, ESCORT) stay out.
- Direction sliders only if the targets (DTC or mission) hold runway or taxiway parts, or the loadout has high drag bombs; else a line that points to Pop-up, HADB, TOSS.
- AD and spacing come from the sliders and go to the DTC like Pop-up, HADB, TOSS (AD1/AD2, Release_Pulse, spacing, SGL/PAIR; `putAgb`).
- Reuse (user, 2026-12-27): Strike is an ATK mode of core/weaponspage.js (like Pop-up, HADB, TOSS) and uses their Weapon settings card: Weapon, Pulses, Spacing, Release, Aiming point, Bomb profile, Fuze type, Sub mode, Fuze C1/C2, AD1/AD2, with `putAgb` and the checks of `agChecks`. New: a `strike` state, the sliders Attack angle, Aim point, Release alt., Release speed, Minimum strip (length, width), the pure module `core/strike.js`.
- Spacing and AD follow the sliders of angle, altitude and speed until the pilot moves them (then an "Auto" pill brings them back). Rule (Estimated): spacing = lateral step (minimum strip width + 2 x 24.5 ft of damaged slabs) x 0.9 - 3% of the release altitude, divided by sin(angle), never under the rack limit (60 ms x ground speed), 0-999 ft; AD = 10% of the fall time, between 0.10 s and 0.80 s (TO). Both set AD1 and AD2.
- The page also calculates the release with the high drag model (`bombFall`, `high_drag`); an ACMI of a Durandal ripple will refine it.
- Sources: TO 4.2.13.1 (BLU-107: 200-1 000 ft AGL, above 500 kt, CCIP/CCRP, AD under 1.0 s, practical 0.10-0.80 s; drogue profile "not implemented in BMS"); TacRef (0.48-0.82 Mach); AFTTP 3-32.12 (minimum operating strip, MOS). The user's research text (offset 20-40 deg, one aim point on the runway / taxiway crossing) is only a hint; its numbers are not used (see chat).
- BMS data (probe 2026-12-27): STRIKE and OCA STRIKE targets are many kinds of objective (airbases Taechon, Changjin-Up, Yanji, but also radars, depots, bridges, brigades). The theater files give the runway corners, the taxi network (PHD / PDX, `parseAirfield` in core/targets.js) and the runway sections as features (FED, names "Runway Section", "Runway THR", "Runway TDZ", "Taxiways"; hit points 500 and 300). BMS counts a runway as not operational when a section is destroyed (`operational` in core/objstatus.js).

## Results

Preview: https://claude.ai/artifact/GKEouTxJ8HdtznUF3VMmM7 (sliders: angle, aim point, release altitude, speed, bombs, SGL/PAIR, spacing, AD, minimum strip length and width; results; checks; DTC lines).

## Done

Probe of the files, comparison of the orange tabs, preview.

## Next step

Agree the final list with the user (sliders, red checks, DTC lines, cards), then `core/strike.js` (pure: geometry, craters, strip, checks, DTC lines) with `tests/run-strike.mjs`, then the page.

## Update 2026-12-27 (layout and spacing)
- Layout (user): left column = Attack profile (renamed from Attack), then Weapon settings, then DTC lines; centre = Map (as the other pages), then Runway pattern; right = Results, then Checks.
- Spacing (user): the stick covers the whole runway section along the axis and uses all the bombs on board. Rule (Estimated): Pulses = all bombs (Auto, or pairs if Pair); spacing = section length / (bombs - 1) / cos(angle), floor = ground speed x 60 ms (rack), cap 999 ft (TO). Attack angle slider 0-90, default 0 (along the runway). Aim point slider is an offset from the runway centre (Ripple centre) or from the threshold (First bomb). Check: "The stick does not cover the whole runway" when the cap stops it. AD auto stays 10% of the fall time, 0.10-0.80 s.
- Note: at an angle, only the bombs that cross the runway fall on it (the check "bombs fall outside the runway" shows it).
