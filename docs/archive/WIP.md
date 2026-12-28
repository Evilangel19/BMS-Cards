# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

beta.69 (A-G > Strike, user 2026-12-28): orange page without high drag bomb or runway; the map head of the Horizontal envelope with Edit points (drag VRP, OA2); centre column sticky; Aim slider that stops; run-in, egress, arrows and enemy units on the runway pattern; the other members of a split in colours; arrows on the map; animations. Then beta.70: Smart mission card with the plan view, Smart Strike card with the map of the Smart Target size and the runway under it, routes and speeds on each axis.

## Cause and decisions

- Aim slider: `skSig` held the kind of the aim; going to another runway or the taxiway built the panel again under the pointer. The names of Run from are now set in place.
- Edit points: the VRP can go on both sides of the runway, so Attack angle is -90° to 90° (minus to the left).
- `SKPIC` key with the place of the objective (two made-up airbases with one id gave the old picture).

## Results

Aim slider, 4 members: about 10 ms of Strike work a step (compute 3, map 5.5, canvas 0.7, results 0.5). Tests: strike 60, weapons, tgtpage, animations, tour, agrules, card, smartcard; node 93.

## Done

beta.69 published. beta.70 code and tests (strike 61).

## Next step

Publish beta.70 on dev.
