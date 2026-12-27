# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

none

## Cause and decisions

beta.60: Pop-up, HADB and the lethality used the old free fall (range 8-18 % short in the dives of the ACMI). One free fall for low drag, in `bombFall`. High drag in a dive keeps its model: no measured release. Loft at 45 deg: stays Estimated (user).

## Results

none

## Done

none

## Next step

Fix `bombFall`, node suite, agrules / weapons in the browser, documents, publish.
