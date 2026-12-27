# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.59: the unit symbols after APP-6 / MIL-STD-2525 on every page (user: before / after table approved 2026-12-27).

## Cause and decisions

- Rocket was the sign of a mortar; SHORAD and AAA were the same at the size of the map; SAM had no missile; brigade and battalion looked the same; A-G > Target had its own drawings.
- A neutral country was red: the map looked only at "ally". Never seen in the 11 campaigns.
- The LHD had the sign of a carrier and some carriers had the sign of a ship: the sign now follows the category, not the list of the carriers.
- User: X on a brigade, no mark on a battalion; CSG, ARG, SAG with the three task force signs in the rectangle; MV and an unknown ship = anchor; the submarine with a periscope; one sign for all the warships.

## Results

Legend: all the units, no "+ n more" (no letters any more). The colours of `symbolSvg` are attributes: its <style> coloured the other frames of the briefing palette.

## Done

`core/mapsymbols.js` (one source of paths), map, legend, briefing, TacRef, Interdiction / CAS, A-G > Target; node tests, briefing test, pictures of Bear Trap (56 units in one place).

## Next step

The user looks at the pictures; publish on dev only after the ok.
