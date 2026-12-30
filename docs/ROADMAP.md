# BMS Cards: status and plans

This file says what the program does today, how far each part has been checked, what is left, and what may come later. Everything outside "Possible later" exists in the code. The history of the changes is in the git log; on the `dev` branch, `docs/archive/` keeps the old roadmaps with the log of every beta.

## How to read the status

- **Verified** - checked in the game or against real files.
- **Implemented** - works, not yet checked in the game.
- **Estimated** - an approximate model of mine, shown as such (DLZ and MAR, time of flight, the fall and the effects of the weapons, fuel plan, radar coverage).
- **Not available** - the data is not in the files, or the feature was left out on purpose.

## Status by area

| Area                                                                                       | Status                                                                                           |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Korea campaigns: datacard, ATO, map, kneeboard, DTC                                        | Verified                                                                                         |
| MDC format (drawn from the measures of the BMS blank)                                      | Implemented; filled automatically                                                                |
| Other theaters (Balkans, Israel, Hellas)                                                   | Implemented, few campaigns and Tactical Engagements tried                                        |
| Tactical Engagement files                                                                  | Implemented, few samples                                                                         |
| Objective owners (from the scenario file the campaign was saved from)                      | Verified on one campaign                                                                         |
| Friend, foe and neutral (map, ATO, support data): one rule in `core/coalitions.js`         | Implemented                                                                                      |
| DTC editing and writing, the campaign `.ini` written like BMS does                         | Verified on files written by BMS                                                                 |
| NAV OFFSETS (OA1, OA2, VRP, VIP and pull-up points)                                        | Implemented; the DED check is still open                                                         |
| Kneeboard: F-16 and F-15 files, one folder per theater, backups                            | Verified for F-16 and F-15; other aircraft not yet                                               |
| Performance, weights and take-off data for every aircraft that has a data file             | Calculated the same way for all; F-16 and F-15 are the most checked                              |
| A-G: pop-up, HADB, TOSS, Maverick, HARM, TASMO, Interdiction; the checks of the manuals    | Estimated (weapon models); the checks follow the manuals                                         |
| A-G > Attack > Level; the egress turn of the four attacks                                  | Implemented; the time wings level after the release and the G of the TOSS turn Estimated         |
| A-G: the bombs of the loadout (free fall, cluster, JDAM, JSOW, SDB, wind kit)              | Estimated; adjusted ballistics for many weapons                                                  |
| A-G: the gun and the rockets                                                               | Implemented (limits of the training rules); the fall Estimated                                   |
| A-G: laser, buddy lasing, eyeball / deadeye                                                | Implemented; the mask of the pod is read from the BMS files, its reading Estimated               |
| A-G > Strike: runways and taxiways, split of two to four aircraft                          | Implemented; the high drag bombs other than the Mk-82 SE and AIR Estimated                       |
| A-G: the terrain under the attack                                                          | Implemented                                                                                      |
| A-G > CAS: the keyhole, the 9-line, the check-in and the CAS brief                         | Implemented; the AUTO hold and final attack heading Estimated                                    |
| SEAD and DEAD (HARM shots, ALIC on the fire control radar)                                 | Implemented; ALIC codes from the HARM page of the DTC                                            |
| Target picture (plan, map, screenshot, filters, cards)                                     | Implemented                                                                                      |
| A-A: DCA, QRA, OCA, BVR timeline and MAR                                                   | Implemented; the timeline and MAR Estimated                                                      |
| DTC AUTOs on the Map (PPT, BULLSEYE, FLOT, SAM FRIENDLY, ATTACK, NOE, FEZ, COAST, tankers) | Implemented                                                                                      |
| Smart and dark Kneeboard cards                                                             | Implemented                                                                                      |
| Weather (campaign maps, wind, conditions) and the fuel plan                                | Implemented, Estimated for the fuel                                                              |
| Radar coverage                                                                             | Estimated: one detection range per unit                                                          |
| Squadron: roster, organization, missions, kneeboard cards, logbook                         | Implemented; tested with three pilots at the same time                                           |
| Squadron Briefing (live room on the map)                                                   | Implemented; tested with the squadron                                                            |
| ROE / SOP (presets, Standard, defaults by kind of mission, kneeboard card)                 | Implemented; options from the RoKAF BEM, the 8th / 51st FW in-flight guides and AFMAN 11-2F-16V3 |
| Pilot seat (laser, IFF, Link 16 and loadout of the chosen aircraft)                        | Implemented; Link 16 and IFF follow the files BMS saves                                          |
| Link 16 and radio presets in the DTC                                                       | Implemented, few campaigns tried                                                                 |
| Map objects of the campaign, political layer, MSA and ERAA                                 | Implemented; the owners are verified on one campaign                                             |
| Landing (Overhead or Direct), ships, STOVL                                                 | Estimated                                                                                        |
| Performance > AAR: rendezvous with the tanker, fuel to take, PPTs                          | Implemented; the fuel flow Estimated                                                             |
| Fuel plan with the weather winds, Min.Fuel / On board on the datacard                      | Verified on Korea campaigns (F-16)                                                               |
| Weather: Vertical profile along the route, Sun and Moon                                    | Implemented                                                                                      |
| Kneeboard folders, Save to OpenKneeboard, Smart / Classic only                             | Implemented                                                                                      |
| Docs > TacRef: entries, pictures, the RWR of each threat on eight receivers and its sound  | Implemented; the RWR from the game data, the ALR-93 symbols from the radar files                 |

