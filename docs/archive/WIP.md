# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.92: the corrections of the check of beta.91 (Level) and of the loadouts. The list is in STATO, "In corso".

## Cause and decisions

- The save of 14:11 had lost the TOSS branch of `results()` (weaponspage.js): put back from `dev`; `weapons-test.py` now looks at its rows.
- `level-test.py`: the lead must turn left before the checks of Mirror and of the ridges.
- `setElev` clears the heights of the laser line of sight too.

## Results

- `level-test.py`: all OK.

## Done

- ATFLIR, AAS-38, BL-755; Mirror, one egress, ground under the egress and on the laser line; wind, last line and clouds of the cards; OA1 of the side view, legend, orange tab, laser off 2 s after the impact, laser timeline.

## Next step

HARM > DEAD with Level, CHANGELOG, guide; then `npm run check`, the browser tests of A-G, the cards looked at, and publish.
