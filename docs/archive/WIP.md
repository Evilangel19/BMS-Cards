# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

Saves during the work, so that an interruption costs the last piece only (user, 2026-12-24): the branch `wip` with this log, the scripts of the checks on the real flights in `tools/real/`, the project document STATO shorter (its history of the 1.5 betas goes to `docs/archive/`).

## Cause and decisions

- The repository is public: no links to private previews, no names of other people, no BMS data. The Python scripts read the files of the user from a folder outside the repository.
- One history file in Italian (`STATO-1.5.md`): a copy of the working document, without the links to the private previews. Its betas are in English in BETALOG.md.
- This log is on `dev` too, empty: so a merge in the two directions needs no exceptions and no forced push.

## Results

From a clean clone (`git clone -b wip`), `npm ci` and `setup.py` on the files of the project: READY in 5 seconds, `npm run check` 83 passed, 1 skipped, 0 failed. Then:

- cards.py + compare.py, two flights, beta.29 against beta.30: only the Smart mission changed, as known
- ground.py, three flights, 9 cases: 9 as counted
- taf.py EvilIron: 170 of 170
- speed.py KoreaU2 Cowboy 6: 0 or 1 exchange for a slider, the page at rest at once
- cards.py --modes and sheet.py: the three attacks of Lancer 2, looked at

## Done

- the branch and this log
- `tools/real/`: setup.py, realdesk.py (`Session`), cards.py, compare.py, sheet.py, ground.py, taf.py, speed.py, tried
- `docs/archive/STATO-1.5.md`, the short STATO (written, to be uploaded after the push on `dev`), the pointers in ARCHITECTURE and tests/FIXTURES.md
- `tools/real/program/run.sh`: written, the first run (build included) in progress

## Next step

- read the result of program/run.sh, correct it if needed
- publish on `dev` without a new beta, then upload STATO
