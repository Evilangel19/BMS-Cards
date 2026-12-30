# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

1.5.0-beta.94: eyeball / deadeye on the Level page (user, preview approved 2026-12-30 15:26: https://claude.ai/artifact/9rj8Pa3NScGyasYNWrggP5). Element > Deadeye; the lead lases its bombs, then those of the element, from an orbit with the target on the right.

## Cause and decisions

- The orbit after the 90° left turn: with the turn alone the TGP loses the target too soon for the second bomb (claude/DEADEYE.md).
- Spacing default 70 s, not 60 s of the preview: "captured" (LASER 1 off + Capture time = 57 s at 20 000 ft) is the cue of the element; its "10 seconds" call comes after it (Training Manual 11.3). So Spacing >= 67 s with the defaults.
- The element target: the same STPT, or the second TGT STPT of the flight when there is one.

## Results

## Done

- core/deadeye.js (deadTimes, eyeballPath, deadClose, levelTrack, deadCalls) + tests/run-deadeye.mjs (24).
- The page: role 'dead' (Level, a laser bomb on the lead), st.dead, deadOn / deadLead / deadIn (the lead: 90° left, no OA2 on the egress), deadNow (DZ: both roles through withGroup, DEADIN), deadDraw (the orbit and the two lasers on the map of the lead), the Deadeye card (Orbit range for the lead, Spacing, Capture time), the Egress card of the lead (OA2 Off / TGT, Turn G), checks (red / yellow), results (deadRows), timeline (deadLine), cards (key, foot, calls in the last line, classic rows), deconf off for the pair (Spacing), lzCheck: the TGP of #1. Deadeye picks the next target STPT with the same action as the lead's, and the heading of the lead − 90°.
- Checked on PSIKorea Hammer 1 (GBU-10, AAQ-14): radius 5.0 NM, bank 30°; LASER 1 23-37 s, captured 57 s, LASER 2 93-107 s, Spacing at least 68 s; the nearest 5.2 NM; no page error.

## Next step

- Check Apply (both seats), the cards (classic, Smart, Smart mission) in pictures; tools/level-test.py (Deadeye steps); ARCHITECTURE, guide, BETALOG; publish.
