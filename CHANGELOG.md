# Changelog

What changed for the people who use BMS Cards, version by version. The detailed log of every beta (with the reasons and the tests) is in the git log of the `dev` branch.

## 1.5.0 (not released yet)

### Highlights

- **A-G > Strike**: the attack of a runway with high drag bombs, alone or with the flight split into two to four attacks.
- **A-G > CAS**: the keyhole, the 9-line and the check-in of a CAS flight without a JTAC.
- **A-G > Attack > Level**: a level release and a turn away, with the check of your own laser. **Buddy lasing** and **Deadeye** (eyeball / deadeye) with laser bombs.
- **All the bombs of the loadout** in Pop-up, HADB and TOSS, with JDAM, JSOW, SDB and cluster bombs. **The gun and the rockets** in Pop-up and HADB. **Adjusted ballistics** for many weapons.
- **The attack against the terrain**: the page and the cards say where the path is too near the ground.
- **Docs > TacRef**: the encyclopedia of BMS, with the RWR of each threat, its symbols and its sounds.
- **Kneeboard**: the correct colours in the cockpit (BC7 format, Paper white).
- **Clear speeds and altitudes**: KCAS on the cards as on the HUD, KTAS on the sliders, MSL or AGL always written.
- **Map**: NATO unit symbols, the flights where BMS saved them, drawings easy to read on the light maps.

After the update, write the kneeboard again. For an attack that you planned before, use **Apply to the DTC** again.

### New

