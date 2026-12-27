# Pokémon League project handoff

**Current milestone — 2026-12-27** · [Play the standalone game](index.html) · [Korean instructions](README.md) · [Custom content guide](CUSTOM_CONTENT_GUIDE.md)

The Korean League is the sole playable release. Open **index.html** in Chrome or Edge. It contains the game, images, fonts and audio and runs offline. To change the game, edit the source and rebuild. Reloading starts a new run.

The goal is an editable, Korean-language League challenge with the presentation of the supplied Korean Platinum cartridge. The player prepares in the lobby, then faces four custom Elite Four members and a Champion. The end goal includes user-designed trainers, Korean dialogue, creatures and moves. The current five encounters are playable examples.

## What changed over the project

1. **Route 201 prototype.** Built four-direction movement, collision, facing-based interaction, dialogue and a two-on-two singles battle against 용태. Added an offline build and a party editor with custom stats, moves and PNG uploads. This was the starting point for the shared engine.
2. **Korean presentation.** The US Rev 1 cartridge supplied early assets. The Korean cartridge (CPUK) became the reference for message banks, bitmap fonts, battle graphics, timing, audio and League maps. Existing Korean game lines come from the Korean message data. New trainers and shop interactions use authored Korean text.
3. **Battle revisions.** Added timed message reveals, send-outs, hit and faint effects, HP animation, sound cues, up to four move slots, PP display and the trainer-battle escape restriction. Korean type badges cover all 17 types, including 땅 and 바위. A second battle screen is optional.
4. **League conversion.** Added a preparation lobby, coins, consumables, five trainer encounters, one-way progression, moving platforms, VS sequences, room-specific battle scenery and a Hall of Fame restart. HP, PP, inventory and surviving party members carry forward.
5. **Movement and depth.** Recovered distinct standing and alternating walk poses from the emulator. Corrected the overlap behind lobby statues, both NPCs, the counter and the stair rail. Removed stray shadow pixels around the hat and arms. The lobby uses silhouette masks so the player can still stand on the correct neighboring tiles.
6. **Single entry point.** Promoted the last `platinum-league.html` build to `index.html`. Removed the old Route and alternate League game pages. The new build matched the previous League file byte for byte. Vite serves the editable template at `/` and `/index.html`. The build also writes an identical `dist/index.html` for preview. HTML comparison reports under `local/` are diagnostic material.

## Playing a run

| Input | Action |
| --- | --- |
| WASD or arrows | Move, face a character, or navigate menus |
| E | Interact from an adjacent tile, confirm, reveal or advance text, or skip a lift ride |
| Esc | Back out of a menu or cancel the gate prompt |
| Q | Shop in the lobby. Facing the right counter and pressing E also works |
| B | Use the bag in the field or at the battle command menu |
| Header buttons | Toggle sound or one/two battle screens. The first input unlocks audio |

Start at lobby tile (11, 5) with **2,000 coins** and an empty bag. The north gate asks for confirmation. Buy supplies before accepting. The shop is inaccessible for the remainder of that run.

| Item | Coins | Effect |
| --- | ---: | --- |
| 상처약 | 200 | Restores up to 20 HP to a conscious member |
| 기력의조각 | 500 | Revives a fainted member at half HP |
| PP에이더 | 300 | Restores up to 10 PP to each move of one conscious member |

The player leads with **불꽃숭이** (Lv. 18, 54 HP, 불꽃세례 / 할퀴기 / 진흙폭탄 / 돌떨구기). **모부기** is the reserve (Lv. 18, 60 HP, 잎날가르기 / 몸통박치기 / 진흙폭탄 / 돌떨구기).

| Encounter | Land ID | Trainer | Lead | Reserve |
| --- | ---: | --- | --- | --- |
| Elite Four 1 | 260 | 여울 | 꼬몽울 Lv. 12 | 로젤리아 Lv. 13 |
| Elite Four 2 | 261 | 태산 | 꼬마돌 Lv. 13 | 롱스톤 Lv. 14 |
| Elite Four 3 | 262 | 건우 | 포니타 Lv. 14 | 부스터 Lv. 15 |
| Elite Four 4 | 263 | 소월 | 캐이시 Lv. 15 | 에브이 Lv. 16 |
| Champion | 264 | 하린 | 루카리오 Lv. 16 | 한카리아스 Lv. 17 |

Speak to each trainer to battle. The north exit stays locked until victory. A defeated Elite Four trainer steps aside. Defeat returns the player to the lobby with a fresh party, budget and bag. Beating 하린 opens 전당등록 with a restart option.

### Battle rules and limits

- Each side fields one active member and one reserve. Voluntary switching and successful item use cost a turn. A forced replacement is free. Invalid item use preserves the item. Escape is blocked.
- Speed determines order, with random ties. Attacks use accuracy, PP, same-type bonuses, both defending types, immunities and damage variance. Exhausting PP enables Struggle and recoil. Opponents choose randomly from usable moves.
- This prototype uses a single Attack and Defense pair and damaging moves. Several League moves reuse an existing animation. The internal move ID `dig` currently displays 진흙폭탄. Check the record before reusing an ID.
- The custom opponents currently use adapted trainer art and existing species. The older Route party editor is inactive. League changes belong in source. There is no saved run, cartridge save import, wider story or wild encounter system.

