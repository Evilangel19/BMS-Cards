# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

The last thorough check before the merge on main: faults, missing things, texts that do not agree, wrong data (user, 2026-12-31). Beta 1.5.0-beta.104.

## Cause and decisions

- Map: in 280 of 290 brigades of five campaigns the brigade is on the point of one of its battalions, and its symbol covered it. The brigade now stands above the battalion (CSS class `up`), at the three sizes of the symbols.
- A-G: with a JDAM, Level or TOSS -> Pop-up or HADB stopped with an error (`zoneSync` wrote the slider of the page before). Found with random values on every slider.
- Datacard: the JTAC of 7 CAS flights of 24 was a brigade, named "Battalion". A brigade is never a JTAC or a target; its battalion is. The lists of units of Strike and Target do not count it either.

## Results

- One page per kind of flight (210 kinds, 4 campaigns, 6 tabs): no broken text, no page error.

- Random use of all the pages (3 campaigns, 4300 actions) and of the attack pages (756 states): one fault, the JDAM one. The memory goes back after a collection: no leak.
- The flight plans of 546 flights: times, distances, speeds and fuel agree with the save; the odd ones are odd in the save.
- Every name in bold of the guide, README and CHANGELOG is in the program.
- Strike: "12 of 6 bombs" is now "12 bombs (6 needed)".

## Done

- The three corrections above, with tests (`run-coalitions`, `level-test`, `tacref-test`).

## Next step

- Random values on the attack pages again, then the audit of the other areas.