- **A-G > Strike**, the attack of a runway or a taxiway with a stick of high drag bombs (Mk-82 SE, Mk-84 AIR, Durandal and others). Choose the section, the run and the attack angle; the page sets the pulses, the spacing and the arming delay, and counts the direct hits on each section. Split the flight into two to four attacks from one PUP: Trail, Abreast or Cross, with the times and the checks between the aircraft. Classic and Smart cards. Map > Display > Strike.
- **A-G > CAS**, for CAS, On Call CAS and Pre-Plan CAS flights. The keyhole that the JTAC of BMS does not give: the Echo point, the hold and the IP on a letter or a radial (drag them on the map), the final attack heading, the minimum altitude, the egress, with checks against the threats, the JTAC range and the friendly units. The 9-line, the check-in and the ROE are planned; the PPT and the FLOT go into the DTC, the offsets of the PPT ECH are given to type on board. Cards: Smart CAS, CAS brief (with room for the 9-line of the JTAC), Smart mission and classic. Map > Display > CAS. The page is for a Pre-Plan CAS flight without a JTAC; for the other CAS flights the tab is orange, because the JTAC can give another Echo point and IP.
- **A-G > Attack > Level**: a level release from a line-up (VRP or VIP), then a turn away. Set the side, the angle and the G of the turn. OA1 is the release point. With a laser bomb, the page checks your own laser in the turn: the aircraft or the ground must not hide the target, and the range and the altitude must be in the limits of the pod. A timeline shows when the laser is on. The page also checks the ground, the clouds and the SAM rings. HARM > DEAD can show the Level attack on the map.
- **A-G > Attack > Level > Deadeye** (eyeball / deadeye): with the flight split, both drop laser bombs and the lead lases them all. After its release the lead turns left 90°, then turns right onto an orbit with the target on the right. Set the orbit range, the spacing between the two releases and the capture time. The page gives the two lasers, the capture, the calls and the two cards. It is red when the spacing is too short for the capture, when the aircraft, the ground or the range hide the target from the TGP, and when the element has no laser bombs. A yellow line tells you when the aircraft hides the target during the capture. The element attacks the second target steerpoint when the flight has one.
- **The gun and the rockets** in A-G > Pop-up and HADB, in the Weapon list. Red sliders show the limits of the training rules. The page and the cards give the lowest altitude of the recovery.
- **Impact azimuth** (JDAM, SDB, JSOW and the CBU with the wind kit), **range on bearing** and the impact options of the JSOW in Weapon settings. The map shows the path of the weapon. The impact pattern shows the footprint of a cluster bomb and the buildings of the target.
- **Docs > TacRef**, the encyclopedia of BMS: all the entries of the TacRef with their pictures, main values, specifications and history. For each threat, the RWR shows what you see and hear on each of the eight receivers of the game (ALR-56M, ALR-56C, ALR-67, ALR-69, ALR-93, Carapace, SPS-1000, SPS-3000), mode by mode, with the sound of the game. The ALR-93 shows the symbols of the BMS radar files. A line gives the complete brevity call (Dirt, SA-2 Two o'clock); the ALR-93 and the Carapace show the symbols and play the tones of the game; ships, the SA-19, the SA-13 and the attack aircraft follow the game data. **Campaign** marks the vehicles of the open campaign, with the flags of the sides that have them. On the **Map**, the popup of a ground or naval unit shows its type, range and vehicles left; **Details** lists its vehicles (red: none left) and opens each one in the TacRef, with a button to go back.
- **A-G > Pop-up, HADB, TOSS** compare the path of the attack with the terrain (the BMS folder must be set). The altitudes of the attack are above the target: over a target lower than the ground on the way in, the path can go under the ground. If the path goes less than 100 ft above the ground, the slider to change is red, **Checks** tells where and by how much, and the classic, Smart Attack and Smart mission cards show the same line in red. The Vertical envelope shows the ground.

### Changed

- **Kneeboard: the correct colours in the cockpit.** The pages are written in the new format BC7, which tells BMS how to read the colours: they are no longer washed out, also on the dark pages and the satellite maps. One button sets the format: BC7 (default), DXT5 + mipmaps or DXT1. Some other programs cannot change BC7 pages: for those, use DXT5 or DXT1. **Paper white** (Settings > Kneeboard, 215) makes the paper a little darker for the sun. Cockpit tone is now only for DXT1 and DXT5. After the update, the program starts with BC7: write the kneeboard again.
- **A-G > Target**: a new synthetic picture for all the targets. Each building has its own drawing and its true heading; the airbases show their taxiways, parking places and the correct runway numbers. The trees are those of BMS where its files give them. The detail pictures are never black. With the zoom on, drag the ground to move the picture. **Size for datacard**, then **Put on datacard**, are one button at the top. The Smart Target card gives the position and the elevation of each DMPI, or of the main parts of the target when the DTC has none.
- **A-G > Pop-up, HADB, TOSS**: the weapon is any bomb of the loadout (the heaviest by default, or the Maverick): free fall, cluster, JDAM, JSOW and SDB, and the CBU-103, 104 and 105 with the wind kit. With a JDAM or a CBU with the kit, TOSS has the slider Release in zone. The fuze follows the bomb (C2 for a cluster bomb). The page shows the limits of the cue. JSOW and SDB are not made for a loft or a dive: the tabs turn orange.
- **Performance > AAR**: the tanker flies as in BMS 4.38. Before your call it flies an oval at the anchor; after the call it flies the whole track at the refuelling altitude and speed of your aircraft (read from your BMS folder). The headings have the wind, which in BMS moves you and not the tanker. When you are early, you hold at the ARIP. The Procedure and the cards give the distance of the tanker at which to leave the ARIP. The Procedure tells you when to call. Set the side of the turns of the tanker with **Tanker turns**.
- **A-G**: the map stays in view while the page scrolls, on all the pages. The help texts are shorter.
- **All the cards**: the speeds are in KCAS, as the HUD shows them. The speed sliders of A-G and QRA show the two speeds (KTAS and KCAS). The Mach/TAS column of the datacard does not change.
- **A-G**: the Heading sliders and boxes are magnetic, as all the other headings.
- **A-G > HARM > SEAD**: the time inside the rings has three states: covered (from the launch of a HARM to its impact), presumed hit (grey, after an impact with the radar on) and not covered. The page, the map, the scheme and the cards show them. A SAM with a radar on each launcher (SA-8, SA-11, SA-15, SA-17, SA-19) is never presumed hit. In each ring, the first HARM is for the flight that is the first at 85% of the ring (the slider), yours or a protected one. All the launches have the SAM ahead of your 3-9 line, in range and 5 nm or more away (estimated). All the HARMs are used: a second hit on every SAM, then a third; two impacts on a SAM are 15 s or more apart. HAD is chosen when the flight has the HTS pod. A steerpoint that is not near the SAM is no longer the aim of the plan. The scheme has a row for each launch. The labels of the map do not cover each other. The Smart mission card always shows your launches and counts the SAMs that are not covered. When Package time is not zero, the cards tell how the times change if only your flight moves.
- **Weather cards** (SIGWX, RADAR, WIND, Smart): the names, the values and the legends do not cover each other. The dark look is easy to read. A TAF issued on the day before day 1 of the campaign has the correct day.
- **Classic cards with the map**: the map shows all the plan in the shape of the card, without the label of your flight. If you move or zoom the map of the page, the card keeps your view. The names do not cover each other.
- **Faster A-G attack pages** (Pop-up, HADB, TOSS), with the BMS folder set. At each step of a slider, the program read the terrain under the full route again. Now it reads only the path of the attack, one time, when you stop the slider: the warning about the ground shows immediately. The terrain is read faster on all the pages, and the cards with the map are made faster.
- **Map > Filters > Display**: the drawings of the pages (Pop-up/HADB/TOSS, HARM, DCA, OCA, TASMO, Interdiction, CAS, Tanker and rendezvous) are easy to read on the light maps: the BMS pictures, the light coastlines and the topographic map. Each line has a dark edge, and each name has a full dark box. The maps of the pages and the classic cards with the map change too. The dark maps do not change.
- **A-G > HARM** (SEAD and DEAD) and **A-A > Timeline**: the speeds say KTAS, with the KCAS below. They were "kt", without the type. The calculations do not change. The Shot card of SEAD gives the launch speed in KCAS.
- **Performance > Take-off & landing** and the datacard: the rotation, lift-off, approach and touchdown speeds are in KCAS, as the HUD shows them. They were true airspeeds: the difference is 1 kt or less on a low field, and 7 kt at 3,000 ft. The refusal speed is in KCAS too, and it counts the wind: it was a ground speed. A "+" (225+, more with a headwind) shows that the limit is the tyres and not the runway.
- The altitude sliders of **HARM**, **TASMO**, **Interdiction**, **CAS**, **A-A > Timeline** and **Performance** say MSL. The altitudes do not change.
- **Interdiction** and **CAS**: the floor and the minimum altitude include the elevation of the AAA that is seen. Before, the ceiling of the guns was counted from the sea: with guns on a hill the margin was too small.
- **Smart attack card** (Pop-up, HADB, TOSS): the altitudes of the table are in MSL, to read on the HUD, and small above the target (AGL). The side view does not change. On the page, the MRA and the lowest release altitude are in MSL too.
- **DCA**, **OCA**, **SEAD** and **DEAD**: the altitudes are in thousands of feet and not in flight levels. Two altitudes are a BLOCK (BLOCK 25-35K), also in **Interdiction**. Flight levels stay in **AAR**, from 14,000 ft (7,000 ft in the Balkans).
- **Squadron > Members**: a yellow label shows the pilots whose program is older than yours ("older than 1.5" for 1.4 and before).
- **Adjusted ballistics** for many weapons. The release point, the offsets and some minimum altitudes of an attack can change: write the DTC and the cards again.
- **Unit symbols**: they follow the NATO standard on the Map, in the briefing, in the TacRef and on the A-G pages. SAM, SHORAD and AAA are easy to tell apart. An X above a unit shows a brigade. **Brigades**, next to Enemy units and Friendly units in the Filters, shows the brigades in place of the battalions. The SAM sites stay. The legend shows all the units in view.
- **Units on the same point** of the map: near, they are side by side in two columns; far, one symbol has their number. Put the pointer on it to read the names; click it to go nearer and see each unit. A SAM is always the first.
- **Enemy units and flights as BMS shows them.** An enemy unit that is spotted but not identified is a **?** with the name UNKNOWN: no type, no SAM ring. It is not in the SAM calculations (WEZ, SEAD, DEAD, AUTO > PPT). A flight that is not identified has the name BANDIT. The fixed SAMs (SA-2, SA-3, SA-5, Nike) always show. The pages, the cards and the datacard give the name of a unit only when it is identified, or when the plan of the flight has it as its target. The rule is the same in a TE: there, at the start, BMS has spotted almost nothing, so the map shows only the fixed SAMs of the enemy.
- **Squadron > Me**: new pictures of the six medals and of the ten officer ranks. They look like the real ones, with the correct colours of the ribbons.
- **Loading bar**: one bar for all the program, at the bottom centre of the window. It shows only when a load takes more than one second. It does not show each time you move or zoom the BMS map.
- **A-G cards**: the Smart mission card of an attack has the ROE of that attack. The datacard changes only with **Fill datacard**. The cards of a gun or rocket attack give the recovery altitude and the warnings of the page.
- **A-G > laser weapons**: Weapon settings has the TGP code, the LST code and the laser start time. **Apply to the DTC** writes them, and the TGP code goes on the datacard. The weapon is red when your aircraft has no TGP. With a JTAC, a yellow line tells you to ask him.
- **Laser codes**: the datacard (CONF-LSR, B. CODE) and the Data Cartridge page accept only codes that the TGP accepts, from 1111 to 1788, as the A-G pages do. A wrong code no longer goes into the DTC.
- **A-G > Attack**: Pop-up, HADB and TOSS are now three pages of one tab, as SEAD and DEAD in HARM. The tab opens the attack that you used last.
- **A-G > Pop-up, HADB and TOSS**: the egress is a turn, as on Level. Set Turn left or right, Turn angle and Turn G. The card shows the heading after the turn, and the map draws the turn. Pop-up and HADB turn 60° at 5 G when the nose is on the horizon after the dive. TOSS turns 90° left at 3 G, 2 s after the release. OA2 Egress is on the drawn egress. With a joined egress the element's OA2 is the egress point of the lead.
- **A-G > buddy lasing**: with the flight split and a laser weapon, the element can **LASE (buddy)** for the lead. It is now for the laser bombs too, on all the attack pages. In HADB and Level the element flies an orbit. In Pop-up and TOSS it flies one straight pass and turns away. The page gives the times of the laser, the code of the lead, the calls, a PPT and the cards. It is red when the aircraft, the ground or clouds hide the target, when the range or the altitude is over the limits of the pod, and with no TGP. A yellow line tells you when the lead and the element are nearer than 0.5 NM and 500 ft at the same time. The AGM-65L uses the same page.
- **A-G > HADB and TOSS**: the OA1 on the pull-up point is at the ingress altitude, as in Pop-up. It was on the ground. The cards show the VRP.
- **A-G**: all the distances are in NM, and the altitudes on the cards say AGL or MSL.

### Fixed

- **Datacard, Data Cartridge and Map**: the speed to a Holding steerpoint is not impossible (2400 kt) when the campaign gives too little time for that leg. The program then uses the cruise speed of the aircraft, also for the fuel plan.
- **Map**: the speed of a flight is the one it needs to be at its steerpoint on time. Before, a flight with a wait in its plan could show 30 kt.
- **Datacard**: the JTAC and the target of a CAS, BAI, SCAR, SEAD or DEAD flight are battalions. Sometimes the card gave the number of the brigade with the word "Battalion".
- The position of the single buildings of an objective that has a heading (most bridges, some towns and cities). Choose again a weapon target that you put on one of them.
- The folders of Squadron > Missions were lost with an import from another version or a backup.
- The ROE of an opened mission could change when you selected its flight again.
- The Smart Attack card and the Smart mission card of an attack gave the true airspeed with the name KCAS. The error was small at low altitude and large at high altitude (HADB: 400 KCAS and not 320).
- The map of the A-G attack pages stayed on the target of the flight before.
- The name of a kill box was cut in the ROE of the datacard; the ROE of a TASMO flight with an anti-ship missile gave the limits of a bomb attack.
- A SAM with no HARM left counted as covered in SEAD (the total, the map, the scheme and the cards).
- The range of the HARM shots on the Smart SEAD card (30 NM was written 16 NM).
- Attack cards for flights that have no bombs; the Smart mission card with the target of another flight; "NO CLOUD" on the cards without weather data; different ranges of a SAM on different pages.
- Brigades in the target and friendly lists of Interdiction and CAS; the names of the SAMs in SEAD; names with "&amp;".
- On the Interdiction and CAS cards, a wide plan was drawn on the map at the wrong scale.
- The map of the QRA page was missing when you came from A-G. The A-G attack pages opened the map on a different place the first time. A map that you moved comes back as you left it when you change tab.
- Long texts of the cards were cut: they get smaller or take two lines.
- The Smart Attack card and the Smart mission card of an attack mixed altitudes above the target and altitudes above the sea. The side view, its ground and the check of the clouds are now above the target. The plan is above the sea. The heading of each drawing says which. The error was the elevation of the target: over a target in the mountains, the card could say that the attack stays under the clouds when it does not.
- When you opened an A-G attack page, the check of the cloud base did not count the elevation of the target until the next change.
- The TAF of the target (datacard, Weather page, cards) gave the clouds above the sea. A TAF gives them above the ground of its place. Over a target in the mountains, it could say CAVOK with a cloud base less than 5,000 ft above the target. In a saved mission, the datacard keeps its text: click **Fill datacard** on the Weather page to write the new one.
- With the hourly weather maps, each part of a TAF (target and landing field) had the weather of the hour before.
- The Smart mission card of an attack: the line of the clouds was cut in TOSS and HADB, and the target or its elevation could be missing. The cards say which cloud height is above the sea (CLOUD MSL).
- On a split flight, the Checks of the A-G page showed the checks of the other part of the flight.
- The elevations of the NAV OFFSETS, on the attack card and with **Apply to the DTC**. Just after you opened the page or moved a slider, they could be missing or be those of the points before. On a split flight, the two cards had the elevations of the part shown.
- The Smart mission card of an attack: the row below the drawing was cut. The time of fall, the fuze and the stick are now on a second row.
- **Performance > Fuel plan** and the datacard: with a strong tailwind, a slow leg could have a speed that the aircraft cannot fly. Its fuel was 0 or much too high. Now the plan uses the best endurance speed for the time of the leg, and the Mach column shows it. The times do not change.
- **Data Cartridge > Steerpoints**: the speed of the leg after a hold was too low (82 kt and not 480). The column is now **TAS (kt)**, as in BMS and on the datacard.
- **Map**: the flights in the air are where they were when BMS saved the campaign. They were on their plan, and a late or holding flight could be far away (up to 121 nm). The target of the QRA page changes too.
- On the light maps, the numbers and the names of the SIT lines of the F-15 were white on white.
- **A-G > HARM**: ATTACK HDG was a true heading. It is now magnetic, as the slider and the map.
- The **Overhead altitude** (1,500 ft) is above the field, but the datacard wrote it as MSL. The datacard now adds the elevation of the landing airfield.
- A pilot with an old version (1.3 or before) could make the others lose the rules of the Smart ROE / SOP card of the squadron. With 1.5 they stay, and a pilot who lost them gets them back. A pilot with 1.4 or before can still lose them.
- The map showed the units of a neutral country in red. They are now green.
- On a screenshot of the map with a turned frame, the north arrow was in the middle of the picture. It is now in the corner.
- The LHD had the symbol of a carrier, and some carriers had the symbol of a ship.
- The Smart mission card of an attack of a CAS flight could name a friendly objective as the target. It now gives the enemy battalion of the CAS page.
- A flight with no target had the name of the nearest place on the datacard (a CAS flight: "Expo 1 School 2"). The datacard, the cards and the ATO now show the mission and its steerpoints (**CAS STPT 6-7**). A-G > Target has no object for it: put a TGT steerpoint on an object to see it. For a CAS with a known battalion, A-G > Target is on the battalion. For a SEAD or a DEAD, it has the name and the position of the battalion, with the picture of the place.
- The first Target cards of a flight could have no picture ("Reading the objective files…"). A TASMO flight shows the ship that BMS gives it.
- **STPT 99** and **STPT 98** of the DTC: a change of one of them emptied the other target on the datacard. When you remove one, the target of the flight comes back.
- On the classic attack cards, the target was cut at the bottom of the side profile.
- The program did not know the targeting pods of the F/A-18 (ATFLIR, AAS-38) and the BL-755 bomb.
- **Apply to the DTC** stayed bright after a write with a Maverick or the gun. The DEAD card gave the weather at the altitude of the flight plan, not of the attack. The classic Target cards had no elevation.

## 1.4.0 (2026-12-12)

### Highlights

- **A-G > Interdiction**: AI, BAI and SCAR flights. The GARS kill box, the intel (seen, lost or estimated units at the TOT), the search pattern against the playtime, the DTC lines and PPTs, the cards.
- **A-G > TASMO**: the attack of a ship with the Harpoon and the other anti-ship missiles, with the fog of war. **Maverick** on Pop-up and HADB (auto power, boresight, buddy lasing).
- **Performance > AAR**: the rendezvous with the tanker, the fuel to take, the PPTs. **Fuel plan** with the weather winds, Min.Fuel or On board on the datacard, the checks, a Mil climb from the load.
- **Weather > Vertical profile**: clouds, wind, visibility, terrain, the Sun and the Moon along the route.
- **Kneeboard**: folders for the unused cards, Save to OpenKneeboard, One card of each kind, Smart only or Classic only. Smart cards with the coast and the north; the Smart mission card for TASMO and Interdiction.
- **ROE / SOP** page reworked; F-16 roll trim for asymmetric stores; orange tabs for practice only.

### All changes

- Fixed: a look at a page made the kneeboard and the mission "not saved". Performance > AAR and A-G > Pop-up / HADB / TOSS have a **Fill datacard** button: AAR fuel and the A-G rules of the ROE go on the datacard only when you click it. The page of the mission (Interdiction, SEAD, DEAD) keeps its ROE up to date. The A-G tab shown is no change of the mission.
- Changed: Performance > AAR: with a tanker not on station, the onload is "--".
- Changed: the User Guide is shorter.
- Fixed: A-G > Interdiction: the area of a unit is long along the way it went, not along its last leg.
- Changed: DCA DTC lines and Map AUTO > FEZ: COMMIT / STOP is a closed box.
- Changed: A-G > Interdiction: the intel is one view. Each unit is SEEN, LOST (seen last at hh:mm, up to 6 hours) or EST (never seen); its area at the TOT is on its route, 30% larger. The map draws nothing out of the kill box: arrows on the edge give the time a unit goes IN or OUT. The Targets have an Intel column and a list of the units out of the box at the TOT. All / Hide estimates replaces Spotted / Estimated. The datum has the yellow dashed symbol.
- Fixed: A-G > Interdiction: the playtime counts the flight between the S&D steerpoints; units near the box were missing from the list; Creeping has 3 legs at least. Leg spacing goes to 8 NM, Leg length to 16 NM.
- Fixed: ATO: a flight of another faction in the same package number is no longer in your package. Maverick AUTO PWR: 1 North, 2 East, 3 South, 4 West. Fuel plan: the MIL climb speed comes from the weight and the drag (a heavy F-16 climbs at about 375 KCAS).
- Fixed: the messages of the Map page show on the map again (they went to the bottom of the window).
- Fixed: Settings > Kneeboard > Cards, Smart only or Classic only: Add all cards shows all the cards of that kind.
- Changed: A-G > Interdiction cards: a short playtime no longer says that the S&D window ends first (the page says it).
- New: Smart mission card for TASMO and Interdiction. The coast on the Smart QRA and DEAD cards.
- Fixed: the ARCP label of the Smart AAR card is no longer crossed by the push line. The DEAD events show the time of flight in whole seconds.
- New: Smart cards: the coast on SEAD, TASMO, DCA, OCA and AAR; the flight plan on DCA. The north on the cards with a map. BLOCK instead of ALT when a card gives a floor and a ceiling.
- New: Settings > Kneeboard > Cards: Both, Smart only or Classic only.
- Changed: Datacard targets: search and destroy shows its whole window, and the kill box when no battalion is on the point; a CAS finds the battalion near its attack points; HAVCAP shows the aircraft it protects; a QRA sent to intercept shows the aircraft.
- Fixed: A-G > Target flickered when it opened.
- Changed: A-G > Interdiction: a dashed box shows where the kill box goes when you drag it; it must hold a search and destroy steerpoint. AUTO PATTERN uses the four LINEs. The search plan gives the first and the last keypad of each leg. The Smart card writes the cell beside the quadrant.
- New: A-G > Interdiction, for AI, BAI and SCAR flights: the kill box (whole GARS quadrants, 15', 15'×30' or 30', around the search and destroy steerpoints, open or closed, floor and ceiling), the intel (Spotted, or the Estimated position of the enemy columns at the TOT), the search pattern (AUTO, creeping line, sector, expanding square, parallel) with its time against the playtime, the split of a 4-ship, the checks, the ROE block, the kill box as DTC lines (also Map > DTC editing > AUTO > KILL BOX) and the PPT ENT, ECH, EGF, the Smart and classic cards, Display > Interdiction on the Map.
- New: Fuel plan: the F-15 (A-D and E) has its own Minimum Fuel and Emergency Fuel in the Checks and on the Landing reserve slider. Slow aircraft (A-10, propeller aircraft, transports, drones) get their own climb speed and are no longer flown at 300 kt on slow legs.
- New: Fuel plan: a Checks card under the table says why rows are red (less fuel than Min.Fuel, fuel that runs out, Minimum or Emergency Fuel at landing, legs that need afterburner). F-16: the Landing reserve slider is red under the Minimum Fuel of the block. Faster fuel plan (flight change, sliders, AAR page).
- New: Datacard: the fuel column shows Min.Fuel or the fuel On board (click the head of the column, or Performance > Fuel plan). The fuel plan uses the wind and temperature of the weather maps every 2 NM and the take-off in AB or MIL (TO Spec, the same switch in Performance). Fuel plan: a chart of the fuel along the route, the burn, the extra fuel at landing and the take-off. Best range is the long-range cruise (99% of the maximum): steadier speeds, also for the Bingo.
- New: Weather: Vertical profile: the wind at the height of each steerpoint (all heights under the pointer), snow over the 0 °C line, the low visibility in red under 5 km (IMC), the Sun and the Moon on the horizon at their rise and set, red target triangles, a legend in one row.
- New: Weather: the Vertical profile shows the terrain, the route in the colour of the weather, targets (triangle) and air refuelling (dot), day, civil twilight and night across the card. Clouds are easier to see.
- New: Weather: the Vertical profile under the map: clouds, 0 °C, contrails, visibility, rain, CB and winds aloft along the route at the time you pass, with the Sun and the Moon (height, rise and set, phase).
- Fixed: Weather: the legends put each number at its own end of the colour bar.
- New: Datacard: the Set Fuel box is now AAR fuel, the onload from Performance > AAR (Fill to).
- New: Kneeboard: a red ✕ beside ‹ Back dissolves the open folder.
- Fixed: Map: an AUTO could stay on the map without being written to the DTC after a preview (NOE).
- Fixed: Map: a TGT STPT on a unit is now above the unit and can be clicked. The legend fades out with its content.
- Changed: A-G Pop-up, HADB, TOSS: the map and the impact pattern stay in view when you scroll the page. The Written note sits left of Apply to the DTC.
- Changed: write buttons are dimmed when the DTC already holds what they write (DTC lines of DCA, OCA, QRA; Write OA of TASMO, DEAD, AAR). AAR: the three write buttons in one row; the tanker button all orange when the tanker is not on station.
- Changed: Map: the Objects box no longer switches the political places; use their political button.
- Fixed: Write / Remove PPT buttons (A-G Boresight, AAR) took the wrong colour after a write.
- Fixed: NOT ON STA uses the time of the flight, not of its whole package.
- New: Settings > General > One card of each kind (off by default): a new card made by the program replaces the last card of the same kind (of any flight), on the same kneeboard page.
- Changed: Kneeboard: the bin sits outside the unused cards (more cards a row), with animations; it asks before it deletes and names the folders. ‹ Back puts the page back where it was.
- New: Kneeboard: folders for the unused cards. Drop a card on another to make a folder, type its name, click it to open it. Each theater has its own folders. The bin is red.
- Changed: A-G: the turn data and the results are in one card (Turn data, fuze and results). Performance: the Roll trim card is compact, in the right column, and only with asymmetric stores.
- New: F-16 roll trim for a take-off with asymmetric stores, from the chart of the flight manual: on the datacard (right of Config, for example TRIM 1.4 R +3KT) and on Performance > Take-off & landing.
- Changed: the HARM, TASMO, DCA and OCA tabs are orange when the flight flies another mission; they stay usable for practice.
- New: A-G and DEAD pages check the loadout. When the weapon set is not on board, or more bombs or missiles are set than the aircraft carries, the weapon card turns orange and tells why. The page stays usable for practice. The TOSS tab is orange when the loadout has no bomb.
- Changed: one tooltip a title at most; the texts of the program no longer name the manuals.
- Changed: A-G > Maverick: the ⓘ of a note sits next to its own title (A-G missiles, Boresight); A-G missiles · DTC is red without a DTC; the Mavericks come right under Auto in the Weapon list, and Auto takes the Maverick when the loadout has no bomb. The texts of the vertical envelope have a dark halo.
- Fixed: the weather cards (SIGWX, RADAR, the profiles of the classic and Smart cards) drew rain where the weather is Poor (cloud without rain) and a CB on tower cumulus without showers. Now rain only in Inclement weather and a storm only with shower cumulus, as the METAR says.
- Changed: the buttons that write or add into the DTC, the datacard or the Kneeboard are light green; the buttons that save a file stay blue. Wide view and Chosen only (Squadron > ROE / SOP) are dark green when on.
- Changed: A-G > Maverick: Boresight · TGP is a part of Weapon settings; the Results sit beside the turn data; the second launch of a pass is on the vertical and horizontal envelopes (L2, Launch 2).
- Changed: Performance > AAR: no Smart card preview (Add card shows it); the Checks, then the Times, at the right; the calls at the right of the Procedure.
- Changed: Data Cartridge > EWS: the limits of the manual (Dash-34 2.7.2.3): burst and salvo quantity 0-99, burst interval up to 10,000 ms, salvo interval up to 150,000 ms, bingo 0-99. A higher value is refused; one in the file is red.
- Changed: A-G > Pop-up, HADB and TOSS: the target to start with is the first steerpoint of an action of the flight plan (not the take-off or a plain waypoint); the choice stays. With a Maverick, the boresight point is dragged on the map with **Edit points: On** (its bearing and range from its steerpoint follow, 1° and 0.1 NM; up to 20 NM), and the Boresight card is above the Weapon settings, under the Egress.
- Fixed: choosing a flight in the ATO and moving the mouse over the datacard were slower than needed: the program read a pixel of the card (a wait for the graphics card) at each flight chosen and at each move of the mouse. It now knows the card is drawn.
- Fixed: A-G > Pop-up / HADB / TOSS, the sliders stopped for a third of a second at many steps (most with a Maverick): the A-G block of the ROE wrote the datacard each time the minimum altitude changed. It is written when the sliders stop.
- Added: A-G > TASMO, a **Launch speed** slider (the speed of the route by default, with its Mach): it sets the range of the Misdata and the times of the run, and is red outside Mach 0.45 to 0.95 for the Harpoon. A yellow check when the descent to the launch altitude is steeper than 22°: start it earlier and be level at the launch.
- Fixed: A-G > Pop-up / HADB / TOSS, the sliders were slow (most with a Maverick): the page is drawn once a frame, the terrain asked when the points stop moving (it drew the results again at each step), the flight plan read once.
- Changed: A-G > TASMO, the launch of the Harpoon as tested in BMS: AIRCRAFT TOO LOW at 1,000 ft AGL and under (was 1,500 ft); the Launch step gives the pitch between a 22° dive and a 13° climb (PITCH TOO GREAT).
- Fixed: Performance > AAR, the sliders move the plan in real time. The loadout in short writes the low altitude camera as "Camera" (was "Low"). BVR timeline: the Su-30SM2 next to the other Su-30.
- Changed: A-G > TASMO: the checks in one card, red, yellow or grey. The SAM ring of a ship not spotted is yellow when only its area is inside (a launch in range is always inside it), red when the ship's centre is. The search area LARGE is 20% of the range, 8 to 15 NM (no more ±40 NM for a ship not spotted: a yellow check says the area of the ship is larger); ACTIVE RANGE TOO SMALL in BOL under 5 NM between ENBL and DSTR (an estimate). **Write HPN STPT 90** writes STPT 90 only. Each missile keeps its own choices.
- Added: A-G > TASMO, the launch limits of the Harpoon seen in BMS 4.38: AIRCRAFT TOO LOW under 1,500 ft AGL (the Launch altitude slider red; 1,500 ft by default), MACH NUMBER OUT OF RANGE outside Mach 0.45 to 0.95 (the Mach of the launch in the Shot). INITIAL TURN TOO LARGE (over 90°) is red. The Launch step: level, no PITCH TOO GREAT.
- Added: A-G > Pop-up and HADB, **buddy lasing** for the AGM-65L: with the flight split, the role of the element (or the wingman) **Attack** or **LASE (buddy)**. The designator flies its own attack (the mirror of the lead's to start with) to its laser point; its card gives the laser point, the time to hold the laser (the flight of the lead's missiles + 5 s), the laser basket (within 60° of the attack heading of the lead), the range of the laser (10 NM), the same code as the missile, the calls (TEN SECONDS, LASER ON, SPOT, TERMINATE: common use, not in the Dash-34). The heading and range sliders are red outside those limits (estimates). The lead's card says to launch on the SPOT call; the element's kneeboard card says LASE.
- Added: A-G > Pop-up and HADB, the **Maverick** (Dash-34 4.2.4.1, BMS 4.38.2). The Weapon list has the AGM-65 of the load; the missile is launched on the dive line at the **Launch alt.** and **Launch range** (Pop-up 5,000 ft at 7 NM, HADB 15,000 ft at 9 NM to start with), the dive angle comes from them (dark), the Tracking time is the **Lock time**. The controls of the bombs (fuze, stick, range model) are dark, the impact pattern hidden. Red sliders: beyond the range of the Misdata of BMS at the launch altitude and speed, nearer than 1 NM (an estimate), a dive over 60°, over 600 KIAS or Mach 0.95 carried. **Missiles 1 / 2** a pass, the second after the **Interval** (red when it comes too near or too low). The Maverick card: the launch and the time of flight, the limits (bank under 30° at the lock and the handoff, 0.5 to 3 g at the launch), the power (CNTL AUTO PWR: the steerpoint passed 3 minutes before the launch and its side; 60 min power, 30 min video), the acquisition (TGP handoff, or the laser for the whole flight of the AGM-65L). **Boresight · TGP**: a point from a route steerpoint (bearing and range), as OA1 of that steerpoint (Apply writes it) or as a PPT named Boresight (the name from the Ppt.ini of BMS). Apply writes no bomb profile with a Maverick. The attack cards: MSL, the launch range, the time of flight. TOSS stays for bombs.
- Changed: Performance > AAR: **Map filters** at the right of Fit view; the Checks in the right column under the Times; a narrower right column and a wider, taller map.
- Changed: Performance > AAR: **Join after** is a menu, with the time of each steerpoint and the default marked. **FULL** fills the tanks (the internal fuel and the drop tanks of the load), not to the fuel of the take-off; the most the **Onload** takes is the tanks full less the fuel at the join, after the fuel burned to the tanker.
- Added: Performance: the **Fuel** and **Landing fuel** sliders are red above what the aircraft takes (its internal fuel and the drop tanks of the load of the datacard; the internal fuel only for an aircraft chosen by hand). The aircraft files of BMS give no maximum weight, so Stores has no limit.
- Added: A-G > TASMO, the Harpoon pages of the Dash-34 (4.38.2). RBL: the **Waypoint** (TGT-TO-WPT: the true bearing and the range from the ship, for the DED on STPT 90): the missile flies to it, then turns to the ship; the map, the profile, the shot and the steps show it, and the range counts the flight through it. The priority only with the LARGE area. BOL: **ENBL** and **DSTR** sliders (99 NM at most). LOS: no options, the 40 s wings level, the seeker on shortly after the launch. The sliders are red for the alerts of the WPN page (OUT OF RANGE, TGT TO WPT RANGE TOO SMALL, WPT TOO CLOSE, ACTIVE RANGE TOO SMALL, DSTR RANGE TOO SMALL) and for a launch too near for the missile (estimates where the Dash-34 gives no number). A ship on the line of the missile in LOS or BOL is a check (red for a friendly ship, or in LOS). The steps: BIT then power off before take-off, PWR ON 5 minutes before the launch (20 minutes at most), the HUD launch scale at 120% of the range, the heading of the launch in BOL and LOS.
- Fixed: Performance > AAR planned no flight: BMS puts the Refuel steerpoint after the landing, with no time. Now you choose the route steerpoint you go to the tanker from (**Join after**; by default the one nearest to the track while the tanker is on station, else the first one after the target), and the join is the first time you reach the ARIP from it at 420 kt. A Refuel steerpoint in the route with its time works as before. OA1 / OA2 stay on the Refuel steerpoint.
- Added: Performance > AAR, the fuel to reach the tanker: a red check when the fuel at the join is less than 1,000 lb or runs out before it (with the TANK Bingo at the push steerpoint and what to do), and a note when the fuel at the join does not take you home without the tanker.
- Changed: A-G > TASMO: the profile in the look of the vertical envelope of Pop-up: one colour a phase (cruise, descent, missile fly-out, seeker on, terminal) with rounded turns, the descent, the launch, the radar acquisition, the point where the seeker turns on and the POP or SKIM point marked, OA1 / OA2 as triangles and the target as a diamond, the SAM rings as boxes (the low ring under 5,000 ft). The sliders move the plan in real time. The Missiles button goes to the missiles that the aircraft carries. **Write HPN STPT 90** also writes the ship as STPT 99, the target of the attack pages. **Attack in A-G > Pop-up / HADB** chooses the steerpoint of the ship as the target; when no steerpoint is within 10 NM of the ship, it asks to write the ship as STPT 99 first (a point that is not a route steerpoint 1-24 sets Manual entry).
- Added: the ships with a SAM have their ring with the SAM rings of the Map page (the SAM filter).
- Changed: A-G > TASMO: compact rows of buttons as the HARM page, narrower side columns, the Steps in the right column. The same missile on two stations is one choice (the count is the Missiles button). The profile: a wider view and a square-root scale of the altitude (the low altitudes readable), the aircraft before the launch and the flight of the missile after it, which follows the Fly-out (LOW: down at once; HIGH: at the launch altitude to 10 NM, or the enable range in BOL) and the Terminal (POP or SKIM), with the point where the seeker turns on. The map follows the mode: RBL its search area (LARGE grows with the range, MED and SMALL fixed, estimates), BOL the seeker on at the enable range and the destruct point, LOS the line only.
- Changed: A-G > TASMO is for a TASMO (Countersea) flight only; its ships are those your side spotted, with the ship of the task (the ATO gives it, spotted or not): a ship nobody saw does not show (no peek at a carrier not yet in action). The ship of the task first, else the nearest to the task steerpoint that is not a patrol boat. **Map filters** at the right of Fit view; the menus in the dark look; narrower side panels and a taller map.
- Fixed: A-G > HARM > SEAD: the text of Package time and the switch Launch outside the rings stay inside their card.
- Added: **A-G > TASMO**, the attack of a ship by the flight chosen, laid out as DEAD. The ships of the campaign near its task, with the fog of war: an area of ±3 NM when your side spotted the ship, ±40 NM when not. The weapon of the load: an anti-ship missile (the weapons that BMS makes for ships, so every aircraft that carries one: Harpoon, Penguin, Kormoran, Exocet, Kh-31A, Kh-35, ASM-2, YJ-12...), its range from its Misdata at the launch altitude; with a Maverick or bombs, **Attack in A-G > Pop-up** plans the attack there, the ship as the target. The launch point outside the SAM rings of the ship (the low ring under 5,000 ft) and inside the range, under the radar horizon of the ship; the descent before the ship sees you; the radar acquisition when the ship is not spotted (the range of the radar of your aircraft, the horizon), and BOL when it comes after the launch. The Harpoon options of the WPN page (RBL, BOL with the enable and destruct ranges, LOS, search area, priority, fly-out, terminal) and the steps of the Dash-34. The map or the profile; the shot; the checks. **Write OA1 / OA2** (the launch, the acquisition or the descent, on the steerpoint of the route nearest to the ship) and **Write HPN STPT 90** (the ship as the Harpoon target). **Add card**: Smart TASMO and the classic card with the map; both in Add all cards. Map > Display > A-G: **TASMO**.
- Added: the enemy patrol boats (no SAM of their class, a ring against low targets) have a dashed MANPADS ring on the Map page (under 15,000 ft).
- Added: Performance > AAR, **RV HEAD-ON**: on the first leg of the track you fly its reciprocal, offset by two turn radii (about 8 NM), and turn 180° (LEFT or RIGHT, at 30° of bank, 400 kt) behind the tanker to roll out 2.5 NM in trail. The page, the map and the cards show the turn point, its time, its range and the clock position of the tanker.
- Changed: Performance > AAR as the real procedures (ATP-56): the rendezvous have their names, **RV GOLF** (en route), **RV ECHO** (anchor: the ARCP is the anchor, the ARCT a pass of the tanker over it), **RV HEAD-ON**; the **ARIP** is where the rendezvous starts, set as its distance before the ARCP (or before the turn), and OA1 is always the ARCP, OA2 the ARIP; a note when the ARCT is more than 1 minute from your Refuel steerpoint; the procedure starts with ARCT − 15 min (levels, A-A TACAN, Mode 3, armament, timing). The SOP Rendezvous options have the same names (RV GOLF, RV ECHO, RV HEAD-ON in place of the point parallel, which BMS does not fly).
- Changed: Performance > AAR: the side of the turns of the tanker is not known (it depends on where the tanker comes from): the map and the cards show both racetracks and the line of the track, the times use the line. The four values are on one line, the buttons of the left card are in rows of the same width, the Onload slider is red (with the max) above what the tanks take, the Times table is under the Smart card.
- Added: **Performance > AAR**, the refuelling of the flight at its tanker (TANKER 1 / 2 of the datacard), on its Refuel steerpoint. The tanker flies its racetrack (BMS 4.38: 300 KCAS, turns at 30° of bank) and does not turn to meet you. **EN ROUTE**: the join where the tanker is at the time of the steerpoint; **ANCHOR**: from the ARIP behind the anchor as the tanker passes it (HEAD-ON comes in the next version). The gap at the ARIP, the fill (FULL, to the JOKER, an AMOUNT) from the fuel plan, the times and the fuel at the ARIP and at the join, the checks (a tanker without boom or drogue for you, too late, the tanker gone), the procedure for the boom or the probe with the calls by their names, the map. **Write OA1 / OA2 in the DTC** puts the anchor (or the join) and the ARIP on the Refuel steerpoint. **Add card** (top right): the Smart AAR card (with the Tanker topics of your SOP) and the classic card with the map; both in Add all cards.
- Added: Map > Display, the sub-sections A-A (DCA, OCA), A-G (Pop-up/HADB/TOSS, SEAD/DEAD) and AAR (**Tanker and rendezvous**).
- Changed: the datacard picks the tankers as BMS 4.36+ refuels: the KC-135 and the KC-10 have a drogue too, so a probe aircraft takes them after the drogue-only tankers (KC-130, C-160, IL-78), which a boom aircraft never takes first.
- Changed: Squadron > ROE / SOP, the bar of a sub-page is on one line (Chosen only is one button, + Custom is shorter) and Wide view leaves it where it is: no button moves. The SOP sections and topics roll up and unroll as the ATO does (also Fold all / Unfold all), the side columns fade away and back with Wide view, and the other sub-page fades in when you change sub-page.
- Fixed: a click on an option of an open SOP topic made its options flicker (they faded in again at each choice); the FENCE, comms and fuel phase was blue in place of orange.
- Fixed: Squadron > ROE / SOP, the buttons of the bars of the sub-pages changed size (and wrapped their text) when the page was narrow or with AUTO / MANUAL: now they keep their size; All topics / Chosen only, Wide view and Fold all are small, + Custom section and Clear SOP stay together at the right.
- Changed: Squadron > ROE / SOP is simpler: each sub-page has its **AUTO / MANUAL** switch and its **Clear**, in its bar. ROE AUTO: the ROE of the mission and your choices; ROE MANUAL: only yours (in place of Manual ROE). SOP AUTO: the program chooses the SOP of the Smart card and adapts them to the mission; SOP MANUAL: only the topics with SMART, as you chose them (Adapt to mission is gone: it is what AUTO does). **Clear ROE** takes your ROE away and puts the ROE in MANUAL; **Clear SOP** takes every SOP topic away. The Clear under the preview and in the Smart card column are gone. A choice saved with Adapt to mission off opens with ROE and SOP in MANUAL.
- Changed: the window of a custom section says what a section is, has labels over the fields and an example from the SOP of the program (Anti-collision / flash, LTS, FLASH MOVING = Flash as soon as the aircraft moves), and shows what the card writes for each topic (RNG: LTS FLASH MOVING).
- Added: Ready to fly > Save kneeboard (and Write all) also writes the pages for OpenKneeboard when its button is shown, after the BMS folder.
- Changed: Squadron > ROE / SOP, SOP sub-page: each topic is a strip with its value (no drop-down list); a click opens its options under it as strips, with Own text, the full text of the option, CARD (SMART in MANUAL) and Clear. Each phase has its colour (blue the ground and the field, orange the mission, purple the conditions, red the emergencies, teal the own sections).
- Changed: the ROE and SOP boxes of the datacard hold 7 lines at most, the text 12 px at the smallest (8 lines were hard to read in the cockpit).
- Changed: the Clear button of the Smart card column is **Clear ROE** on the ROE sub-page and **Clear SOP** on the SOP sub-page.
- Fixed: with an A-G block of the mission, MIN RLS 15K and PID BEF RLS were never written, also when the block does not write them (SEAD): now a rule is left out only when the block writes it (the strip has the yellow dot of the mission), and the box of the datacard counts it right.
- Changed: Squadron > ROE / SOP, two Clear buttons. **Clear** under the preview clears the datacard: no ROE, Manual ROE on (the ROE of the mission are not written), no SOP topic in its SOP box; the SOP topics stay chosen for the Smart card. **Clear** in the Smart card column clears the Smart card: on the ROE sub-page its ROE (the same as the datacard, Manual ROE on), on the SOP sub-page its SOP (AUTO: the topics that are not in the SOP box of the datacard; MANUAL: the Smart ticks).
- Changed: the "Default for" kinds of mission of a preset are strips as the rules; the strips are on two columns, all of the same width, a long text on two lines; Discard is red.
- Fixed: the Smart card on the ROE / SOP page showed JOKER and BINGO only after a click: it is drawn again when the values of the datacard change.
- Changed: Squadron > ROE / SOP, ROE sub-page: the rules are clickable strips, as the threats of the HARM page (Data Cartridge), in place of the chips: green for a key rule (datacard and the key of the Smart card), blue for another rule (datacard). The value of the mission has a yellow dot, struck through when your choice replaces it. The A-A and A-G blocks of the mission are now in the right column, under the Smart card.
- Changed: the ROE and SOP boxes of the datacard hold what fits, not 5 lines: the page measures the text as the card draws it, and the counts say the lines used at the smallest size ("ROE 6/8 lines"). Each rule starts with its label in bold (WPN, ID, COMMIT, BUGOUT; the tags of the SOP phases), the text that goes on starts a little in. The choices of a list are in the order of the list (BUGOUT: BINGO/WINCH/MUD SPIKE…), not in the order of the clicks. The preview of the page draws the boxes as the datacard does.
- Changed: Squadron > ROE / SOP, the chips of the ROE in a grid of the same width (the long ones on two cells); the ticks card and Smart of a SOP topic are now the buttons CARD and SMART; SOP, a **Wide view** button hides the columns of the presets and of the Smart card (the phases on up to four columns).
- Fixed: Smart ROE / SOP card, a long value of the key box (ID, BUGOUT) ran over the next cell: now it goes on two smaller lines, and when even so it does not fit it is cut with "…" and the whole rule is written under the key box (KEY ROE).
- Added: Squadron > ROE / SOP, the **RULES** sub-page (shown with Settings > Mission & squadron > Edit the Smart card rules): the table of the rules of the Smart ROE / SOP card, one row for each SOP topic (the topics of the custom sections too). A click on a cell changes it: tier, fixed, and for each condition IN, 1ST (Emergencies), SET (a value of the topic or your own text) or OUT. Your rules stay on this PC; the commander changes the rules of the squadron, which go to all its pilots. Only the changed rows are kept, so a new default of the program still comes. Reset to default, Changed only, Export / Import as text. The Smart card column says when the rules in use are not the defaults.
- Changed: the **Squadron > ROE / SOP page**. Two sub-pages, **ROE** and **SOP**; at the right, the column of the **Smart ROE / SOP card** with its picture (bigger than the datacard preview), what it holds and "How it works". **AUTO / MANUAL**: the program chooses the SOP topics of the Smart card (a green dot marks them), or only the topics with the Smart tick go on it. **Adapt to mission**: the ROE of the A-A and A-G pages, and the changes for the weather and the night (a yellow line under the topic). On the ROE sub-page your choices are added to the ROE of the mission, and your choice replaces a mission value of the same rule (weapons status, commit); **Manual ROE** writes only your ROE, on the datacard and on the Smart card. On the SOP sub-page one **Fold all / Unfold all** button, the phases on up to three columns.
- Changed: Smart ROE / SOP card, a bar after the tag of each phase ("ENR| TURNS CALLED · …"); what the pilot wrote (a free text on a topic, the topics of an own section) is always on it, first.
- Changed: Smart ROE / SOP card, the tag of each SOP phase (MSN, GND, T/O, ENR…) in bold. On the ROE / SOP page the change of the day says what the Smart card writes and why, for example "Smart card: RADAR TRAIL (marginal weather at landing)".
- Changed: the **Smart ROE / SOP card**. Key box: JOKER, BINGO, LASER, M4, then WPN, ID, COMMIT, BUGOUT. Under it the other ROE (other rules, restrictions, own lines, the A-A and A-G blocks), then the SOP in short form, one line for each phase in the order of the flight. Which SOP topics go on it, most important first: the topics that the conditions of the day change, what the pilot wrote, the topics of the conditions of the mission, the fixed topics; in each group the topics of flight safety first, then the procedures, then the routine ones. The Emergencies go in a box at the bottom (CSAR first over the enemy); the space left takes the other topics chosen. The page shows what the Smart card holds.
- Added: the conditions of the mission on the Smart ROE / SOP card, one rule table for every SOP topic (checked with AFMAN 11-2F-16V3): its tier (safety, procedures, routine), whether it is always on the card, and what each condition does: IMC or marginal weather (MVFR: clouds below 3,000 ft AGL, a visibility below 8 km or Inclement) at the departure field, at the landing field or at the target, night, training, tanker, A-G, over the enemy. For example: IMC at landing gives Recovery STAR + ILS/TACAN (a new Recovery option), Break SINGLE SHIP, Formation landing PROHIBITED; marginal weather at landing gives Radar trail recovery and straight-in; IMC at take-off gives SID, marginal weather a radar trail departure; night gives taxi 300 ft on the centerline and STEADY TAXI lights; over the enemy, silent turns (called turns in IMC) and the ops check. The page and the datacard keep your choice.
- Added: SOP, Night take-off lights (anti-collision on, position lights flash) and the Anti-collision option STEADY TAXI; FLASH HOLD is now FLASH EOR/HOLD, Formation landing NO is now PROHIBITED.
- Changed: Map, a screenshot taken with a turned frame (for the datacard, the kneeboard or the target picture): the names, the labels and the symbols of the units (friendly, enemy, air defense) come out level in the picture, turned with the frame, each at its point. A loading bar shows while the screenshot is taken.
- Changed: Settings > Kneeboard, the values of the Cockpit tone (Brightness, Contrast, Also on dark pages, Preview) show only when Cockpit tone is on.
- Changed: A-G > Target, a callout is one gesture: push on the point, drag to the place of the label, let go, then type the text (a click puts the label above and to the right). The line goes to the side of the label nearest to the point; a **Line** button (shown with a callout selected) sets the side: Auto, left, top, right, bottom. With Select, drag the label to move only the label.
- Fixed: A-G > Target, the colour of a symbol (a swatch or the colour picker) now colours its label too (frame and text), not only its line.
- Added: A-G > Target, a **Size** button in the tool bar: each click goes S, M, L, XL. It sets the size of the next symbol, or of the symbol that you select. Its lines, heads and text change, not its place.
- Added: A-G > Target, Page card, **Label size** (S, M, L, XL) for the labels that the program writes (threats, units, names).
- Added: the colour picker of the program (as on the Map page) in the tool bars of A-G > Target and of the Briefing room. The colour that you choose stays as a swatch; in the Briefing room it goes to the other pilots as the other colours do.
- Changed: Briefing room, one **Size** button (thin, medium, thick) in place of the three width buttons.
- Changed: Settings > Kneeboard, Save to OpenKneeboard is a three-way switch (Automatic, Always, Never) in the colours of the program; the texts of Save to OpenKneeboard use Simplified Technical English (ASD-STE100), as all the new texts of the program.
- Fixed (1.4.0-beta.1): the green buttons of the Squadron page and of the Briefing room (Join the room, Open the room) did not show.
- Added: Kneeboard > **Save to OpenKneeboard**: the pages of the kneeboard as PNG pictures at their true shape (the datacard pages at 1600 x 2400), in the Left and Right folders of Saved Games\BMS Cards\OpenKneeboard (or the folder of Settings > Folders); the pages written before are taken away. A Folder tab of OpenKneeboard on that folder shows them and follows every save. The button shows when OpenKneeboard is found on the computer; Settings > Kneeboard can show it always or never.

## 1.3.0 (2026-11-22)

### Highlights

- **A-A page**: DCA (the area of a CAP flight, the FEZ on the threat axis and its DTC lines), QRA (the scramble line on alert, the vector and the intercept once launched) and OCA (the SWEEP or ESCORT of a package: position, commit, stop, target area), each writing an A-A block in the ROE of the flight.
- **A-G page** (the Weapons page): HARM with a SEAD planner (the shots that protect the package) and a DEAD planner (HARM standoff, Hunter-Killer, bombs), the ALIC codes on the fire control radar; the checks of the manuals and an A-G block in the ROE.
- **Target picture** (A-G > Target): the plan of the objective, a picture of the map or a screenshot, with the DMPI of the DTC, threats, sensor filters and drawn symbols; pictures without a target; Put on datacard.
- **Smart cards** and dark cards for the cockpit: Attack, SEAD, DEAD, DCA, OCA, QRA, Weather and ROE / SOP, and the Smart mission card; Cockpit tone for the kneeboard.
- **DTC AUTOs on the Map**: PPT, BULLSEYE, FLOT, SAM FRIENDLY, ATTACK, NOE, FEZ, COAST (F-15 SIT lines) and tanker tracks, with a preview before writing and Fit after; labels and colours of the package flights; Copy of the map.
- **Missions in folders** on Squadron > Missions; Tactical Engagements with every faction open; the BMS training missions.
- Warnings that stop an action are red, and buttons with nothing to act on are dimmed.

### All changes

- Fixed: the A-A line of the DCA, OCA and QRA pages and the weapon of the A-G pages counted one missile or bomb per station ("1× AIM-120B · 1× AIM-120B…"); each weapon now has its total, as on the datacard.
- Changed: the warnings that stop an action or say that something is missing are red everywhere (A-G > Target, ATO, ROE, Kneeboard, seat, Map, Squadron, Briefing room, Organization).
- Changed: buttons with nothing to act on are dimmed: Add card of A-G (no attack, no SEAD or DEAD flight, no target), A-A (no flight for the page) and ROE / SOP (nothing chosen); Put on datacard without a picture; HARM tables and Auto PPT without a DTC; the AUTOs of the Map without a DTC (COAST outside Korea).
- Fixed: Squadron > Missions said "loaded" in red; in the Briefing room a failed Copy or screenshot was not red.
- Fixed: a Picture of the Target page no longer shows the threats, the units and the DMPI boxes of its place, nor the Target information page and the From the datacard card; Put on datacard brings its frame bar (under the picture) into view.
- Added: A-G > Target, ＋ Picture: a screenshot with no target (an aircraft to know in A-A, a view of the area), named as you like, with the Screenshot and Map views and the drawing tools; Add card makes one Picture card; Put on datacard puts it on the datacard, which goes with the mission (the entry itself is kept for the session, as the other Target pictures).
- Added: three AUTOs of the DTC editing: SAM FRIENDLY (the forward edge of the friendly SAM rings near the route, one LINE), ATTACK (from the A-G attack page: IP, PUP, apex, release, target, egress, and the run-in V, two LINEs) and NOE (the walls of the valley of the low part of the flight plan, where the terrain rises to the altitude of the leg, two LINEs; needs the terrain of the BMS folder).
- Changed: SEAD and DEAD aim the HARM at the fire control radar of a SAM (ALIC 202 Fan Song for the SA-2, 203, 204, 205, 206, 210, 211 and 217 for the TELARs of the SA-11 and SA-17, 230 for the Hawk), as the HARM page of the DTC lists them with a T.
- Fixed: the A-A and A-G blocks of the ROE are written as soon as a flight is chosen (no need to open its page) and the ROE page shows them when it is opened; only A-G missions get an A-G block. On the A-G pages the Edit points button sits on the left, Fit view and the map filters on the right (as on the A-A pages).
- Fixed: Copy the map in the Briefing room did nothing; it copies the map with the drawings and the cursors (for every pilot in the room, with or without the pen), with a progress bar. Fit keeps the AUTO menu open. Map > Display: HARM is now SEAD/DEAD.
- Added: Copy on the Map and in the Briefing room: the map as it is shown, with the drawings, in the clipboard. The VHF preset of your flight (VHF 15 for the first flight of the package, 16 for the second...) in the empty cell left of Callsign on the datacard. A User Guide button next to Settings. Fit next to Automatic lines: after an AUTO the map shows what it wrote. Your own flight can have a colour too (click its label), and the labels of the package flights can be dragged along their route.
- Changed: AUTO > FEZ is dimmed for a flight that no A-A page plans; the combined Smart mission card comes first when cards are chosen.
- Added: on the Map, the label of the flight and of the tanker tracks can be dragged along its route (double click: back to its place); the other flights of the package can have a colour of their own (click one of them with the editing on, Colour); the pointer on an AUTO button previews what it will write, and what it would replace blinks red. The labels moved and the colours are kept with the mission.
- Changed: the escort lines of A-A > OCA bend back to the push point.
- Fixed: in a TE every faction is open: choose one in the ATO (or a flight of it) and it becomes yours, its flights load on the datacard and the map shows the flights of every side (a TE has nothing spotted). Campaigns are unchanged. Settings > Other factions says when a squadron keeps the other factions hidden.
- Changed: the A-A and A-G blocks of the ROE are on the datacard (WPN, COMMIT and the main rule of the A-A page; the release minimum, the abort speed, PID and the calls of the A-G pages), never cut; the blocks no longer repeat weapons and tactics (HARM mode, DEAD tactic, OCA position, stern conversion), which are on the pages and the cards.
- Changed: the OCA sweep area is one outline around the track instead of a box for each leg, and the DTC lines follow it: a sweep writes the outline of its area (two lines, one each side), an escort a box open on the side of arrival around the target, touching the STOP and COMMIT circles; no track line (the steerpoints show it); AUTO > FEZ of the DTC editing writes the lines of the A-A page of the flight (DCA, QRA or OCA).
- Fixed: A-A > DCA (and OCA) could stay empty when the Map had drawn it before the page was shown; DCA says when the flight is an OCA mission.
- Added: A-A > DCA plans the QRA flights. On alert: the scramble line on the threat axis (how far out a raid must be seen to meet it at the range chosen), checked against the friendly radars and the enemy airbases. Launched by the campaign (INTERCEPTION): the vector, ANGELS, the intercept point and time against the target your side has spotted (else the Intercept steerpoint of BMS), the commit, and the stern conversion when the ROE ask for VID. It writes an A-A block in the ROE, DTC lines, a QRA card with the map, a Smart QRA card and the Smart mission card.
- Added: A-G checks from the manuals: a pop-up under 350 KCAS (300 above 10 000 ft AGL), a ripple faster than the racks release and a cloud base under 2 000 ft AGL over the target are shown in red; the toss angle ends at 45°. The A-G pages (Pop-up, HADB, TOSS, SEAD, DEAD) write an A-G block in the ROE of the flight (minimum release, abort speed, PID, the night cue, the ceiling; the HARM mode and the calls), with Edit in A-G.
- Added: A-A > OCA: the SWEEP or ESCORT of a package (the lead, the side and the position code of the NATO manual, the commit of the manual, the stop from the package, the target area), with a time slider along the route of the package and the problems in red (a SWEEP alone in its package is an independent sweep; the night of an embedded escort from the date of the campaign); it writes an A-A block in the ROE of the flight, its lines into the DTC, an OCA card with the map, a Smart OCA card and the OCA module of the Smart mission card; Map > Display > OCA.
- Changed: the Weapons tab is now A-G; the BVR tab is A-A, with DCA (the FAOR of a CAP flight), OCA and Timeline.
- Added: A-A > DCA: the area (FAOR) of a CAP flight (BARCAP, CAP, AMBUSHCAP, TARCAP, DCA, HAVCAP, RESCAP): the FEZ on the threat axis from the CAP points, its block and weapons control, COMMIT / STOP / DROP and the hardwall with the next CAP, with sliders from the profile of the mission down to the minimums of BMS and the problems in red (the threat axis from the nearest enemy units, SAMs and airbases; WPN on the COMMIT line, DROP on the STOP line, the time on station, the hardwall white and dashed); it writes a FAOR block in the ROE of the flight, its lines into the DTC, a FAOR card with the map, a Smart BVR card and the FAOR module of the Smart mission card; Map > Display > DCA; the DTC editing of the Map page has AUTO > FEZ.
- Changed: Add all cards asks Classic or Smart; the Smart SEAD card lists up to eight launches with yours in bold; the Smart DEAD card draws the pair of the player chosen; the Smart Target card names the places and objectives near the target.
- Changed: the windows that choose Kneeboard cards are as wide as their cards (no side scroll); the Smart Attack plan shows the zoom chosen on the Weapons map; the Smart Target card shows the SAMs, units and impacts of Fill from the datacard, now on at first; short weapon names (AGM-88).
- Added: Smart SEAD and DEAD cards, and the Smart mission cards: one page with the task (Pop-up, HADB, TOSS, SEAD or DEAD), the target, the weather over it (checked against the attack or the cruise level) and the ROE / SOP; every Smart card names the flight and its package.
- Added: Smart cards for the Kneeboard, in the look of a real smart card (key numbers in a box, a drawing with its values, red for the limits): Attack (Pop-up, HADB, TOSS) with the side profile over the real terrain and a plan view with contour lines, spot elevations and the places, bridges, towers and enemy units near the attack (ICAO / NATO symbols); Weather; Target; ROE / SOP. Chosen next to the classic cards in Add card and Add all cards.
- Added: Map > Display > HARM: the drawing of Weapons > HARM for the flight (its SEAD plan, its DEAD tactic, or else the Single shot); Pop-up/HADB/TOSS and HARM are off at first.
- Changed: headings and bearings are shown magnetic, with the magnetic variation of the theater (BMS 4.38); offsets, VIP / VRP and winds stay true.
- Changed: the theater projection is read from the Projection string of Theater.txt; the MSA / ERAA use the highest ground of every km of the height map, made once in the background at the first start and kept in the program folder (a peak between the samples is no longer missed, and no slow second pass).
- Changed: a TE with its own .ini is handled like a training mission (its DTC opened with it, closed when another is chosen, protected); the DTC button of the map is red when no DTC is open; TE_New / TE_New_NT are no longer listed.
- Changed: the messages that stop an action are shown in red; the TE / Training menu is as wide as the campaign menu.
- Fixed: with the animations off in Windows the Kneeboard cards could not be dragged: the program now asks at start whether to have the animations.
- Fixed: a mission applied to a new DTC without the sections WDP adds (NAV OFFSETS, ICP, Laser, FCC) lost those lines: they can now be added.
- Added: the BMS training missions (.trn) in the TE menu, now "Select a TE or Training".
- Added: training missions open their own DTC, protected unless Settings > General > Edit training DTCs is on.
- Changed: documents, pictures and maps on the Kneeboard say No dark version available.
- Changed: Select none / Select all in the windows that choose Kneeboard cards; the Target details card chosen by default.
- Added: dark datacard pages on the Kneeboard (Datacard and MDC format).
- Changed: Target cards always in the Paper (BTG) layout, light or dark; Write OA1 / OA2 says No DTC when none is open.
- Fixed: an F-16 flight in a package led by an F-15 wrote the F-15 kneeboard files and DTC.
- Changed: one dark look for all the cards (the page of Weather SIGWX); Target cards keep their picture as filtered, Program and Paper (BTG) made right for dark cards, with a note on which style goes with the look.
- Added: Cockpit tone (Settings > Kneeboard): the kneeboard pages written darker and with more contrast for the cockpit (Brightness / Contrast as in Photoshop, optional on dark pages).
- Changed: warnings shown in red; map offsets need an open DTC; Target: Save PNG on the Page title row.
- Fixed: Add all cards made the SEAD, DEAD, Attack and Target cards without their map; the side profile of the dark Attack card was light.
- Added: Kneeboard: a ☀ / ☾ button for the look of one card (kept by the Light / Dark cards button) and Add all cards (every card of the flight, chosen on their pictures); Send card at the top.
- Changed: one Add card a page, at the right of its tabs (Weapons, Weather, ROE / SOP); Target: Put on datacard at the top, Save PNG in Page.
- Fixed: the departure airport was listed among the targets.
- Fixed: the Light / Dark cards button did not switch the cards after a restart (their other look was not kept); the weather card profile went past the right edge.
- Changed: card text plain weight again, at least 22 px; the cards keep a light and a dark look and the Light / Dark cards button switches those already on the kneeboard.
- Changed: card text blacker and heavier (also Target and ROE / SOP cards); one Light / Dark cards button; a loading bar while the kneeboard is written.
- Added: dark cards (Kneeboard > Light cards / Dark cards) for SEAD, DEAD, Attack and Weather; heavier letters on the cards for the cockpit.
- Changed: sharper kneeboard pages in the cockpit: a better DXT encoder, mipmaps that keep text dark, and cards drawn with larger small text, darker greys and thicker lines.
- Added: F-15 AUTO COAST (Korea): ECOAST and WCOAST along the coast of the peninsula; a colour picker in the look of the program for the SIT lines.
- Fixed: the banner of a line being drawn moved to the right at every point.
- Added: Map lines: snapping to nearby points (switch in ADD), the side lengths of rectangles in NM (also as labels), any colour for the F-15 SIT lines, SIT line buttons with the initial of the name (6E, 11H...).
- Added: F-15 SIT lines (BMS 4.38.2): with the F-15 kneeboard the Data Cartridge shows the SIT lines 1-12 and the Map draws and edits them (lines 6-12 with 30 points and breaks, name, colour, dash, shown on the SIT); saved in the DTC, the campaign file and the mission.
- Fixed: writing the campaign / TE .ini no longer drops the F-15 SIT lines ([F15_SIT_LINES]) of the BMS F-15 SIT Lines Editor.
- Added: SEAD Package time slider (ROLEX late / LEEROY early, ±5 min in 15 s steps) that moves the times of the package but the SEAD flights, shown on the map, the scheme and the cards.
- Fixed: DEAD Bombs / Maverick map card without the attack profile; "HARM impact" in the SEAD / DEAD legends.
- Changed: DEAD HARM standoff bait arc at the ECM-on range (the ECM slider), "ECM as needed" in the bait texts; the DEAD scheme with the ways, clearer colours, the events and a legend.
- Changed: DEAD 4-ship: #3 and #4 fly the tactic as a second pair round the other way; the killer goes on round its orbit after its HARM.
- Changed: DEAD Hunter-Killer with one anchor and the killer's HARM when the SAM shoots at the hunter; Bombs / Maverick with the mark, the attack from the anchor and the hunter's cover point; top cover only for a cover role.
- Changed: SEAD / DEAD buttons at the top (HARM tables, Auto PPT, Add card); DEAD Hunter-Killer and Bombs / Maverick drawn as the Training Manual; OA elevation 0 by default (no terrain).
- Changed: SEAD HARMs launched for the most cover (a switch to keep launches outside the rings), the total covered shown; DEAD drawing cleaner (texts apart, longer orbit, smooth dashed egress, thin arrows), the killer orbiting with the hunter, Bombs / Maverick drawing the Weapons attack lines on the map; Map / Scheme next to the title.
- Fixed: SEAD and DEAD use the SAM rings of the Map page (the Ppt.ini range), so no SAM crossed on the map is left out; the Map page gets its own filters back after the Weapons pages. New: the uncovered parts of the protected routes in red on the SEAD map; the loading bar while the cards are prepared.
- Changed: the maps of Weapons, SEAD and DEAD keep their view across tabs, the zoom buttons by half a level; SEAD launches kept outside the ring of their SAM, the time before the first impact shown, Azimuth by the side of the route; DEAD roles swapped within a pair, the drawing with its labels, the nav offsets reorganised (OA elevation by 500 ft).
- Changed: SEAD and DEAD keep the zoom chosen; DEAD Fit view as the HARM page and the card with the view of the preview; the HARM footprint and seeker in DEAD; the Hunter-Killer bait inside the WEZ (ECM on); OA1 / OA2 elevation; green only for launches; the SEAD first impact slider live; the Single shot line blue.
- Changed: DEAD: the HARM range and seeker ring on the map, fixed role colours, phase colours in the scheme, a chevron on the arcs, the ECM slider live, no flicker; the anchors as PPT types BMS knows; the attack pages open on the steerpoint nearest the SAM; Manual nav offsets outside the flight plan. HARM standoff (Single shot): AGM-88 by default, emitters only SAM PPTs and flight plan steerpoints, the seeker ring light blue.
- New: DEAD planning on Weapons > HARM (SEAD | DEAD): the target SAM of a DEAD flight with its rings and radars, HARM standoff, Hunter-Killer or Bombs / Maverick, the orbit side, roles for each seat, the altitude check, the anchors as nav offsets (OA1 / OA2 to the DTC, or as PPTs), a DEAD card for the Kneeboard; the Single shot page lives on inside DEAD. A red warning for SAMs with a fire control radar on each launcher (TELAR), in SEAD too.
- Changed: SEAD cover: a HARM covers while it flies; a SAM is on while any flight of the package is inside its ring; the way back gets HARMs too; one row for each launch in the scheme.
- Changed: SEAD uses all the HARMs of the flight, spread over the time the protected flights are inside the rings (ingress first, each HARM covering until its max range); POS (to a flight plan steerpoint or a PPT) or HAD; a scheme view with the events; the tasks of the protected flights; two SEAD cards to choose from.
- New: SEAD planning on Weapons > HARM: the HARM shots of a SEAD flight that protect the flights of its package (the SAMs on their routes, the impact at 85% of the ring, the launch time and point of each aircraft, Priority or Azimuth sort), the HARM tables and PPT checked against them, a SEAD card for the Kneeboard.
- Fixed: the Objects box of the map filters switches the political places (cities, towns, villages) too.
- Changed: opening a campaign chooses the flight the player chose in BMS (its seat too), else the next flight of the player's squadron.
- Changed: the Target information card shows the graphic in place of the list of the components.
- New: the aim points of the two detail pictures can be chosen (Target information > Details).
- New: Attack cards for the Kneeboard (Weapons > Add card): one for each role of the flight, with the attack drawn on the map chosen on the Map page, the side profile, the parameters, the spacing of a split flight and the nav offsets.
- Changed: Weather > Add card opens a dialog with the SIGWX, RADAR and WIND cards to choose from.
- Changed: each mission folder has its own colour; the folders inside take it.
- Changed: TOSS Egress: heading, range, then Egress alt. (was OA2 alt.).
- Changed: the fragments of the bombs follow the envelope graphs of the manual in space and time (a point is dangerous only while the fragments pass it): the lethal zone, the fragmentation MRA, the safe escape and the deconfliction of a split flight (which now says what sets the spacing).
- Changed: the egress (its heading, its range and the OA2 Egress point) starts at the release point instead of the target, in Pop-up, HADB and TOSS.
- New: a joined egress for a split flight (Egress: Split off): the element goes out to the lead's egress point and rejoins visually. A toss in formation can be split on the egress only.
- Fixed: the egress heading of HADB and TOSS was missing (the Target tab, the shared egress).
- Changed: Save closes the Settings window.
- New: a split of the flight on the Weapons page: in Pop-up, HADB and TOSS, Split gives the element (or wingman) an attack of its own, born as the mirror of the lead's (Rejoin drops it), LEAD / ELEMENT chooses the one shown; the other group is drawn in white; a deconfliction card gives the spacing after the lead, amber when only the timing clears a conflict, red (with the sliders that clear it) when an attack parameter can. Apply writes the attack of the seat chosen on the Datacard. The check starts at the split point (pop-up Type 1 PUP, Type 2 VRP; HADB line-up point; TOSS OA2 or VRP), since the flight shares the ingress.
- Fixed: "Edit points" flickered on the Weapons and HARM pages when they were drawn again.
- New: Weather cards for the Kneeboard (Weather page > Add card), three kinds. SIGWX and RADAR (satellite clouds and radar echoes): the chart around the route with smooth isobars and H / L, the profile along the route (clouds, rain, fog, 0 °C, contrails, winds), the METAR and TAF of departure, target, landing and alternate in plain words, the contrail levels. WIND: winds and temperatures aloft at FL060, FL180 and FL300 at the target time.
- Fixed: the Weather page showed no clouds above 9 999 ft with the BMS 4.38.2 maps.
- Changed: checked with Falcon BMS 4.38.2 (4.38.1 still works without a warning).
- New: BVR timeline: the Su-30SM2 with the AA-13 (R-37M) and the AA-12B (R-77-1) of BMS 4.38.2; their abort range from estimated values.
- Fixed: weather reports with the maps of BMS 4.38.2 and F4Wx: clouds above 10 000 ft are reported (they read as CAVOK), Sunny has no clouds, the cover is read in eighths, shower cumulus give SHRA / SHSN.
- Changed: the weather of an hour without its own map follows the moving map of BMS (as its briefing does); the TAF gives the changes of the coming hours (FM / TEMPO) from the hourly weather maps.
- Fixed: "Not saved: Kneeboard" came back when the Datacard tab was opened after a save, with nothing changed; the Save button of the Kneeboard page now agrees with the tab bar.
- Changed: Weapons > Target: the plan (now Synthetic) and the picture of the map can be turned (Attack up puts the attack heading at the top); new Targeting pod filter with its display; the infrared filters renamed; no Edit points on the tab.
- Changed: Weapons > Target: three columns as the Pop-up tab, the annotation tools as a bar over the picture (as in the Briefing room), a tidier From the datacard card, two more filters (IR black-hot, NVG), a cursive handwriting for the notes.
- Fixed: the message boxes of the program stood at the bottom of the window after the Missions list was opened; all the groups of the Missions list can be closed.
- Fixed: Weapons > Target: the levels chosen on the lent map did nothing. Changed: the zoom of the live map is the Width chosen (free again in the frame of the picture).
- Changed: Squadron > Missions: each campaign has its colour in the list; the Squadron groups are your online squadron (the one that sent the mission, or the one you were in when you saved it).
- Changed: Weapons > Target: the Map background is the live map first (choose what it shows), then Take picture; Handwritten notes in the Filter card, also for the remarks; the plan of an airbase shows its runways and taxiways. Fixed: the handwriting was not shown.
- Fixed: the tabs of the Squadron page moved when the Briefing was opened.
- Changed: Squadron > Missions: Saved and Received side by side; New folder at the top, ＋ for a folder inside one; folders open and close; folders can be dragged into each other; select all, Move to and Delete at the head of the list. Fixed: dragging missions in the desktop program.
- Changed: Weapons > Target: the map background has Edit points, Map filters and Buildings (the buildings of the objective on the picture); the plan zooms (wheel or − all +); Add target makes a WPN TGT in the DTC; the select tool shows a pointer. Fixed: the LEVELS menu went missing from the Map page after a frame of the map.
- New: Squadron > Missions: search, groups by campaign, squadron or date, and folders of your own (drag missions onto them, or select several and Move to). The folders are only in the list: the missions stay where they are on the disk. Long lists open at once and show a hundred missions at a time.
- New: **Weapons > Target**, a target picture in the style of a Basic Target Graphic. Background: the plan of the objective (from the BMS files), the map of the Map page (its base map and layers) or a pasted screenshot (BMS Recon view), with filters (Recon B/W, IR, Recon 1980s). "Fill from the datacard" draws the DMPIs with their TGT STPT, the attack of the attack planner, the enemy SAM rings and units; BTG symbols and notes by pen are drawn by hand. A second page holds the target information and detail pictures. The pages go to the Kneeboard as cards (Add card) or onto the datacard in place of the map screenshot, through a crop frame in the shape of the datacard or of the MDC. A target removed from the list is deleted from the DTC; the plan shows the relief of the BMS terrain; the impacts of the stick and the names of the sub-objectives can be shown. Two more filters imitate the video of a large drone (UAV FLIR, with the data of the mission) and of a small one.
- Fixed: after a visit to the Squadron Briefing, the Map and the other wide pages could become narrow (centred, with empty sides).

## 1.2.0

### Highlights

- **Squadron Briefing**: a live briefing room on the map. The briefer draws (pen, marker, arrows, shapes, text, NATO symbols, CAP orbits, holdings, threat rings, ruler and compass), gives the pen to the pilots he wants, and shows the weather; everybody sees the cursors and follows his view. "Save a kneeboard card" keeps the result.
- **ROE / SOP**: rules of engagement and SOP by phase of flight (mission, ground, take-off and departure, en route, tanker, FENCE / comms / fuel, recovery, weather, night, training, emergencies), with options from the RoKAF Basic Employment Manual, the 8th and 51st FW in-flight guides by mirv and AFMAN 11-2F-16V3. Short form on the datacard and in the MDC (5 lines a box), the full text on one or two kneeboard cards.
- **Presets**: a page Squadron > ROE / SOP with two lists, Flight (yours) and Squadron (the commander's), each with a Standard; a click puts a preset on the datacard, a double-click changes it; a preset can be the default of kinds of mission, and a mission received from another pilot gets the squadron's.
- **WEZ exposure time**: when the flight is inside the enemy SAM rings (first entry, last exit), the minutes inside and the largest SAM, on the datacard, the MDC and the map.
- **MDC format** filled automatically, with wider cells and TANK J/B (Joker / Bingo to the tanker).
- **AWACS and JSTARS**: when the package has none, the nearest allied one on station (marked `*`).
- **User Guide**: Settings > Help > User Guide, also as a PDF.
- **Ready to fly**: the tab bar lists what is not saved yet (DTC, kneeboard, mission), with "Write all".
- **A faster map** with all the objects and the political layer on.

### Datacard and MDC format

- Added: TOT / VUL with the WEZ exposure; the elevation of the target steerpoints; ROE and SOP in two boxes.
- Added: the Bingo carries a holding and an alternate fuel when the landing field is IMC (GRN or worse); minutes and pounds on the Performance page.
- Added: the BVR box fills itself with the BVR timeline when it is empty.
- Changed: the notes are laid out in sections (TWR, UHF2, TGT, JTAC, IFF) with the frequencies in columns, 16 to 12 px; big packages use short callsigns (Devil 3 = DL3).
- Changed: the ephemerides on two lines; METAR and TAF show the day of the month of the mission.
- Changed: MDC format: the pilots table without FCR, ID and OWN; wider Tanker, TOT / VUL, flight plan, roll call and Known EOB; Airspace / TGT is the primary target; the escorted flights in short form (ESC DL3 PR4); a shorter, bigger loadout.
- Changed: the Automatic rules open as a panel with sections; the tooltips are up to date and shorter.
- Fixed: the MDC callsign and the red Bingo; a field elevation typed by hand updates the take-off data, the landing and the TAF; the roster lists names, not callsigns; the Joker uses your margin also with the Bingo of the DTC.

### Map

- Added: the filter "WEZ exposure time" (minutes on each ring, the total in the flight label).
- Changed: the filters are easier to read; Pop-up / HADB / TOSS / HARM is a Display filter; the map is smoother with every object on; the first click on an objective zooms to its buildings.
- Fixed: placing a point near a city or an objective no longer opens its window; the labels no longer pop in again when a filter changes.

### Squadron

- Added: the Briefing room (see above), with the weather filters at the hour and altitude of the briefer.
- Added: ROE / SOP page and presets (see above); custom SOP sections, yours or the squadron's.
- Added: a connection troubleshooting in the User Guide (network test, STUN, TURN, direct connection).

### Kneeboard and DTC

- Added: Settings > General > One map screenshot (a new map screenshot replaces the last one).
- Fixed: a card inserted between two now slides from its own place; a kneeboard with only the datacard of no flight no longer shows "Not saved".
- Fixed: the Data Cartridge page refuses radio and ILS frequencies out of band and IFF codes that are not octal; names written into the DTC use plain letters.

### Other

- Added: a notice when a newer version exists (once a day, nothing is downloaded; Settings > General).
- Fixed: aircraft with a probe get the KC-130 first; the weather colour code counts the SCT layers; the ATO is in time order across midnight; a damaged config.json is no longer replaced without asking.

## 1.1.0

### Highlights

- **Pilot seat**: a round button beside each pilot chooses who the Datacard, the MDC format and the DTC are made for. Laser code, IFF (Mode 2 and 3), Link 16 and the loadout of that aircraft follow it.
- **Link 16 in the DTC**: the plan of BMS (callsign letters, number, flight lead, the STNs of your flight and of the package), the Mission, Fighter and Special channels of the campaign, file B, and a window on the map to put a flight in a slot ("Add Link 16").
- **Radio presets in the DTC**: UHF and VHF 5, 6, 13, 15 and the package flights follow the flight on the Datacard.
- **Map**: objectives of the campaign (airbases, factories, SAM sites, ... and the political layer: cities, towns, villages) with the owner ring, MSA and ERAA, TELAR count of the SAM units.
- **Performance**: Overhead or Direct landing, touchdown speed, runway length in the loadout row, ships handled.
- **Settings and data**: a redone Settings window, import from an older version, export of your data.
- **Animations** everywhere (Settings > Animations, and the system "reduce motion").

### Datacard and MDC format

- Added: MSA column in the flight plan and ERAA of the route (information only, from the terrain of the BMS folder).
- Added: the MDC format target table has three rows (primary 99, secondary 98, one free); the menu of points opens on all three.
- Added: the loadout follows the seat when the aircraft of a flight carry different loadouts (A/C 1-2, A/C 3-4); the list in the Config cell still changes it by hand.
- Added: DIST of the loadout row is the runway length of the departure base.
- Added: the METAR of the MDC is written as it is; when it would be smaller than 9 points the cell shows the colour code alone.
- Changed: MDC audio presets 5 (AWACS) and 6 (own flight UHF) were the other way round.
- Changed: the MDC layout is tighter (roll call, Known EOB, loadout row).
- Fixed: a point chosen by hand for the Secondary now goes to row 2 of the MDC table.

### DTC

- Added: Link 16 file A is the plan of BMS (callsign letters and number, flight lead, STNs); file B is writable and empty by default; Mission, Fighter and Special channels written from the campaign.
- Added: IFF codes (Mode 2, Mode 3, time events) and the laser code follow the chosen seat; a note on the IFF page says the codes are the ones BMS saved in the file.
- Added: radio presets (a "from Datacard" switch on the Comms & Nav page, on by default).
- Added: Link 16 page: who is in each slot, a cross to take a flight out, "Back to auto" and "Clear"; donors in two columns.

### Map

- Added: objects of the campaign by type, with a switch for each, "Colour by owner", and the political layer (Cities, Towns, Villages) in its own block of the Objects panel.
- Added: a click on a flight of the package opens "Select flight" and "Add Link 16".
- Added: MSA and ERAA layer; the popup of a steerpoint shows speed, MSA and minimum fuel.
- Added: SAM units show the TELARs that are left ("TELARs n") when the radar is in every launcher vehicle (SA-8, 11, 15, 17, 19); "No FCR" for the others.

### Performance

- Added: Landing choice: Overhead (as before) or Direct (airfield elevation and touchdown speed of the aircraft); the stores on board or dropped. The touchdown speed is an estimate, better for the F-16 and the F-15.
- Added: ships: three schematic drawings (catapults and wires, ski-jump and wires, flat deck), no red cross against a runway, the deck assumed 60 ft above the sea (Performance, Direct landing and Datacard).
- Added: STOVL aircraft (AV-8B, Harrier, F-35B): the take-off roll is compared with the length of the deck, written in DIST; the landing is a rolling estimate only (vertical landing is not modelled).
- Changed: the thrust and the fuel flow of twin-engine aircraft count both engines (before, the F-15, F-18 and A-10 had half the thrust and the AV-8B could not take off). The fuel plan of these aircraft changes too (Min.Fuel, Bingo, Joker).
- Changed: approach alpha of the landing estimate: 13° for the F-16, for the others 90% of the gear-down alpha limit of the flight model file.
- Changed: no afterburner choices (MIL/AB) for the aircraft that have none.
- Changed: the speed axis of the Turn chart stops after the last sustained turn; shorter texts in the Fuel plan.

### Weather and missiles

- Fixed: the weather of the fmap was read one step too high (sunny shown as fair, fair as poor).
- Added: TGT / LDG switch on the Weather page (forecast of the target or of the landing airbase).
- Changed: BVR timeline: a missile menu for each enemy class, its own altitude and speed, kt or Mach, classes corrected with the Threat Guide; surface-to-air missiles and training rounds are no longer in the BVR shot list.

### Optimizations

- Changed: MSA and the heights of the terrain are read in far fewer exchanges; the BMS folder map picture (16K) is cut into blocks and saved in the program's database, so the next starts do not read the whole file and the window does not freeze.

### Settings, data and other

- Added: Settings in sections (Folders with a status, Diagnostics, Preferences, Import & backup).
- Added: import from an older version (a folder or a `.zip` backup, the older folder is never written) and "Export my data".
- Import: when the missions of the older copy are in its own folder, they are copied into this copy (before, the settings tied this copy to the old folder and nothing was copied). A copy already tied that way is put right by importing the missions again.
- Added: Docs page: a Scroll switch, a question before turning more than 20 pages into cards.
- Added: startup logo.
- Changed: `config.json` is no longer in the portable folder (the program makes it at the first start).
- Fixed: the invitation codes of the Squadron page, the Kneeboard page at the minimum width, the Weapons and HARM state of an older mission.