## Working on the game

Run these from the project root with the local asset packs present. Use `npm` in place of `npm.cmd` outside Windows.

```powershell
npm.cmd install
npm.cmd run dev
# In another terminal, or after stopping the dev server
npm.cmd test
npm.cmd run build
npm.cmd run test:browser
npm.cmd run preview
```

`npm run build:league` remains an alias. Both build commands overwrite the two generated copies of `index.html`. The npm package still carries its historical name `route-201`. The active browser check is `scripts/capture-league-browser.mjs`. The older `verify-browser.mjs` and `capture-browser.mjs` expect the retired Route UI.

| Change | Edit here |
| --- | --- |
| Page markup, scaling, controls and input | `src/league.html.template`, `src/style.css`, `src/main.js` |
| Starting budget, teams, stats, moves, trainer dialogue and placement | `src/leagueData.js` in `leaders`, `installRoster()` and `roomFor()`. League records can override `src/data.js` |
| Lobby, shop, gates, bag, results and restart | `src/league.js`, `src/medicine.js` |
| Movement, perspective, depth, lifts and VS | `src/leaguePresentation.js`. Update foreground profiles when changing a captured prop or NPC |
| Turns, moves, menus, effects and battle animation | `src/battle.js`, `src/data.js`, `src/menu.js`, `src/render.js`, `src/effects.js`, `src/battleTiming.js` |
| Korean grammar, glyphs and text pacing | `src/korean.js`, `src/font.js`, `src/dialogue.js`. Look up bank entries in `local/ko/messages.json` |
| Asset lookup, sound and packaging | `src/assets.js`, `src/audio.js`, `scripts/build.mjs`, `vite.config.js` |

The base manifest is `public/assets/manifest.json`. The League pack at `public/assets/league/manifest.json` adds or overrides graphics, audio, maps, loop points and species entry data. Both use paths relative to `public/assets/`. Keep cartridge files, extracted material, emulator states, local reports and builds private to the workspace. A fresh source checkout needs the local generated files before it can build.

Ordinary edits need no extraction. For regeneration, see [the asset workflow](CUSTOM_CONTENT_GUIDE.md#build-and-check-the-league). The local Python tools use `PLATINUM_ROM`, `.tools/play.py`, the DeSmuME cache and the local OptimePlayer setup. The League importer can overwrite generated artwork and audio. Keep custom inputs separately and make the importer reproduce any permanent changes.

## Verification at the entry-point change

- All **34 Node tests** passed. The offline Chrome check passed for all four walk cycles, stopping, lobby depth and collisions, the first lift and battle, move selection and the alternate layout. Vite's live routes and the preview output were checked separately.
- The display uses a 256 × 192 canvas per screen and a 59.826 Hz timing reference. Walking takes 16 refreshes per tile with eight camera increments. Normal dialogue uses a four-frame character delay.
- The field uses sampled camera images and intermediate frames. Off-center walking interpolates between captures. The Korean emulator is the visual reference. Browser effects, model edges, audio rendering and transitions can still differ.

After the browser check, run `python scripts/compare-league.py` with the local Python dependencies and emulator frames available. Open [the local comparison viewer](local/league-comparison.html). These are the latest mean counts of differing RGB pixels per 49,152-pixel top screen, sampled every two refreshes.

| Sequence | Samples | Mean differing pixels |
| --- | ---: | ---: |
| First room approach | 35 | 603 |
| First elevator | 207 | 363 |
| Elite Four VS | 174 | 8,071 |

These counts include deliberate changes such as custom trainer artwork and names. They do not measure sound or prove frame parity. The automated browser check reaches the first battle. A full five-win playthrough, loss and restart still need separate verification after substantial changes.

## Future work

**Planned creative direction**

1. Replace each sample opponent with the user's final trainer concept, Korean introduction and defeat lines, field sprite, portrait, VS artwork and team. Keep the preparation shop and one-way challenge.
2. Introduce custom creatures and signature moves as designs arrive. Use [the content guide](CUSTOM_CONTENT_GUIDE.md) for front and back sprites, icon frames, cries, stats, animation timing, move effects and Korean text. Complete one encounter end to end before scaling up.
3. Continue comparing the League with Korean Platinum. Preserve custom content when correcting movement, dialogue, UI, camera, transitions and audio.

**Suggested engineering priorities**

1. Inspect the VS sequence first. Separate intended portrait and name changes from timing, flash, background and alignment errors. Check cue starts and loop points against the local recording.
2. Extend browser coverage to purchases, invalid item targets, a voluntary switch, forced replacement, locked exits, all five victories, defeat and restart. Exercise both screen layouts and held E.
3. Playtest the initial 2,000-coin budget, item prices, PP consumption and team levels after each roster change. Record balance changes here.

**Decisions still open** include the final trainer and creature designs, unique move mechanics, final difficulty and whether a League-specific editor or save feature is wanted. Update this handoff when any of those decisions becomes part of the game.
