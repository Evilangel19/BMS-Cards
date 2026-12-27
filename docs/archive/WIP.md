# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

beta.64: A-G > Strike, the map: threats, ingress and egress (beta.63 is on dev, ce8897d). Then beta.65: the cards.

## Cause and decisions

- User (2026-12-27, 20:58-21:10): ingress = a run-in slider with the reference VRP / VIP as in Pop-up; with a VIP the line VIP - aim sets the release axis. Egress = the Egress card of the attack pages. Threats = the rings and a red line. Extras: OA1 / OA2 in the DTC and the ground check.
- Choices of Claude: OA1 = the first release, OA2 = the egress point (the VRP row is the start of the run-in, so OA1 is not put there too); the PUP row of the reference is set to zero by Apply (a level attack has no pull-up; a PUP left by Pop-up would show on the HUD). Threats: only the PPT of the DTC (what the pilot planned), amber when the planned height is under the lowest altitude of the threat (samAlt, over flat ground: Estimated). Egress straight on until the pilot sets the heading.

## Results

none

## Done

`strikePath`, `vipHeading`, `pathPoints`, `threatsOn`, `pathChecks` (rwyatk.js, 42 node checks); the page: Reference card with Target STPT, VRP / VIP and Run-in, the Egress card, the map, the NAV OFFSETS table, Apply with the offsets (`tools/strike-test.py` 34 checks; weapons, tgtpage, animations, tour, agrules ok; node 91). Real check: EvilIron Snake 6 (Pohang) with the terrain: "Ingress 140 ft below the ground, 5.6 NM from the target" at 500 ft over the target, the aim 3 820 ft from STPT 7.

## Next step

The user looks at it; then publish beta.64 on dev; then beta.65 (the cards).