## Not yet verified in the game

- Performance and weights of the F-15K, F/A-18, F-4E, AV-8B+ and EA-6B on the datacard; the refusal speed shown as `---` for take-offs from a ship.
- Landing speeds: only the F-16 has a real approach alpha (13°); for the others it is 90% of the gear-down alpha limit of the file. The F/A-18 flies 8.1° with the flaps down, and the flap lift is not modelled (the file has the CL TEF table but not the way the game combines it): it keeps the estimate. The F-15C flies 20-22 AoA units, whose conversion to degrees is not known.
- The take-off from a ship and the STOVL take-off roll against the length of the deck; a vertical landing is not modelled.
- The Performance model of the F-16 Block 50 was compared with the HFFM manual: quickest turn 21.0 against 21.3 °/s, tightest radius 1 578 against 1 565 ft, sustained turn about 17 °/s, acceleration within 5-10% (30% at Mach 0.5).
- Two or three DLZ readings in the cockpit against the missile ranges and MAR of the program.
- The take-off lift gain (calibrated on one WDP point) and the weapon models.
- NAV OFFSETS written to the DTC: that VRP, VIP, OA1 and OA2 appear in the DED.
- The Squadron with more pilots than three: packages and flights edited at the same moment, templates, a card sent over the link, dragging on every PC.
- Other theaters with more campaigns; the aircraft of those theaters.
- A-G > Interdiction: the area of a unit at the TOT, the AAA ceiling of the floor (16 400 ft for all AAA) and the search speed fuel are estimates.
- Docs > TacRef: the symbols that the Threat Guide does not give (the Carapace texts, the Snap Shot), the aircraft that carry only active radar missiles (launch shown as an M), the 1 s pause between the short search tones. The ALR-93 symbols of the radar files where they differ from the Threat Guide (J-20 20, A-50 50, E-3A S, Long Track 4, Tu-95 95, A-4 A), the Su-17 / 20 / 22 (-17 in the file, read as no own symbol), the PRI codes of emitters not in the library. Beta.5: Nails (ALR56_NewAA on the ALR-56M; the tone of the ALR-69 and ALR-93), the attack aircraft without launch, the SA-19 launch, the gapless tracking tones, the three phases of the ships.
- A-G > CAS: the AUTO choices (the distance of the IP, the final attack heading along the FLOT, the egress) are estimates; the offsets typed into the PPT ECH on board (OA1 the IP, OA2 the end of the hold); which friendly unit BMS takes as JTAC (the program: an HQ, infantry, mechanized, airmobile or marine unit, the nearest to a CAS steerpoint, as the Comms & Nav Book).
- A-G > the egress turn: in a pop-up at 5 G, if the 60° end where the map draws them; the TOSS turn at 3 G and 90°.
- A-G > Level, buddy lasing, deadeye: if the pod shows MASK when the page says that the aircraft hides the target, if a bomb of the lead follows the laser of the element, if 70 s of spacing and 20 s of capture time are comfortable.
- A-G > Strike: the hits on the sections of a runway, the split of four aircraft in the three formations.
- A-G > the gun and the rockets: the limits of the open fire and the recovery.
- A-G > glide bombs and cluster bombs: the release in a loft and in a dive, the impact azimuth, the ripple of the JSOW.
- Kneeboard: the BC7 pages with Paper white 215 in the sun and at night.
- A-G > TASMO: some Harpoon limits are estimates; the datacard INTERCEPT of a launched QRA was not seen in a file.

## Assumptions made when reading BMS files

