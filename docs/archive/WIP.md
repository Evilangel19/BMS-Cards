# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

Beta.50: ROB of JSOW and SDB, impact option and spacing of JSOW and WCMD (user, 2026-12-26).

## Cause and decisions

TO 4.2.9.7.5.1-3, 4.2.12.2.4-5, 4.2.12.2.2 (WCMD azimuth: bearing from magnetic north, so the magnetic choice of beta.48 is right). ROB = the last leg on the azimuth is at least ROB long. Impact option: single, side by side, tandem; spacing 0-9999 ft, target in the middle. SDB ROB limits not in the TO: JSOW-C values, Estimated. Spacing default not in the TO: Estimated.

## Results

none

## Done

core/azimuth.js: `azPlan(..., rob)`, `robLimits`, `impactPoints` + tests (23 ok).

## Next step

Page: ROB slider (JSOW, SDB), impact option and spacing (JSOW, WCMD), two impact points and footprints on the map, row IMPACT; browser check; publish as beta.50.
