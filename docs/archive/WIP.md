# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.105: Lightning 2 (Bear Trap) had 2 430 kt on the datacard and on the map while it goes to its hold (user, 2027-01-01).

## Cause and decisions

- The save has times, not speeds. It puts the arrival at a hold from its push, back: it can be a few seconds after the steerpoint before it, or before it. 24 holds of 407 in five campaigns.
- To a hold only: over the maximum speed of the aircraft (VCD MaxSpeed), or no time = its cruise (UCD MoveSpeed). The other legs keep the speed of the plan: the pilot needs it for the time on target.

## Results

## Done

## Next step

- The correction, the tables of the tests made again, the golden test.
