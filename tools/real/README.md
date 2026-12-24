# Checks on the real flights

The tests of the repository use made-up data or a few files. These scripts run the program on a whole Falcon BMS install made of the files of the developer, to look at the cards of real flights, to compare two versions and to measure the speed. No file of BMS is here: the scripts read them from a folder outside the repository.

## Setup (a new computer or a new session)

1. Put the files of the project in a folder (with the Projects tool: one `project_read` for each zip, all go to the same folder): `campaigns and files.zip`, `objects.zip`, `Sim.zip`, `User.zip`, `TheaterDefinition.zip`, `ObjectiveRelatedData.zip`, `ATC.zip`, `MagVarMap_korea.CSV`, `terrmax_Korea_KTO.bin`, `EvilIron.zip`, `Giorno 1 ore 1-3.zip`, `EvilKorea.zip`, `TE_BMS.zip`, `TR_BMS.zip`, `te e tr.zip`. Only for the tests of Docs > TacRef: `art.zip`, `Twi.zip`, `TacRefDB.xml`, `F4SndTbl.textproto`.
2. `npm ci`, then `python3 tools/real/setup.py THAT_FOLDER`. It unpacks the files beside the repository (`bmsreal`, or `BMS_REAL`), and makes `tests/fixtures`, `app/js/data/local` and the DTC of the browser tests. The last line says READY.
3. The browser is Chromium of Playwright for Python (`pip install playwright`, `playwright install chromium`), with `numpy` and `pillow`.

## The scripts

| Script                             | What it does                                                                                                                                  |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `cards.py OUT attack`              | the cards of 21 attack flights, light and dark, with a record of every text (6 minutes); or flights by name, any page, the three attack modes |
| `compare.py BEFORE AFTER`          | two of those folders: the kinds of card that changed, the texts, the pixels, the faults of the texts                                          |
| `sheet.py OUT.jpg 700 a.jpg b.jpg` | pictures side by side, to look at them                                                                                                        |
| `ground.py attack`                 | the warning of the ground of Pop-up, HADB and TOSS against a second count from the height map                                                 |
| `taf.py EvilIron`                  | the TAF of the target of every flight against a second count from the weather maps                                                            |
| `speed.py KoreaU2 "Cowboy 6"`      | the exchanges with the desktop and the times on the attack pages                                                                              |
| `program/run.sh NAME`              | the same on the real program, built for Linux                                                                                                 |
| `realdesk.py`                      | the install and `Session`, for a new check in a few lines                                                                                     |

To compare with an older version: `python3 tools/real/setup.py --copy dev /tmp/before`, then `--root /tmp/before`.

Run one long script at a time (each has a browser), and look at the pictures: the numbers do not say that a card is ugly.
