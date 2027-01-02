# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.121: the rendezvous at a speed that the aircraft holds (user: the 400 KTAS are too much for a loaded A-10).

## Cause and decisions

`rvSpeeds` (core/aar.js): 400 KTAS, or 95 % of the top speed at MIL at the altitude of the join (`topMil`, core/airperf.js). Found: `fuelFor` of Performance keeps the aircraft of the flight that was there when the page was last open, so the onload that the datacard takes (On board column after a Refuel steerpoint) can be of another aircraft. The test for it fails now.

## Results

## Done

## Next step

`fuelFor` and `topMil` with the aircraft and the load of the flight chosen; then publish.
