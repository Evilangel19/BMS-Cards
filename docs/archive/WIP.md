# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

## Cause and decisions

## Results

## Done

## Next step

## beta.76 (wip, 2026-12-28)

- Goal (user, 18:43): Strike lines: the member shown one line (run-in thick, egress thin), the others white, release a blue dot (white for the others), VIP as on Pop-up; cards: the others thin and solid; check the release point; split from a common PUP (Split point slider, written in the DTC); trail one after the other, abreast together, both straight from the PUP; cross: the last member extends and crosses; side columns as on Pop-up.
- Done: `splitPoint`, `splitLeg`, `CROSS_ANGLE` 45° (Estimated), `strikePath({via})` with `final`, final-run check 2 NM, `splitChecks(M, [start, PUP], together)`; skCalc with the lead; Split point slider (2-10 NM, default 4); PUP row in NAV OFFSETS / DTC; map, runway pattern and cards redrawn; Strike map lower so the centre column fits the window. Release point checked: 3 607 ft, 6.6 s at 500 ft / 520 KTAS (Mk-82 SE, measured model), the same as the fall model.
- Tests: rwyatk 66, strike-test ALL OK. Next: the other browser tests, then publish.
