# Work in progress

The log of the work that is not on `dev` yet. It lives on the branch `wip` and goes with the code: one commit has both. A chat that starts from here reads this file and goes on from **Next step**.

When to save: after each piece that works (also when it is not complete) and before each long check. When the work is on `dev`, the parts below go back to "none".

## Goal

Saves during the work, so that an interruption costs the last piece only (user, 2026-12-24): the branch `wip` with this log, the scripts of the checks on the real flights in `tools/real/`, the project document STATO shorter (its history of the 1.5 betas goes to `docs/archive/`).

## Cause and decisions

- The repository is public: no links to private previews, no names of other people, no BMS data. The Python scripts read the files of the user from a folder outside the repository.
- `wip` is not built by GitHub (`.github/workflows`: only `dev` and `main`). Two fixed names: `wip`, and `wip-calcoli` for a chat that works on a calculation at the same time.

## Results

- none yet

## Done

- the branch and this log
- `tools/real/` written: setup.py, realdesk.py (`Session`), cards.py, compare.py, sheet.py, ground.py, taf.py, speed.py, program/run.sh. Not tried yet

## Next step

- try them from a clean clone with the files of the project (setup.py, then each script), against the results of beta.30: ground.py 69 of 69, taf.py EvilIron 170 of 170, speed.py about 1 exchange for a slider
- then STATO, then everything on `dev`
