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

- core/level.js + tests/run-level.mjs (19). v.diveAngle 0 and v.level (the escape goes on level, no pull-up).
- The page: 'level' in MODES and ATK, st.level, ENG, PD, limits, the Release / Run-in / Egress cards; NAV OFFSETS (no PUP; OA1 on the release point at the release altitude, oa1Top() false for Level); results (tiles, kv, turn), MRA, escape; the map with no page error (checked on PSIKorea Hammer 1, GBU-10).
- Level legend; LASE (buddy) in orbit as HADB (orbitLase); cardInfo, card rows, key and foot of LEVEL; ROE block LEVEL (agrules: ceiling 1 500 ft, AFMAN 6.5) and Edit opens Level; kits never orange on Level.
- Checks: own laser (levelLaser / levelChecks: mask along the turn, TGP range, pod top altitude; the rows LASER, TGP RANGE, TGP MASK); cloud under the release with a laser-only bomb; yellow: miles inside the WEZ of a SAM PPT. Checked: 180° turn at 8 000 ft hides the target 21-27 s after the release; 30 000 ft AGL is over the 25 000 ft MSL of the AN/AAQ-14.

## Next step

- Check in the browser: Split + LASE in orbit, Apply (DTC rows, weapon settings), Fill datacard, Smart card / Smart mission / classic card of Level; then tools/level-test.py, ARCHITECTURE, publish.
