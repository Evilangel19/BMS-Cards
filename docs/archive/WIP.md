# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.103: five faults found by the user (2026-12-31).

## Cause and decisions

1. Weapon list: with the gun (or the rockets) chosen, the Auto line takes the name of the weapon shown (`bombSel().label`).
2. Impact azimuth of a JDAM or a CBU with the kit in a dive: the release is at the edge of the zone, so any turn is longer than the reach and every azimuth is refused. Only the results said it.
3. GBU-24: out of the fragment classes. The WCD gives the GBU-24/B the BlastRadius of the Mk-84 (550). GBU-24A/B and GBU-27 have the warhead of the GBU-10G/B, which has the class: 2 000 lb, Estimated.
4. Strike tab: the airbase and the target are read only by the Strike page; from another page the tab uses the old ones.
5. Strike egress: with a wide turn OA2 is inside the circle and `turnTo` gives a straight line. OA2 goes out along the egress heading to the first point that the turn reaches.

## Results

The five tests pass; the pages looked at on Hammer 1 and Cajun 7.

## Done

The five corrections, version, BETALOG, ARCHITECTURE.

## Next step

The full suite, then publish as beta.103.