- Airbase elevation comes from the AIP table, or from the heights of the theater when there is no AIP list; terrain height is a signed 16-bit value in feet, one sample, no interpolation.
- Missile data (Misdata): own speed in ft/s, third axis the target altitude; the mean missile speed is Mach 2.2 for the HARM and 2.5 for BVR missiles; Rmax against aspect is an estimate.
- Fuel: 10 minutes of taxi at idle, joker = bingo + 1,000 lb by default (changeable in Performance), legs under 300 kt are flown at 300 kt (a slow aircraft, maximum speed under 600 kt, at its long-range cruise when slower; its climb is searched from 150 KCAS); the wind (between the layers) and the temperature of the weather cell every 2 NM; the first leg from the brake release (AB or MIL as TO Spec) to the Mil climb CAS, then a MIL climb; best range = long-range cruise (99% of the maximum specific range); the result is an estimate, not a guarantee.
- Weather: the wind direction is where it comes from; layers at 0, 3, 6, 9, 12, 18, 24, 30, 40 and 50 thousand ft; the cells are drawn axis-aligned.
- HARM: Target Isolate and Glide Inhibit follow the table of the BMS 4.38 manual.
- Radar coverage: the detection ranges of the campaign database are taken as km, 4/3 earth radius, 5,000 ft MSL; the owner of a fixed station comes from the scenario file of the campaign.
- Thrust and fuel flow tables of the flight model files are per engine and are multiplied by the number of engines; the thrust of the AV-8B comes from `thrust_factor` and one engine.
- Ships: the deck is taken as 60 ft above the sea; the kind of ship (catapults, ski-jump, flat deck) is read from its name.
- Runway headings are the magnetic ones of the ATC files; without an ATC file the program shows the runway number times 10.

## Possible later

Nothing here is promised.

- An MGRS grid, if BMS adds it.
- A page for the long range missiles (JASSM, SLAM and others).
- Support for future versions of Falcon BMS, and changes for new aircraft when BMS adds them.

## Security

- The desktop program has a Content Security Policy: its own scripts only, no inline script, no `eval`.
- File writing is limited to the kinds of files the program makes; programs, scripts and system folders are blocked. Reading is not limited, because the BMS folder can be anywhere.
- The program never uses a saved mission's DTC path; the DTC is written only in the DTC folder of this computer.
- In a squadron, the address of your computer on the local network and your public IP address are visible to the other pilots (WebRTC).
- Writing is allowed for the `.pdf` of the User Guide too (Settings > Help > Save as PDF).

## Versions

- **0.8 (alpha)** - the first build kept on `main`.
- **0.9 (beta)** - Map, Weapons, BVR Timeline, Performance, Weather, Docs, Squadron, MDC format, other theaters, Tactical Engagements.
- **1.0** - the first official release (no longer a beta): the security work (CSP, file permissions) and the loading bars.
- **1.1** - the pilot seat, Link 16 and radio presets in the DTC, objects of the campaign on the map, Overhead or Direct landing, ships and STOVL, a redone Settings window with import and export of your data (the import copies the missions of an older copy into this one). See `CHANGELOG.md`.
- **1.2** - a faster map with all the objects and the political layer; the live Briefing room of the squadron; ROE and SOP on the datacard, with presets, a Standard and a full kneeboard card; the AWACS and JSTARS rule; MDC format filled automatically; the datacard notes and ephemerides redone; the User Guide (Settings > Help). See `CHANGELOG.md`.
- **1.3** - the A-A pages (DCA, QRA, OCA) and the A-G pages for SEAD, DEAD and the target picture, each with an A-A or A-G block in the ROE; Smart and dark kneeboard cards; the DTC AUTOs of the Map with a preview, Fit and Copy; missions in folders; Tactical Engagements with every faction and the training missions.
- **1.4** - the A-G pages for Interdiction (AI, BAI, SCAR) and TASMO, the Maverick; air refuelling and a new fuel plan; the vertical weather profile; kneeboard folders and Save to OpenKneeboard; Smart cards with the coast and the north, the Smart mission card for TASMO and Interdiction; the ROE / SOP page reworked; the F-16 roll trim. See `CHANGELOG.md`.
- **1.5** - the A-G pages for CAS and Strike, the Level attack, buddy lasing and deadeye, all the bombs of the loadout, the gun and the rockets, the terrain under the attack; Docs > TacRef with the RWR of each threat; the BC7 kneeboard; one rule for speeds and altitudes; NATO unit symbols. See `CHANGELOG.md`.
