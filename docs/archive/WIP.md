# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

Gun in Pop-up and HADB (branch `wip-calcoli`, chat of the calculations). No page, no DTC parameter (the DTC has none for the gun). The gun is treated like the Maverick: a Gun line in the Weapon list; the card hides what the gun does not use (Pulses, Spacing, Release, Aiming point, Bomb profile, Fuze type, Sub mode, Fuze, AD1, AD2). Sliders and red or orange checks only, limited by the manuals.

## Cause and decisions

- User decision 2026-12-27: gun like the Maverick (hide what is not needed); check the manuals before the code; no DTC lines.
- Sources read (2026-12-27):
  - BMS TO 1F-16CMAM-34-1-1, 4.2.2.1.1 (STRF): in-range cue at the Ammo In-range value (0-99 990 ft, set on the SMS or in the DTE); default 4 000 ft with M-56, 12 000 ft with PGU-28 (the handbook below says 6 000 ft for PGU-28). 4.2.3: M61A1 6 000 rounds per minute; clearing cycle 5-9 rounds. 4.2.2.2.1.15: PUAC does not apply to strafe.
  - Falcon4_WCD.xml "20mm M61": BulletRoundsPerSec 100, BulletVelocity 14, BulletTTL 1, BulletDispersion 24, MaxAlt 10; Hit_* for ground = 0. Units NOT known (ask for an ACMI of a strafe pass).
  - AFMAN 11-2F-16 V1 5.5.1: low angle strafe = planned dive 15 deg or less, minimum recovery 75 ft AGL, foul line 2 000 ft; high angle = more than 15 deg, minimum recovery 1 000 ft AGL (30 deg or less), 1 500 ft AGL (more than 30 deg). Training values (range).
  - AFMAN 11-2F-16 V3 6.3.3: AGCAS can pull up near 2 000 ft slant range in low angle strafe: cease fire before it. 3.15.2.2: GCAS minimum terrain clearance 50 ft for strafe.
  - MCH 11-F16 V5 5.9 (1996) and Korea BEM V5 5.9: low angle 10-15 deg, 420-450 KCAS maximum, in-range cue about 4 000 ft slant range (M56), manual open fire about 2 400 ft, about 2 s of tracking, cease fire at the 2 000 ft foul line; high angle roll-in from 8 000 ft AGL at about 30 deg, open fire slant range about 6 200 ft (4 000-3 500 ft AGL), recovery on slant range or altitude; pull-out 5 G in 2 s.

## Results

none

## Done

Manual check (this entry).

## Next step

Agree the list of sliders and checks with the user, then code on `wip-calcoli` (pure module + test + the two pages).
