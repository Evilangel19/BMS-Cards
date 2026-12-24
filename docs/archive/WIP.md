# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

none

## Cause and decisions

none

## Results

- 2026-12-24: the full suite on beta.30 was stopped by the user after block 1 (`map weapons squadron dtcpage kneeboard perf missiles`: 1 040 checks, 0 failures), because another chat was doing the tests. No result of a full suite after beta.18 is saved in the repository. The logs of beta.31 name `run-bombs`, `agrules-test` and `weapons-test`.

## Done

none

## Next step

none (ask the user before a full suite; it must run on the last beta before the release)
