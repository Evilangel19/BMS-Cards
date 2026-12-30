# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

The documents of the release 1.5 (user, 2026-12-30), then a check of the pages and the cards rendered. Before the merge the user gives new pictures.

## Cause and decisions

- BETALOG and ARCHITECTURE: the numbers of the ballistic models are out; they are only in the comments of the code.
- `docs/img/ag-sead.png` (Spade 3, EvilIron) and `docs/img/ag-strike.png` (Cajun 7, PSIKorea, with a made-up load of Mk-82 SE) are provisional.
- Strike, Fragments clear: its MSL was over the last elevation read by an attack page (`el.tgt`); now `tgtElv()`.

## Results

## Done

- CHANGELOG (highlights, New / Changed / Fixed), guide and PDF, README, ROADMAP, BETALOG and ARCHITECTURE cleaned.

## Next step

The pages and the cards rendered and looked at; then publish.
