# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.85: the A-G pages and their cards agree (check of 2026-12-29 on the real flights).

## Cause and decisions

- Strike never read the elevation of its target: `compute()` ends before `loadElev`, `tgtElv()` gave the height kept by another page.
- User, 2026-12-29: the ROE of a Smart mission card of an attack follow the attack of the card; the datacard changes only with Fill datacard. OA1 of HADB / TOSS at the ingress altitude (it was put to 0 because it is on the PUP).
- A CAS or a kill box flight keeps its own rules on the card, with the minimum release of the attack.

## Results

## Done

## Next step

The corrections, then the minor points (NM, thousands, AGL / MSL, VIP / VRP, DEAD weather, Target ELEV, weapons-test).
