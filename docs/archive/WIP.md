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
