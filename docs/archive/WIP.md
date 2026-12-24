# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

(wip-calcoli) All the bombs of the BMS files on Pop-up, HADB and TOSS, not only the three classes: the table from the WCD, the kinds (free fall, CBU, JDAM, IAM), the glide of JDAM / JSOW / SDB with the limits of the manuals. Decisions of the user, 2026-12-24: see STATO.md (project), "Bombe di Pop-up / HADB / TOSS" and "IAM a planata".

## Cause and decisions

- The fall of the pages (popup.js bombFall) has no weight and no drag per weapon: the model is low / high drag only. The WCD has an integer Drag with no scale and the link to the SWD is not reliable (Mk-84 points to a missile), so the drag per weapon stays the same until the user measures releases (GBU-12, GBU-31, CBU-87, Mk-84).
- Glide is ESTIMATED: IAM ratio = WCD Range / 40 000 ft (the JIZ ceiling); JDAM ratio 2.5 (the WCD Range of 2 NM is not a glide range) until it is read on the upper range tick of the HUD in the game.
- Limits: JIZ (IAM) and DLZ (JDAM) blanking from TO 1F-16CMAM-34-1-1 4.2.9.8.2 and Training Manual 15.1 (`guidedBlank`). JSOW and SDB: TOSS and Pop-up / HADB orange (user).
- GBU-15 and the napalm / FAE bombs are 'other' (not calculated) for now.

## Done

- `bmsdata.js` `parseBombTable` + table `bw`; `core/bombs.js` (kinds, glide, fallOf, guidedBlank); `tests/run-bombs.mjs` 19 checks; lint, typecheck pass.

## Next step

- the pages: choose any bomb of the table in `bombSel` (weaponspage.js), the glide in the side view and the results, the orange for JSOW / SDB, the CBU lethality and escape; then the browser tests of the three pages.
