# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.96: the lead of the deadeye turns onto its orbit (user, 2026-12-30).

## Cause and decisions

- `eyeballPath` had a corner of about 56° on the circle. Now: straight, a turn to the right at Turn G that touches the circle from inside, the circle.
- The TGP is checked on the turn too: hidden in LASER 1 or 2 = red (as before), hidden in the capture = yellow (user).

## Results

- With the mask of the F-16 and the start values the turn is 35-45 s and the TGP is clear. At 10 000 ft and 6 NM the target is hidden 39-44 s, on the straight leg.

## Done

- Module, page, tests.

## Next step

Browser tests, pictures, Hammer 1; publish on dev.
