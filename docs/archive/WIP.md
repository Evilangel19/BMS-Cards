# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

High drag bombs: one model measured with the ACMI of the user (Mk-82 AIR, Mk-82 SE, BLU-107 Durandal), the limits of the manuals stay (user, 2026-12-28).

## Cause and decisions

The old page model was 25-35 % short on range (a constant deceleration of 140 ft/s^2 with no delay); the TOSS physical model was 2-4 times too long. AIR and SE fit one set (see `claude/ACMI-MK82-AIR.md`); the Durandal does not (own law, Estimated). Only the fall changes: envelopes and limits stay. Branch `wip-calcoli` stays isolated, no push to `dev` (user). `origin/wip-calcoli` is an old state (beta.31): no force push, the code is local until the user decides.

## Results

## Done

`highDragFall`, `durandalFall`, `dragModelOf` in `core/popup.js`; Strike uses `dragModelOf` (page and fragments); tests on 17 AIR / SE and 8 Durandal releases in `run-bombs`; `run-popup` expected value updated (PUP east 88432.7).

## Next step

More ACMI: Durandal above 5 000 ft, SE / AIR above 16 kft; the user tries the pages in the game. Then export to `dev` (another chat).

## Rockets: flight model from ACMI (M151)
- Goal: replace the dive-line RELEASE and the 3 NM limit of the rocket card with the flight of the rocket.
- Cause: ACMI (48 M151 rockets, 6 profiles) shows rockets fall under the aircraft dive line; the 3 NM limit was Estimated and too low.
- Decision: `rocketFall` in core/rocket.js (point mass, boost 2135 ft/s along the flight path, drag 7.0e-5 x density x v^2, 30 s BMS life). rms 5.9 %. Estimated for other rockets.
- Done: model, rocketChecks (range, time, red only if still in the air at 30 s), card rows RELEASE and FLIGHT, tests, browser test.
- Next step: user test in the game; more ACMI of dives at 2-3.5 NM.
