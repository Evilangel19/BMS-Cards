# Work in progress

The log of the work that is not published yet. It goes with the code on the branch `wip` (`wip-calcoli` for a chat that works on a calculation at the same time): one commit has both. A chat that starts from here reads this file and goes on from **Next step**. On `dev` the parts below say "none".

- **Start**: `git fetch origin wip:wip` (a new clone has only `dev`), `git checkout wip`, level with `dev` (`git merge dev`), then write the goal.
- **Save** (commit and push): after each piece that works, also when the beta is not complete, and before each long check. For a fault: first the test that fails, then the correction. GitHub does not build this branch.
- **Publish**: put the parts below back to "none"; `git checkout dev`, `git merge --squash wip`, one commit for the beta, push, CI; then `git checkout wip`, `git merge dev`, push.

## Goal

beta.35 (planning approved by the user, 2026-12-25): the correct colours of the kneeboard in the cockpit. One button for the format (BC7, DXT5 + mipmaps, DXT1), BC7 by default; Paper white with BC7, Cockpit tone with the DXT, never both; one tooltip with the warning on the other programs.

## Cause and decisions

- BMS reads DXT1 / DXT5 as linear values (their header cannot say sRGB): midtones too light. Tried in the game with four files: STATO, "Colori del kneeboard".
- BC7_UNORM_SRGB (DX10 header), mode 6 only (`core/bc7.js`). DXT1 and DXT5 do not change.
- The format is a setting (`kneeboard.fmt`), no longer in cards.json: old settings have no `fmt`, so they start with BC7 and Paper white; a mission of another pilot no longer changes it. `toneOn` keeps its value and works only with the DXT.

## Results

On real cards, against DXT5: 44-50 dB (34-38), 0.3-0.8 s a page (about 1.3), same size.

## Done

encoder, Paper white, button, Settings, Node test; browser tests written

## Next step

run the browser tests (kneeboard, okb, settings, animations), look at the screenshots, documents, version, publish
