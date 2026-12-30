# 전교 1등 · First-room demo

Open [top-student.html](top-student.html) locally or run `npm.cmd run dev` and visit `/top-student.html`. Press E to challenge, advance field conversations and confirm a command. Use WASD or arrows to select and Esc to go back. B opens the bag. Win or lose, speak to the trainer again for a fresh battle.

The field conversation waits at each arrow. In battle the introduction, send-outs, moves, damage messages, victory lines and blackout run automatically. E can reveal text early and shorten the final wait. Commands and replacement choices always wait for input. The demo has no prize-money page, so the final trainer line receives the longer end-of-battle pause.

Open **상대 팀** in the field or at a battle menu. Select a member to inspect its stats, switch sprite views or play its cry. Click ▶ beside a move to preview its animation and cues. Previews leave HP, PP and turn order alone.

## Enable the trainer in the full League

In [src/league.html.template](src/league.html.template), change `<body data-league>` to `<body data-league data-top-student>` and run `npm.cmd run build`. Remove the extra attribute and rebuild to undo. The flag loads the extra manifest and calls `installTopStudent()` after the original roster is installed. Only the first leader changes. The lobby, room progression and Hall of Fame remain intact. Keep `data-demo` exclusive to the separate build.

**Balance before using in a full run.** The existing Lv. 18 starters are much weaker than this team. The demo uses a separate Lv. 42 party and supplies three potions, one revive and one elixir. See [prepareDemo](src/studentDemo.js). To carry the demo stats into the League, copy the two player stat sets to the corresponding entries in [installRoster](src/leagueData.js) and rebalance later encounters as needed.

## Content

[The roster module](src/topStudent.js) preserves the spelling and page breaks from [plan.md](plan.md). All four opponents use Lv. 32 because the plan supplies final stats without levels.

| ID | Name | Type | HP / Attack / Defense / Speed | Moves in slot order |
| --- | --- | --- | --- | --- |
| buksuri | 북수리 | 비행 | 84 / 98 / 70 / 80 | allNighter, nap, typhoon, airRaid |
| runnerUp | 전교 2등 | 악 | 73 / 86 / 88 / 60 | allNighter, superiority, brawl, quiz |
| scienceMonster | 과학괴물 | 독 / 에스퍼 | 103 / 93 / 67 / 74 | standingWave, diluteAcid, earthquake, distilledWater |
| examDemon | 입시의 악마 | 노말 | 71 / 82 / 64 / 112 | hyperBeam, rejection, stress, tears |

북수리 always opens. [Replacement selection](src/battleRules.js) follows Platinum's two-pass singles logic for the League's simplified stats. Rank reserves with super-effective coverage by offensive type matchup, breaking ties by party order. Otherwise compare maximum damage using the outgoing battler's stats. As in the local reference, scoring uses eight-bit values. The League has no abilities, held items or separate special stats. The trainer randomly selects usable moves, avoiding full-HP naps and capped attack boosts when alternatives exist.

### Rule choices

- 밤새기 raises Attack two stages and drops Defense one. Stages cap at ±6. Switching clears stages and confusion.
- 낮잠 replaces poison with sleep. Heal up to 20 HP immediately at turn end and again after each of two skipped turns. Sleep pauses on the bench.
- 문제 내기 deals damage before confusion. 스트레스 only confuses. Confusion lasts one to four attempted actions, each with a 50% chance to deal a typeless 40-power self-hit. Skipped attacks spend no PP.
- 정상파 rolls powers 10, 30, 50, 70, 90, 110 and 150 with probabilities 5%, 10%, 20%, 30%, 20%, 10% and 5%.
- 묽은염산 can poison on half of eligible hits. Poison removes one eighth of maximum HP at turn end. Poison and Steel types are immune to poisoning.
- 증류수 uses its listed 20 power, skips accuracy and clears poison, sleep and confusion from both active combatants. Stat stages and recharge remain.
- 파괴광선 forces one turn of recharge after a successful hit, including a knockout. A miss or immunity skips recharge.

### Artwork and sound

The Korean cartridge supplied field model 0, trainer class 60, the first arena, VS ribbons, fonts, standard messages and battle sounds. The four creatures use original pixel art and synthesized cries. 북수리 follows the supplied mascot photo with a white coat, striped tie and school badge. 전교 2등 is a human student with glasses and an exam folder. 입시의 악마 has a skull, horns, claws and a torn robe.

The optional [cartridge importer](scripts/import-student-moves.py) separates the original background, camera offsets and foreground effects from the battlers. The renderer draws the current team between these layers. The pack includes 지진 and 파괴광선 in both directions, plus all six starter attacks in the first arena. [Custom moves](src/studentEffects.js) still use the project's particles and cues. 맞짱 uses the existing contact effect.

### Frame comparison

Open [the local comparison](local/student-comparison.html) and use the arrows to step through 1,679 paired display refreshes. [The CSV](local/student-comparison.csv) includes the source frame, differing pixel count and brightness for each pair. Capture playback is silent. The measurement uses a controlled 59.826 Hz clock in Chrome and the local Korean ROM in DeSmuME 0.9.12.

| Sequence | Frames | Reference |
| --- | ---: | --- |
| VS and battle intro | 348 + 160 | First Elite Four room. The trainer, party sizes, dialogue and field camera differ. |
| 지진 and 파괴광선 | 375 + 252 | Rival attacks in the team preview |
| 돌떨구기 and 진흙폭탄 | 135 + 132 | Starter attacks in a live battle |
| Victory and exit | 154 + 123 | Route trainer win. Compare timing since the backdrop and cast differ. |

The four attack comparisons cover the 256 × 144 battle area outside two fixed battler regions. They verify playback of layers sourced from the same emulator runs. They do not test pixel identity inside the character regions or audio synchronization. The exit begins dimming six refreshes after the final confirmation, reveals the field at 112 and finishes at 122. With no confirmation, the cartridge also exits automatically after a longer pause.

### Rebuild and check

Run `npm.cmd run build:student` to refresh the standalone demo and `dist/top-student.html`. Run `npm.cmd test` and `npm.cmd run test:student` for unit and offline Chrome checks. The main game has separate `npm.cmd run build` and `npm.cmd run test:browser` commands.

To regenerate the original creature assets and [manifest](public/assets/custom/topStudent.json), run `node scripts/student-sprites.mjs`. This also writes a pose sheet to `local/student-sprites.png`. To restore only the three locally extracted trainer images, use the project's Python dependencies and run the following from the project root.

```powershell
$env:PYTHONPATH = ".tools;scripts"
$env:PLATINUM_ROM = (Get-ChildItem *.nds).FullName
python scripts/import-student.py
```

To regenerate the move layers and report, use the same environment and the existing local DeSmuME helper in `.tools/play.py`, its CPUK states `battlevs`, `in177` and `90`, and the existing OptimePlayer installation. The capture script uses offsets specific to those snapshots. The importer also requires the standard League and Platinum assets.

```powershell
python scripts/capture-student.py
python scripts/import-student-moves.py
npm.cmd run build:student
npm.cmd run test:student
python scripts/compare-student.py
```

Keep the cartridge, extracted images, browser captures and standalone builds local.
