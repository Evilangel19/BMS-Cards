# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.97 (user, 2026-12-30): the A-G attack pages slow with the heading; the check of the laser codes on the datacard. The egress with G and curve (Pop-up, HADB, TOSS as Level) is a beta of its own: the plan waits for the user.

## Cause and decisions

- Heading: `objPic` (the buildings under the Impact pattern, beta.82) made a PNG of 2160 x 1040 at each degree: 145 ms of the 250 ms of a step (Hammer 1, PSIKorea). The canvas goes in the page as it is.
- Laser codes: `codeOk` was only on the A-G pages. Now also the CONF-LSR and B. CODE cells and the DTC page; the mirror does not write another code.

## Results

- Before (median ms of a step of the heading): Pop-up 257, HADB 243, TOSS 241, Level 196.

## Done

- The tests that fail (weapons, seat, dtcpage).

## Next step

The corrections.
