# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.87 on `wip-calcoli` (user, 2026-12-29 23:17-23:37): the laser of the A-G pages. Weapon settings: a "Laser · TGP" part with the TGP code, the LST code and the laser start time (DTC section Laser: LaserTGP, LaserLST, LaserST; written by Apply; the TGP code goes on the datacard too, the CONF-LSR of the seat; 1688 when the DTC has none). A laser weapon (Paveway, KAB-L, BGL, GBU-49, GBU-54, AGM-65L) with no TGP on the aircraft that lases: red (Weapon row and a line); with a JTAC (CAS flight) a yellow line, ask the JTAC (radio menu 5). Maverick boresight (the handoff with the TGP) dimmed with no TGP. Start time: Paveway II 12 s, III 20 s, the others 8 s (user). Beta.88 after: buddy lasing of the bombs.

## Done

- core/laser.js + tests/run-laser.mjs (24); weaponspage: lzKind, lzLoad, lzStart, lzCheck, lzWrite, lzCard, the rows and their inputs, the Weapon row red, the yellow Checks lines (AGC.amb), the boresight dimmed; pages.js deps.jtac. Cards: a Laser row on the classic attack card, LASER at the start of the last line of the Smart card.

## Next step

- Browser test (weapons-test: red, yellow, Apply writes the Laser section and the datacard), screenshots, publish as beta.87.
