# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.91 (user, 2026-12-30): the Level page, the fourth of the Attack tab after TOSS. Preview approved, all 10 points: https://claude.ai/artifact/2q5KUiS5pWLLiZuzPY9Ypy. Release alt. 500-40 000 ft AGL (20 000), Release speed 300-600 KTAS (450), Heading, Line-up 1-15 NM, Release in zone for bombs with a zone; VRP at the start of the line-up or VIP, no PUP, OA1 on the release point at the release altitude, OA2 Off / TGT / Egress; egress: side, angle, G, range (90° left at 3 G); own laser check (mask along the turn, reach, highest altitude); red: MRA, terrain, clouds, mask, kit limits, fuze; yellow: WEZ of a SAM PPT; Split and LASE (buddy) as HADB (orbit); DTC, cards and ROE block LEVEL. Deadeye in beta.92.

## Cause and decisions

- The engine is in core/level.js (computeLevel, levelPath, ownLaser), not in strike.js: strike.js is HADB and TOSS. LEVEL_STRAIGHT 2 s wings level after the release (ESTIMATED). OA2 along the egress at Egress range of path, at the release altitude (as OA1).

## Results

## Done

- core/level.js + tests/run-level.mjs (19).

## Next step

- The page: 'level' in MODES and ATK (Attack sub-tab after TOSS), st.level, ENG, PD, limits, the sliders (Release, Run-in, Egress), the map and the side view, the own laser card; then the checks, the cards, the DTC and ROE, LASE (buddy) in orbit.
