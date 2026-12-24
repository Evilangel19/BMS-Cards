# Optional test files (BMS files)

Some tests compare the program with files that Falcon BMS itself wrote. These files are **not** in the repository (BMS data is not ours to redistribute): `tests/fixtures/`, `tests/golden/` and `app/js/data/local/` are gitignored. When a file is missing the test prints a "skip" line and goes on (`tests/fixture.mjs`, `tools/fixtures.py`), so `npm test` works on a fresh clone.

## From the files of the project (a new session)

`python3 tools/real/setup.py <folder with the zip files of the project>` makes these folders, the DTC of the browser tests and the golden results (list of the files in `tools/real/README.md`).

## Setting them up from a BMS installation (BMS 4.38.2)

1. The tables of the game and the built-in data of the tests (missiles, bombs, aircraft):
   `node tools/make-local.mjs --objects <Data\TerrData\Objects> --campaign <Data\Campaign> --sim <Data\Sim>`
   (writes `app/js/data/local/index.js`, `missilefallback.js`, `bombfallback.js`, `acfallback.js` with the readers of the program).
2. Copy the files below into `tests/fixtures/` (spaces of a file name become `_`).
3. The DTC of the browser tests: `node tools/make-testdtc.mjs <User\Config\<callsign>.ini saved with Bear Trap> tests/fixtures/beartrap/PSI_BEAR_TRAP_26.cam` (the route of the flight of the player, three targets, four lines; the rest as BMS wrote it).
4. `npm run test:update` writes `tests/golden/golden.json` (the datacards of the campaigns below): run it again after a change of the cards that is wanted.

| File (in `tests/fixtures/`)                                                           | Used by                                                                  | Where it comes from                                |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------- |
| `beartrap/PSI_BEAR_TRAP_26.*` (`.cam`, `.fmap`, `.iff`, `.l16.txtpb`, `.twx`, `.ini`) | most campaign tests (ATO, map, mission, seat, weapons, objects, loadout) | `Data\Campaign` (a campaign started from Save3)    |
| `beartrap/Evil19_2_.ini`                                                              | the DTC of the browser tests (map, seat, card, weapons, dtcpage, l16 …)  | `User\Config\<callsign>.ini`, saved with Bear Trap |
| `psikorea/PSIKorea.*`, `koreau2/KoreaU2.*`                                            | carriers (the Vinson, the two Wasps), golden, mission, te, campaign ini  | `Data\Campaign`                                    |
| `saves/Save0-5.cam`                                                                   | objinit, objects (the owners of the scenario)                            | `Data\Campaign`                                    |
| `te/TE_BMS_06_F-18C_QRA.*`, `te/TE_BMS_04_F-16_DCA.*`, `TE_BMS_06_F-18C_QRA.ini`      | run-te, te-test, campaign ini (byte for byte)                            | `Data\Campaign`                                    |
| `misdata/` (`*.dat`, `MisTypes.lst`, `Lofttables/`)                                   | run-missiledata                                                          | `Data\Sim\Misdata`                                 |
| `squadron/Evil19.lbk`, `squadron/PhoneBkn.ini`                                        | run-squadron                                                             | `User\Config`                                      |
| `terrain/terrmax_Korea_KTO.bin`                                                       | terrclear-test (the flights of the user, the terrain of the A-G check)   | `cache\terrmax_Korea_KTO.bin` of the program (MSA) |
| `expect.json` (`lbk`, `beartrapSqd`: the values of that logbook and squadron)         | run-squadron (the numbers; without it only their shape)                  | written by hand, checked in the logbook editor     |

Still without a file: `evilkorea/EvilKorea.cam` (the checks of a campaign that is not in the fixtures any more) and `tests/golden/parsers.json` (the results of the first prototype); `fixtures/balkans` (another theater).

`BMS_DATA=<path of the Falcon BMS folder>` makes the game-data tests (`npm run test:bmsdata`) read the install directly; without it they are skipped.

Rules: never `git add -f` a file of these folders; a new real-file check must skip when its file is absent and must not copy any part of the file into the code or the repository.

## wx/ (weather maps, 1.4.0-beta.48)

- `wx/TR_BMS_21_Osan_Daegu.fmap` and `.twx`: the training of BMS 4.38.2 (Data/Campaign); its ATIS (Osan, Daegu) is the reference of `tests/run-wxmaps.mjs`.
- `wx/TR_BMS_06_ILS_Weather.twx`: a training with other gusts (2 / 9 / 11 / 13).
- `wx/10000.fmap`, `wx/161500.fmap`, `wx/90500.fmap`, `wx/42300.fmap`: maps of the user (F4Wx); rain only in Inclement cells.
- `wx/10100.fmap` … `wx/10400.fmap`, `wx/EvilIron.twx`: the campaign EvilIron of the user with its hourly maps (day 1, 01:00-04:00); the ATIS of Gunsan heard at 01:15-03:00 is checked in `run-wxmaps.mjs`.
- `wx/MagVarMap_korea.CSV`: the magnetic variation grid of BMS (project file): the ATIS wind is magnetic.

## eviliron/ (the campaign of the user, 1.4.0-beta.58)

- `eviliron/EvilIron.cam` with its `.ini`, `.fmap`, `.twx`, `.iff`, `.l16.txtpb`, `.frc`, `.his`: the campaign EvilIron of the user (BMS 4.38.2, day 1). SEAD flights with AGM-88 (Spade 3, Hammer 5) and strikes without: `tools/roeag-test.py`. Also the cases of the Bingo (Jaguar 2) and of the Smart SEAD card (Hammer 5).

## tacref/ (Docs > TacRef, 1.5.0-beta.1)

- `tacref/TacRefDB.xml`: `Data\TerrData\TacRefDB.xml` of BMS 4.38.2 (ISO-8859-1), 752 entries.
- `tacref/Falcon4_VCD.xml`, `Falcon4_RCD.xml`, `Falcon4_UCD.xml`, `Falcon4_WCD.xml`: the objects folder of BMS 4.38.2; `tacref/Radar/*.dat`: `Data\Sim\Radar` (106 files).
- `tacref/F4SndTbl.textproto`: only the RWR rows (index and file) of `Data\Sounds\F4SndTbl.textproto` of BMS 4.38.
- `tacref/TacRData/F4E.tga`, `SA6.tga`, `AIM120C.tga` (`Data\Art\TacRData`); `tacref/Twi/*.ogg` and `Twi/ALR56/*.ogg` (`Data\Sounds\Twi`): a few pictures and sounds.
- Tests: `tests/run-tacref.mjs`, `tools/tacref-test.py`.
