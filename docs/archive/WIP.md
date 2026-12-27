# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

Beta.58: a JDAM or CBU kit in a dive falls as long as a free fall bomb (the MRA was too low: kit time 1.6 over the free fall, measured on level releases only).

## Cause and decisions

`jdamZone` used `kitTime(alt)` for every release that is not a loft. Decision (user, 2026-12-27, option A): in a dive the time is the free fall time. Level keeps the measured time. A shallow dive blends from the kit time (0 deg) to the free fall (10 deg, Estimated, no ACMI of a dive).

## Results

Test saved first: 5 checks fail on beta.57 (time of 4 dives = 1.6 x free fall). Fix: diveTime in core/bombs.js; run-bombs 257 ok, node suite 90 ok, lint, typecheck, format ok. Side effect: agrules-test fails on the JDAM at 520 kt, dive 30 check (no blanked line): the free fall impact speed is 1531 ft/s at 4000 ft (1238 at 2000 ft), above the DLZ limit of 1200 ft/s, so the page blanks the DLZ in ordinary dives. Waiting for the user: keep, or no speed limit in a dive.

## Done

Test in `tests/run-bombs.mjs`.

## Next step

Decide the 1200 ft/s limit in a dive (question to the user), fix agrules-test or the check, browser test of Pop-up / HADB, BETALOG, ARCHITECTURE, STATO, publish.
