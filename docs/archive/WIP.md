# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.82 (user, 2026-12-29): the JDAM loft slider without a jump from +99 to +100; the TOSS tab that stays lit; every altitude with AGL or MSL; the Weapon list without "Auto ·" and without notes (also the CBU note, everywhere); the buildings of the target in the Impact pattern (page only, no preview).

## Cause and decisions

- Tabs: `allCards` changes `st.mode` for a moment over awaits and put the old mode back after a tab click: page and tab did not agree. `tabGo` counts the clicks (`TABS`); `allCards` puts the mode back only with no click; `tabsSync` lights the tab of `st.mode` at each `cardSync`. The user's exact case was not seen; this is the race found.
- JDAM loft: the slider was the range; two kits give the same range near the end (the range peaks near 0.8-0.9 of the kit), so +99 took a weak kit and +100 the full kit. Now above 0 the slider is the kit (0 free fall, +100 the full kit); the longest range of the zone is the peak.
- Impact pattern: `deps.objAt` (pages.js, the nearest objective within 2 km, as `rwyAt` without the runway); drawn only with a feature within 500 m of the target; picture of the Target page turned to the attack heading, at the scale of the pattern; pattern 2 400 ft wide at least.

## Results

- Loft 8 087 ft / 40 deg: +99 to +100 time 94.5 to 95.1 s (before 79.6 to 95.1), apex +80 ft (before +2 900).

## Done

- Tabs, Weapon list text, JDAM slider, Impact pattern. Tests: run-bombs 287, weapons-test (tab race, picture), agrules updated.
- Altitudes: the text of every page and of every card (Add all cards, classic and Smart) of Bulldog 2, Lancer 2, Hog 2 scanned. Added: AGL on the attack rows of the classic attack card (with the MSL when the target elevation is known), MRA / release line, Release mark of HADB / TOSS, Target page attack line, ROE MIN RLS (box, MANPADS 15K); MSL on the elevation columns (NAV OFFSETS, DTC Offsets, TASMO), the fuel plan Alt, the wind altitude of the Weather page and card, the contrails; AGL on the METAR / TAF cloud bases.

## Next step

- Browser tests of the pages touched, screenshots of the cards, publish.
