# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

The checks before the release 1.5 (user, 2026-12-30): the test of the A-A page, the full suite, the cards on real flights.

## Cause and decisions

- `bvrpage-test.py` looked for "nm"; the tile of the MAR says "NM". Only the test was wrong.
- The cards of a rocket pass had the lines of a bomb (BOMB, AD1 SAFE, MRA): since beta.74 the rockets have their own fall, and the card looked only for the gun and the Maverick (`v.msl`). Now ROCKETS, RELEASE (slant range) and RECOVER.
- Smart attack cards: a peak at the target had its first digits under the triangle. `scTerrain` takes `keep`; the label of such a peak comes after the names of the attack.

## Results

Full suite on beta.99 with the test corrected: 77 tests, 0 failures (map and terrclear on the 2nd run). `squadron`, `briefing` and `tacref` were skipped there and pass on their own. `theater` is skipped: no Balkans files.
Cards looked at: Hammer 1 (four attacks, one and split), Troll 2 and Goblin 1 (rockets), Mohawk 7, Jump 4 and Hornet 6 (Harpoon).

## Done

The three corrections, on `wip`.

## Next step

Publish as 1.5.0-beta.100 when the user says so, then the documents of the release (guide, CHANGELOG, README, ROADMAP).
