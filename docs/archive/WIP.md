# WIP diary (branch wip-calcoli)

## Goal
Gun (M61A1) in Pop-up and HADB, treated like the Maverick: bomb controls hidden, no DTC parameter, no new sliders. Limits on the existing sliders (red).

## Decisions
- AFMAN training values are the limits. No ACMI.
- Pull-out loss, fire window (1 s) and range tolerance (10 %) are Estimated.
- WCD "20mm M61" values not used (units unknown).

## Done
- `core/gun.js`, `agChecks` hook, Weapon list "Gun", `gunCard`, tests (node 20, browser gun-test).
- All checks green: lint, format, typecheck, node suite, weapons/mav/agrules/gun browser tests.

## Next step
Publish on dev when the user says so (beta number assigned then; BETALOG, version bump).

## Update (gun names)
- The Weapon list shows each gun of the WCD by name (`D.gt`, 23 guns: BulletRoundsPerSec above 1; AAA, CIWS, tail guns and 12.7 mm left out). Same limits for all (F-16 M61A1 rules, Estimated for the others). Option value `gun:<name>`; `gun` alone when the WCD table is empty.

## Update (rockets)
- Rockets in Pop-up and HADB like the gun: Weapon group "Rockets" (22 names of the WCD: LAU-3/A, LAU-61, LAU-68/131 HE and MPSM, M151, M261, Mk-63, S-8, S-13, S-24, UB-x ...), `core/rocket.js`, `rocketCard`. User decisions (2026-12-27 21:20): the range limit is Estimated (3 NM, to measure with ACMI files); low and high profiles from the recovery altitude (no new slider).
- Source: AFMAN 11-2F-16 V1 5.5.4.2-5.5.4.4. The range of 1-3 NM in the text the user found has no source in our manuals.
- Done: node tests (12), `tools/rocket-test.py` browser, full regression green. Next: the user tries in the game; loft rockets not done.
