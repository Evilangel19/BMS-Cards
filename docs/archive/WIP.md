# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.34: the planning of STATO ("PLANNING, beta dopo la 33"), with its blocks A, B, C and D as they are written there, plus **block E** below (approved by the user, 2026-12-25). No code is written yet.

**Block E. KCAS of the cards: the elevation of the target, and the speeds that are still TAS** (found in the review of beta.33).

## Cause and decisions

Block E, fault 1: the elevation of the target (`app/js/core/weaponspage.js`, Pop-up, HADB, TOSS).

- `tgtMsl()` (used by `kcasAt` and `spdEm`) reads `el.tgt`, the elevation read last for the page. `elevReady()`, which the cards and Apply wait for, fills `ELP` (by place), not `el`. So the KCAS is worked out at 0 ft, or with the target of the other role.
- Correction: `tgtMsl()` takes the elevation from `elv('tgt')`, which reads `ELP` by place first (the same correction as the NAV OFFSETS in beta.30). The formula of `core/airspeed.js` is right: do not change it.
- To look at, same cause: `compute()` gives `el.tgt` to `agChecks`, `guidedOf` and the Maverick shot. For the role that is not shown it is the target of the other role. Measure first; correct only if a check or a card changes.

Block E, fault 2: speeds that are still TAS without a name. Text only, no calculation changes.

- DEAD, Shot panel (`deadpage.js`, `P.gs + ' kt'`): `P.kcas` and "KCAS", as the rest of the page.
- QRA, warning "No intercept within 90 minutes" (`qra.js`, `S.vi`): KCAS at `S.ang`, as the DASH of the card.
- Target, the drone filter with `'GS ' + D.spd` (`tgtpage.js`): it is the TAS of the release, not a ground speed. Write `D.kcas` and "KCAS", as the other filter.

## Results

Fault 1, measured on beta.33 with the DTC of the tests, target STPT 5, a terrain at 5 000 ft that answers after 700 ms (`wpPage.setElev`):

| Case                                    | Card, Ingress / Release         | Correct   |
| --------------------------------------- | ------------------------------- | --------- |
| Page at rest                            | 485 / 476 KCAS                  | 485 / 476 |
| Card made just after a change of target | 517 / 507                       | 485 / 476 |
| Apply just after a change of target     | 517 / 507, kept in the datacard | 485 / 476 |

Split flight, the two targets at 0 ft and 5 000 ft: the two cards both follow the target of the role shown (517 and 517, or 485 and 485). About 6 kt for each 1 000 ft of elevation of the target.

## Done

none

## Next step

1. Blocks A to D: as in STATO.
2. Block E: first the test that fails, in `tools/wpgroups-test.py` beside the checks of the ground of beta.30 (the terrain that answers late): a card and an Apply just after a change of target, and the two cards of a split flight with two targets of different elevation. Then the correction, and the three texts.
3. Checks of block E: `run-airspeed`, `run-agrules`, `run-qra`, `tools/wpgroups-test.py`, `tools/weapons-test.py`, and the browser tests of DEAD, QRA and Target.
4. In STATO: add block E to the planning; the line "In corso" names only A, B and C, the blocks are A to E.
5. After the publication the user has the beta reviewed in another chat.
