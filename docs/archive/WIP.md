# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.99: three faults of beta.98 (the check of 2026-12-30, approved by the user).

## Cause and decisions

1. Level, joined egress: the OA2 of the element is not on the egress of the lead. `computeLevel` does not give `egress`, so `shareEgress` takes a straight line from the release.
2. The spacing of the lead and the element is too short with a short Egress range: `attackTrack` follows the drawing, which ends at OA2 or at the end of the turn. Before: always 15 000 ft after the release.
3. Pages saved before beta.98 keep Turn angle 45 (a default that was never used). Mark of an old set: `egressTurn` without `egressSide`.

## Results

## Done

- The three corrections (level.js `egress`, deconf.js `goOn`, weaponspage.js `oldEgress`); node tests and level, lase, weapons, wpgroups, strike, mission, missions pass.
- The tests that fail: `run-level`, `run-deconf`, `wpgroups-test` (`level-test` failed already).

## Next step

Hammer 1 of PSIKorea, then the version, BETALOG, CHANGELOG, ARCHITECTURE, and publish.
