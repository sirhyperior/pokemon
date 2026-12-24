# Pokémon Platinum · Route 201 prototype

Double-click **index.html** in Chrome or Edge. It embeds the game and the selected assets and works offline. The original .nds file is only needed if you want to repeat the import.

## Play

Walk **four steps north** or hold **W** until the Youngster blocks you. Release the movement key and press **E**. Approach from any side if you explore first.

- WASD and arrow keys move or select. Move south over a short ledge to jump down.
- E interacts, reveals text, advances a page or confirms. Release the key before confirming again. Battle animations advance automatically.
- Esc dismisses the challenge or leaves an optional menu. A forced replacement must be completed.
- Sound starts after a keypress. Click the sound button to mute or unmute.
- Pick FIGHT, POKéMON, BAG or RUN with the keys or the mouse. A voluntary switch costs a turn. A replacement after a knockout is free.
- Finish either result and press E again on the route for a full-health rematch.

## Make a Pokémon or move

On the route, open **Edit teams** and select one of the four slots. Slot 1 leads. Set the name, one or two types, level, HP, Attack, Defense, Speed and two damaging moves. Each move has a name, type, power, accuracy percentage and PP. Choose **Save slot** before changing slots. **Restore slot** returns the selected Pokémon, moves and image to their defaults.

An optional PNG replaces the visible side of that Pokémon. Use a transparent 80 × 80 image or a 160 × 80 sheet with two 80 × 80 frames. Your team uses the back view. Tristan's uses the front. The original slot's cry is retained. Keep each image under 256 KB.

Edits use browser local storage. Moving the HTML file, switching browser profiles or changing from the file to Vite may give you a separate set of edits. If storage is unavailable the editor works for that session. For permanent changes to the defaults edit **src/data.js** and rebuild. The species, moves, team order, trainer, dialogue, type chart and walking speed are there. **src/battle.js** contains turn resolution. The local editor never modifies your cartridge image or the HTML file.

## What comes from the supplied file

This is a short browser encounter, with no ROM execution, save loading, wild encounters, shops, story or map transitions. The 256 × 192 Canvas uses a single screen. A new browser engine handles movement and turns. The two teams, levels, stats, trainer placement and moves were chosen for the sample. Damage uses one offensive and one defensive stat, speed, accuracy, same-type bonus, type matchups and a random factor. Status moves, abilities, priority and critical hits are outside this prototype.

| Material | Source in the supplied US Rev 1 file | Browser treatment |
| --- | --- | --- |
| Route 201 | land_data members 5 and 6, map_tex_set 6 | Terrain quads, UVs and texture palettes projected to a fixed 1024 × 448 map. A separate canopy layer covers actors. The original collision data becomes src/route.json. # blocks, L is a southward ledge, . and : are walkable. |
| Lucas and Youngster | mmodel 90 and 3, trbgra and trfgra | Idle and walking frames, back and front trainer portraits. |
| Pokémon | pl_pokegra 387, 390, 396 and 403 | Front and back frames decoded at native size. The browser handles movement and hit animations. |
| Text and dialogue | pl_font 0 and 2, pl_winframe 2 and palette 26, pl_msg 617 entries 12 and 13 | Bitmap glyphs and spacing, assembled frame, Tristan's opening and defeat lines. The other prompts and timing are adapted. |
| Battle | pl_batt_bg 3 and 172, pl_batt_obj 133, 134, 188 and 191 | Composited background and platforms, HP frames with runtime colors approximated. Commands and party selection are single-screen overlays. |
| Music | pl_sound_data.sdat sequences ROAD_A_D, BA_TRAIN and WINTRAIN | Local OptimePlayer playback renders, encoded as stereo Ogg with loop starts in src/loops.json. Sequence playback can differ from hardware. The converter skips the unsupported E3 parameter. |
| Effects | SE_DP_SELECT, DECIDE, KOUKA_L/M/H, POKE_DEAD3 | Converted to WAV. Selection and timing are handled by the browser. |
| Cries | Wave archives 387, 390, 396 and 403 | Original PCM samples converted to WAV at their stored sample rates. |

The active manifest is **public/assets/manifest.json**. The files it references are in **public/assets/platinum/**. No external game art or music is fetched. Legacy placeholder audio in public/assets/audio is unused. Missing art can fall back to basic graphics or text, and missing audio plays silently.

## Develop

Run these commands in the project directory with Node and npm installed.

```sh
npm install
npm run dev
npm test
npm run build
npm run preview
```

After building, run **npm run test:browser** for the full encounter and editor checks in a temporary Chrome profile. The default path is the Windows Chrome installation. Set CHROME_PATH for another location. The test starts a temporary Vite server on port 5187 and leaves screenshots in its temporary folder.

Vite serves **game.html** and **src/** for development. Building replaces **index.html** and **dist/index.html** with identical self-contained copies. Changes to the source or manifest require a rebuild for the standalone file.

To change individual assets, put replacements under public/assets and update the corresponding manifest paths. Keep the current image dimensions. Walker sheets are 128 × 96 with 32 × 32 cells, columns down/left/right/up, rows idle/step 1/step 2. The two font sheets use 16 × 16 cells and src/metrics.json. Set replacement music loop starts in seconds in src/loops.json.

## Optional local reimport

The project already has the converted assets. Rerunning import replaces the manifest, route grid, font metrics, loop markers and extracted files. Preserve any manual edits to those files first. The importer targets the supplied US Rev 1 layout.

PowerShell setup for a fresh tools directory uses Python with Pillow, NumPy, ndspy and SoundFile, plus the pinned JavaScript version of [OptimePlayer](https://github.com/Powerlated/OptimePlayer/tree/040549d7b0e8513c6157ce22d6aa3b09a7bc947c).

```powershell
python -m pip install --target .tools pillow numpy ndspy==4.2.0 soundfile typing_extensions
git clone https://github.com/Powerlated/OptimePlayer.git .tools/optime
git -C .tools/optime checkout 040549d7b0e8513c6157ce22d6aa3b09a7bc947c
```

With tools installed, run the following from the project root using your local path.

```powershell
$env:PYTHONPATH = '.tools'
python scripts/import-platinum.py 'C:\path\to\your-cartridge.nds'
npm run build
```

The scripts read the supplied file locally. The imported files, working SDAT, standalone HTML and distribution directory contain material from your game. Keep them local.

