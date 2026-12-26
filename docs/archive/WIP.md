# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

Altitudes, AGL or MSL (approved 2026-12-26; the reasons are in STATO). 41: "MSL" under the altitudes of the sliders. 42: the elevation of the guns in the minimum altitude of Interdiction and CAS. 43, last: MRA in MSL too, the Smart attack card in MSL with the height above the target small.

## Cause and decisions

`mslHtml` (core/airspeed.js) beside `spdHtml`: the small line under the value (the column is 66 px).

## Results

Flight levels: tactical documents use thousands of feet MSL (ANGELS), FL only for transit and AAR.

## Done

none

## Next step

41: tests bvrpage, missiles, int, cas, tasmo, perf, dead, sead; pictures; publish.
