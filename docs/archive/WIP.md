# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

Beta 43, the last of the altitudes: MRA in MSL too on the A-G page; the Smart attack card in MSL, the height above the target small (AGL). The side view stays above the target.

## Cause and decisions

A key cell of the Smart card takes a fourth value, small under the number. Elevation not known: AGL only, as before.

## Results

none

## Done

41 and 42 published.

## Next step

Code, tests weapons / smartcard / wpgroups / mav, pictures of Cowboy 6, Weasel 2, a target at sea level.
