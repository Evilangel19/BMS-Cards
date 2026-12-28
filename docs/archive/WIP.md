# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

beta.73: the four points of the review of 71-72 (range model from the bomb; split from the VIP as a fan, user 2026-12-28; a failed airbase read tried again; RBK-500 out of Strike).

## Cause and decisions

- VIP fan: #1 straight; Abreast / Cross members by a turn point on the formation heading; Trail straight. The first nm after the VIP is not a "same place" fault (the flight is in formation there).
- Found: `refresh` kept the panel of the old mode after a mode change by setState (the old strike test read Strike's ripple box and passed).

## Results

rwyatk 56, strike 66, tasmo (tab order with Strike), weapons, agrules, tgtpage, card, smartcard, tour; node 93.

## Done

Code and tests.

## Next step

Publish beta.73 on dev.
