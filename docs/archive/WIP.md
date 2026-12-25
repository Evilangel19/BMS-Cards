# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1. Map > Filters > Display (all but MSA and Enemy radar coverage): the drawings must be easy to read on the light maps with the BMS colours (user, 2026-12-24: "some are not very readable"). Before / after pictures for the user before it goes to `dev`.
2. Then the full browser suite (70 tests, on beta.31 with the correction of point 1), in four blocks; the result of each block is written here.
3. (user, 2026-12-25 01:03) The look of the Display filters is approved. The classic cards with the map get the same correction. Then all goes to `dev` as beta.32.
4. (same message) The loading bars (for example when the tiles of the map load): at the bottom centre, not at the top; and not "too sensitive": change the timing of when they show. In the same beta.

## Cause and decisions

- The blocks of the suite (`python3 tools/run-all.py -j 2 <names>`):
  1. `map weapons squadron dtcpage kneeboard perf missiles`
  2. `aar agrules animations ato briefing busy bvrpage card cardaudit cardlook cas config csp datacardpick dca dead docs edit folder import int`
  3. `kneeboard-desktop l16 loadout mapcache mapoffs mapspeed mav mission missions motion msa notes objects oca okb pilotmenu qra remember roeag roesop satprovider`
  4. `sead seat seatdtc settings sitlines skypic smartcard squadron-scale tacref tasmo te terrain terrclear terrmax tgtpage theater tour training weather wez wpgroups`

- Cause (point 1): the pages draw their lines without an outline and the names on a half transparent box (`drawLeaflet` in `core/aakit.js`, `seadpage.js`, `deadpage.js`, `.sdtag` in `style-12.css`). On a dark map it is good; on a light one the thin lines are lost and the coloured text is on grey. The flight plan is easy to read because it has a black outline there (`PAL.game`).
- Decision: on the light maps the same colours (so the legends stay true) with a dark outline, and the names on a full dark box. The dark maps do not change.

- Loading bars, today (measured on the BMS map of a real campaign): "Drawing the map…" comes at 18 movements out of 18 and stays 0.8 to 1 s, also when the drawing is over at once (`heavyMap` in `core/mapview.js`: shown at the first sign of a movement, for every picture of the game). There are two bars: `#busybar` (top of the window) and the one in the message over the map (`#mpnote`).
- Decision: one bar, at the bottom centre. It comes when the work is not over after 1 s (below that a person does not need it: Nielsen, response times), it stays 0.7 s at least. The map: its tiles say when they start and end; the bar before a movement only when the last movement froze the window for 1 s or more. A long work asked with a button (cards, kneeboard) shows it at once, as now.

## Results

Before, 12 drawings of real flights on a light chart (`Amber 5` DCA, `Gator 4` OCA, `Harrier 3` TASMO, `Claw 6` and `Lightning 5` Interdiction, `Lancer 2` Pop-up / HADB / TOSS and tanker, `Spade 3` SEAD, `Plasma 7` DEAD, `Jackal 6` CAS). Hard to read:

- the dashed lines: COMMIT, HARDWALL, THREAT, the CAP rings (DCA), the 40 NM ring (OCA, TASMO), the FLOT and the pattern (Interdiction, CAS), the turns of the tanker
- the names of the SAMs in dark red on grey (SEAD, DEAD), the other coloured names on grey (all)
- the numbers of the keypad of the kill box
- not a Display filter, same reason: the SIT lines of the F-15 in white: no outline, and their numbers are white on white

After: `tools/lightmap-test.py` 27 of 27. On the dark maps the 12 drawings are the same as in beta.31, pixel by pixel.

Seen and not changed (to propose to the user): the classic cards with the map have the same fault on a light map (the names on a half transparent box, `drawTags` in `core/maptags.js`, `aacard.js`, `seadcard.js`, `deadcard.js`).

Full suite (beta.31 with the correction of the light maps):

- block 1: 7 tests, 1 040 checks, 0 with a failure
- block 2: 21 tests, 838 checks, 0 with a failure
- block 3: 21 tests, 493 checks, 1 with a failure
  - `mav ok=3 fails=2 74s (2nd run) FAIL Auto with a bomb in the loadout: the bomb, no Maverick panel | Traceback (most recent call last):`
- block 4: 21 tests, 728 checks, 0 with a failure (no checks: squadron-scale, theater)

Total: 70 tests, one failure, corrected: `mav-test` still had the old rule of the Weapon list (Auto = the bomb when there is one on board). Since beta.31 Auto is the Maverick of the loadout, also with bombs (user, 2026-12-24): the program was right, the test now has the new rule. `theater` needs a Balkans file (skipped); `squadron-scale` gives measures, no checks: 24 pilots, the mission received by all.

After the cards and the loading bar (beta.32): block 1, 17 tests, 1147 checks, 0 failures.

## Done

- the pictures before the change
- `tools/lightmap-test.py` (nine cases, all fail on beta.31): every line readable on a light chart or with a dark edge, every name in a full box with 4.5:1, the dark maps without edges
- `core/mapink.js` + `tests/run-mapink.mjs`; `drawLeaflet`, SEAD, DEAD, CAS, the attack, the single HARM shot, the attack pages, the SIT lines; the styles of the names; CHANGELOG, ARCHITECTURE
- the full suite, `mav-test` corrected
- the classic cards on a light map (10 kinds looked at; on the dark map the same as in beta.31, pixel by pixel, 10 of 10)
- `tools/busy-test.py` with the new place and times (8 checks fail on the program of today)
- the loading bar: `core/busy.js`, `note`, `tileBar`, `heavyMap` of `core/mapview.js`, style-09.css; measured again on the BMS map: 0 movements out of 18
- version 1.5.0-beta.32 in 6 files, BETALOG, CHANGELOG, ARCHITECTURE

## Next step

- the browser tests of what changed after the full suite (cards, bar, map), two blocks:
  1. `busy lightmap map mapcache mapspeed mapoffs weapons missiles sead dead dca oca qra tasmo int cas aar`
  2. `card cardaudit cardlook kneeboard kneeboard-desktop smartcard terrclear wpgroups briefing animations weather msa objects skypic satprovider perf motion csp tour`
- publish beta.32 (`git merge --squash wip` on `dev`, CI, `wip` level with `dev`), STATO, pictures to the user
