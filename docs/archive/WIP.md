# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

beta.66: A-G > Strike, the cards: classic and Smart for each seat (the member's own drawing clear, the others faded), with the terrain, the routes, the map (ingress, runway, sections, impacts, egress), the times, OA, headings, speeds. beta.65 is on dev.

## Cause and decisions

none

## Results

none

## Done

Names in FF_RE / JDAM_RE / BOMB_NAME / isGuided, tests (278), BETALOG, ARCHITECTURE, version.

## Next step

Publish on dev.
