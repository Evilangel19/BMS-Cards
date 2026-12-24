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

- `bmsdata.js` `parseBombTable` + table `bw`; `core/bombs.js`; `tests/run-bombs.mjs` 28 checks.
- The pages: Auto takes the heaviest bomb of the loadout of every kind; `fallFn` in the three engines; the JDAM / JSOW / SDB glide; the limits of the cue in the Checks card; JSOW / SDB orange on the three tabs and the Weapon settings card; CBU in Auto (lethality not calculated). The selector stays: three classes and Auto (user). SDB glide ratio 8 (user).
- Checks: `npm run check` parts: lint, typecheck, 84 node tests (0 failed); browser: weapons-test, agrules-test. Screenshots looked at: Pop-up with a JDAM, TOSS with a JSOW.

- Auto: the Maverick when there is one (also with bombs), else the heaviest bomb; a line "Auto · NAME" for each bomb when there are two or more (user, 2026-12-24). `tools/agrules-test.py` 5 checks more.

- WCMD class (user, 2026-12-24): the CBU-103 / 104 / 105 are kind `wcmd`, a smooth glide (`wcmdFall`: two power laws of altitude above the target and TAS, fitted to seven level releases of a CBU-105 measured by the user; largest error 14 % on the range, 4 % on the time; the label of the Weapon settings card says the range error). No table. The wind is not in it (user: the kit corrects it). Outside 3 500-30 000 ft or 325-560 kt TAS, or with a dive or a loft: a line in Checks ("The kit glide is an estimate and is not measured here"). The other CBUs and the C2 fuze mode of the page are as before. `tests/run-bombs.mjs` 34 checks; agrules-test 2 checks more.

- Manual check (user, 2026-12-24): no release table for the CBU in the manuals; TO 4.2.9.8.2 gives the WCMD DLZ blanking (Mach 0.5-1.5, bearing over 45 deg, altitude under the burst altitude). Mach 0.5-1.5 added to the WCMD in `guidedBlank`; the AOD error of a glide weapon says the glide is longer than the dive line.

## Next step

- the full browser tests of the pages touched (terrclear, tour-test) before the merge; the user guide (A-G page) and the BETALOG / CHANGELOG at the publication; the user: 4 test releases (GBU-12, GBU-31, CBU-87, Mk-84) for the drag and the HUD upper range tick for the JDAM glide.
