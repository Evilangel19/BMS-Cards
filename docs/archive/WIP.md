# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.120: the Smart AAR card after the second flight of the user (2027-01-02).

## Cause and decisions

The heading to the turn was on the side of the other leg: now beside the range of the turn. The hold is at the ARIP in the drawing. The caption says when to leave the ARIP (MAX DME when the largest distance comes within 30 s of the best moment). Open, waits for the user: the altitude and the speed of the tanker with a client from `refuel_altitude_ft` / `refuel_speed_kts` of the aircraft that receives (Sim/Acdata), not 22,000 ft for all.

## Results

## Done

The card, the Procedure line, the classic card, the tests.

## Next step

The ok of the user: then the receiver values, the beta number, BETALOG, publish.
