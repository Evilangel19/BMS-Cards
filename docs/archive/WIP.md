# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.107: the enemy units and flights as BMS shows them (user, 2027-01-01; the project is in STATO, variant B).

## Cause and decisions

- The save has two levels: spotted (low byte of `spA`) and identified (high byte). BMS shows a ground unit or a ship only when identified, and a fixed SAM (UCD MoveType 0) always; a flight only spotted is a triangle. Checked on the pictures of the user with four saves.
- `mapUnits` masks the units that are not known (`unk` when spotted): name, kind, ranges. So they go out of WEZ, SEAD, DEAD, AUTO > PPT. The unit that the plan of the flight names (`tid`) is not masked (third argument: the flight).
- FLOT and the threat axis of DCA / OCA use the old rule (`spot0`, `real`): user. TE and QRA as before.

## Results

- 290 flights of 7 saves, beta.106 against this: FLOT, threat axis and TE the same; only the names of battalions that are not known change, and the WEZ of KoreaU2 (fixed SA-5, 1 minute).
- Pages (1,700 looks) and cards (about 1,000) of 130 flights searched for the names and types of the units that are not known: none. Random use: no error.

## Done

## Next step

- The code, page by page, then the check.
