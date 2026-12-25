# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.33: every card gives the speeds in KCAS (user, 2026-12-25). The calculations stay in TAS.

## Cause and decisions

- The Smart Attack card (since 1.3.0) wrote "KCAS" beside the TAS of the slider. Other cards wrote only "kt".
- One conversion for all: `core/airspeed.js` (exact, with the compressibility). `casOf` of agrules.js (approximate: 316 for 323) is gone, so the pop-up line "under 350 KCAS" moves a little too.
- Enemies in KCAS when the altitude is known (the FCR does so), else "kt GS". GS only for the times. The Mach/TAS column of the datacard does not change: it is the TAS of BMS (user).
- Sliders: TAS, with the KCAS under it. A-A > Timeline and Shot stay in TAS / Mach (they say so, and no card has those speeds).
- Interdiction: the KCAS is for the middle of the block. DEAD: the 350 knots of Training Manual 28.4 stay TAS (as KCAS almost every flight over 30 000 ft would be "slow"); the limit is shown in KCAS at the altitude of the flight.
- Found, not changed: HADB with its first values and a gliding bomb (Weasel 2, Sawbuck 5 of KoreaU2) gives "AOD is negative" and no card, also in beta.32.
- Found, not changed: the head-on of the AAR is worked out at 400 KTAS (`HEAD_KT`), about 290 KCAS at 22 000 ft; the Training Manual says 350-420 kt, on the HUD (KCAS).

## Results

none

## Done

Code and node tests (`tests/run-airspeed.mjs`).

## Next step

Look at the cards of real flights (tools/real/cards.py), browser tests of the pages changed, then the documents and the beta.
