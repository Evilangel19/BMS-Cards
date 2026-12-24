# Work in progress

The log of the work that is not on `dev` yet. It lives on the branch `wip` and goes with the code: one commit has both. A chat that starts from here reads this file and goes on from **Next step**.

When to save: after each piece that works (also when it is not complete) and before each long check. When the work is on `dev`, the parts below go back to "none".

## Goal

Saves during the work, so that an interruption costs the last piece only (user, 2026-12-24): the branch `wip` with this log, the scripts of the checks on the real flights in `tools/real/`, the project document STATO shorter (its history of the 1.5 betas goes to `docs/archive/`).

## Cause and decisions

- The repository is public: no links to private previews, no names of other people, no BMS data. The Python scripts read the files of the user from a folder outside the repository.
- `wip` is not built by GitHub (`.github/workflows`: only `dev` and `main`). Two fixed names: `wip`, and `wip-calcoli` for a chat that works on a calculation at the same time.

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
- `tools/real/program/run.sh`: written, not tried yet

## Next step

- try program/run.sh
- STATO: the history of the betas to `docs/archive/STATO-1.5.md`, the document short
- a pointer to `tools/real/README.md` in tests/FIXTURES.md and ARCHITECTURE, then everything on `dev` without a new beta
