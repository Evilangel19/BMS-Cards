# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

Beta.119: Performance > AAR with the tanker as BMS 4.38 flies it (a recording of the user with two KC-135R, and the posts of the BMS developer of the tanker code).

## Cause and decisions

- The page put the tanker on the line of its two steerpoints, already on the course of the first leg as it passed the anchor: 8 NM from its real place, to the side.
- `TANKER_RULES` (rules/tankers.js): all that changes with the next update of BMS. Measure again with a new recording then.
- User: no oval in the caption of the card (the length of the legs), the hold at the ARIP with its minutes, the POINTS block back, no line in the guide about tankers that circle.
- RV GOLF: the place at a time stays an estimate, with a note in the Checks.

## Results

- The four points where the turns of the tanker began and ended: within 0.5 NM of the recording.

## Done

- Maths, page, cards, wind, node and browser tests.

## Next step

- Look at the cards on real flights; docs; publish.
