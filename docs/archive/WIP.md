# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

beta.65: A-G > Strike, the split of the flight (as Pop-up: up to four members, one for each runway section) and the cards, each card for its seat (beta.64 is on dev).

## Cause and decisions

- User (2026-12-27, 21:18-21:30): the flight splits as in Pop-up, up to four members, one for each runway section; each member has its own full profile. The members cross the airbase in trail, abreast or cross (two different directions in and out, the paths cross; the user sends a picture as an example). Cards for each seat: classic and Smart Strike, with the terrain, the routes and the map (ingress, runway, sections, impacts, egress), the member's own drawing clear and the others faded; the times and the values the pilot needs (OA, headings, speeds...). The cards ask for the seat as the attack cards do.
- Proposal: beta.65 = the split and the formations (page, map, checks of the fragments between members); beta.66 = the cards. A preview first (complex page).

## Results

none

## Done

Names in FF_RE / JDAM_RE / BOMB_NAME / isGuided, tests (278), BETALOG, ARCHITECTURE, version.

## Next step

Publish on dev.
