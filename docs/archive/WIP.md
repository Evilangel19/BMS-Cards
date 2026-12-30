# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.93: Deadeye in Level only (design in the project, `claude/DEADEYE.md`). First the correction of the classic attack card.

## Cause and decisions

- Classic attack card: the ground of the side profile was the lower edge of the drawing, on all the attack pages. Now 26 px above it (`QG`, atkcard.js).
- Deadeye: planning sent to the user, not approved yet. No code before the approval.

## Results

- With the straight egress of Level, the pod of the lead loses the target too early: 20 000 ft, 450 KTAS, left 90°, Spacing at most 26 s; the least one is 34 s (capture 20, laser start 12, 2). An orbit after the turn (target on the right) is the proposal.

## Done

- The card, with its check in `level-test.py` (all OK).

## Next step

The answer of the user on the planning, then the preview.
