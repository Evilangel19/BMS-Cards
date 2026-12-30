# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.95: the faults found by the check of the betas 89-94 (user, 2026-12-30).

## Cause and decisions

1. Level split in two attacks: `attackTrack` (deconf.js) takes the aircraft down to `egressAltitude` (2 000 ft, a default that Level does not show) and does not know the turn. For Level: the drawn egress, at the release altitude. Also for `laseClose`.
2. Smart card of the deadeye: the line of the calls is cut. Two lines.
3. Classic card of the eyeball: the Laser value is over its label.
4. Classic card of LASE on Level: no name of the page ("undefined").
5. `BOMB_RE` of weaponspage does not know BL-755 (and other bombs of the WCD): "No bomb in the loadout" with C2.
6. "15 SECONDS" of the deadeye: the laser start of the bombs of the element, 15 s or more; no call when the fall is not longer (user approved).

## Results

## Done

- The tests that fail: `tests/run-level.mjs`, `tests/run-deadeye.mjs`, `tools/level-test.py`.

- The six corrections; node level 29, deadeye 28, browser level all ok.

## Next step

The browser tests of the A-G pages and cards, the pictures, Hammer 1 (PSIKorea); then publish on dev.
