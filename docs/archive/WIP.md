# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.39: the six medals and the ten officer ranks of the pilot window, drawn again after the real ones (user, previews approved 2026-12-26).

## Cause and decisions

- The old eagle of the Air Medal was a heraldic one with a shield: the real medal has a diving eagle with a bolt in each talon. The other pictures were flat icons too.
- All in `core/medals.js`, as before: only SVG in code, no picture files. One method for the relief (`metal`: gradient, blur, `shape`, `cut`).
- Oak leaves: the seven-lobed leaf of the insignia, not a natural leaf (user). The same leaf for the major, the lieutenant colonel and the Longevity ribbon.
- Distinguished Flying Cross in bronze (it was gold), Longevity ribbon with four turquoise stripes (it was wrong).

## Results

six medals 1.7 ms to write, about 160 kB of SVG in the page.

## Done

The drawings; node tests, lint, types.

## Next step

Look at the pilot window in the browser, `tools/squadron-test.py`, then publish.
