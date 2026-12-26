# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

Beta.49: the JDAM kit follows the five GBU-31 lofts that the user measured in an ACMI (2026-12-26). Branch `wip-calcoli`.

## Cause and decisions

Beta.47 keeps the heights of the free fall: apex 13-17 kft and time 47-73 s. The game has apex 22-27 kft and time 106-124 s. The JDAM has lift. Decision: a point-mass kit (drag and lift) for the JDAM only. The CBU-105 keeps `stretch`. The slider keeps its meaning: -100 shortest (stretch), 0 free fall, +100 the kit at full.

## Results

Fit on 4f6, 508, 4fd (bank under 7 deg): drag x0.025 of the page law, lift 0.73 g in the climb, 0.54 g in the descent. Apex +-3%, range +-2%, time 12-18% short. The two turning releases (bank -50 deg) are not fit: the bomb curves.

## Done

Test of the measured releases. Lift kit in `bombs.js` (loft only). Legacy tests updated. Lint, format, typecheck, node suite (78 ok) and agrules browser test pass. Version bumped to beta.49. BETALOG and ARCHITECTURE written.

## Next step

The user tries the loft in the game. Then publish to dev (squash merge) with the user's OK.
