# Creating custom Pokémon, moves, locations and trainers

Use this guide for the Pokémon League browser game. See [the project handoff](PROJECT_STATUS.md) for the current build and roadmap. Design at the game's native 256 × 192 resolution. Use the supplied assets or create original artwork, sounds and names for the project. Aim for crisp handheld pixel art with clear silhouettes, compact animation and short, readable audio cues.

## Start with the user's brief

| For a creature | For a move |
| --- | --- |
| Display name, Korean spelling or pronunciation, and any user-supplied artwork | Display name, Korean spelling, and the action in one sentence |
| Body shape, features to preserve, colors, temperament, and what should be visible from behind | Who uses it, its type and target, and whether it strikes on contact or travels across the field |
| Primary and optional secondary type, battle role, level, HP, attack, defense, and speed | Power, accuracy, PP, and the exact rules for any added effect |
| One to four moves in the intended menu order, plus which side and slot should use the creature | What the player should see and hear during the wind-up, travel, contact, and recovery |
| Signature motion and cry, plus any supplied audio | What should happen on a miss, immunity, knockout, or other special outcome |

Use a stable ASCII ID for each new creature and move. Use that ID in source and filenames, and keep the display name separate. Keep explicit user choices intact. If the brief leaves routine choices open, pick starting values, label them as assumptions, and tune them in a match. Clarify a choice when it would change the core design or rules.

## Choose the implementation path

| Goal | Use |
| --- | --- |
| Try a custom team member or move in the League | Update `installRoster()` and the player or leader team in `src/leagueData.js`. Check it under Vite. |
| Make a creature or move available to shared code | Add a record in `src/data.js`, supply the assets, and check whether the League overrides the same ID during startup. |
| Add a distinct cry, entry pose sequence, move effect, or new rule | Implement it in source and test it in a match. |

The retired Route 201 editor used `route201.teams.ko.v1`. The League ignores that browser storage. References to editor limits below describe the older tools and can guide sizing. The current League uses source records for both sprite views, stats, moves and audio.

## Creature design and files

### Draw the 2D sprites

| Asset | Format | What to draw |
| --- | --- | --- |
| Rival front view | Transparent PNG, 80 × 80 for one pose or 160 × 80 for two 80 × 80 frames side by side | A front three-quarter view oriented down and left toward the player. Show the face and the creature's main identifying feature. |
| Player back view | Same format in a separate PNG | A rear three-quarter view oriented up and right toward the rival. Redraw the anatomy from behind and preserve recognizable markings, proportions, and palette. |
| Party icon | Transparent PNG, 32 × 64 for two 32 × 32 frames stacked vertically | A simplified whole-body silhouette at 32 pixels. Use a small bob, ear flick, or tail movement in the second frame with a consistent anchor. |
| Editable source | Layered art or individual PNG frames, as appropriate | Keep a palette, neutral pose, and reference for both views so later edits stay consistent. Export game PNGs separately. |

1. **Block out the silhouette at 1×.** Use one dominant shape and one or two distinctive features. Keep wings, tails, ears, and accessories legible in both views. Use the transparent canvas margin for motion. Judge size beside the other combatant and the HUD.
2. **Choose a compact palette.** Start with roughly 8–16 visible colors for a typical creature. Give each major material a base, shadow, and highlight, and reuse shades across materials where possible. Use darker colored contours on the shadow side and lighter edges on lit surfaces. A consistent upper-left light is a useful starting point.
3. **Shade with pixel clusters.** Establish large light and dark shapes first. Use stepped contours and a few small highlights for eyes, metal, scales, or glossy surfaces. Use hard transparent edges with no matte fringe. Check the art on both battlefield palettes. If starting from an illustration, redraw the key contours and details on the native grid after reducing it.
4. **Anchor the feet or the lowest visible point.** Put the neutral pose first and a purposeful second pose beside it. Keep all unchanged pixels in place where possible. For a planted creature, keep the contact point steady while the head, body, or appendages move. For a floating creature, choose an intentional gap between feet and shadow.
5. **Preview actual placement.** The renderer centers the player near x=64 and the rival near x=192. It clips the player sprite below y=143 and the rival below y=89. Use the height offset or art padding to avoid cutting off feet or the tail. Inspect send-out, command bounce, hit, recall, and faint at native size and at the game's integer scale. Editor uploads have a 256 KB limit per PNG.

The second pose is used when the entry animation chooses tile 1. A two-frame battle PNG alone displays the neutral pose in ordinary idle. The lower screen and party UI use the stacked icon format independently. If the brief includes a visible route encounter or follower, budget a separate walking sprite sheet and route logic. The current walker reader in `src/sprites.js` uses 128 × 96 sheets with 32 × 32 cells, four directions across, and three frames down.

### Animate the creature and design its cry

- **Entry** should reveal one characteristic action. A heavy creature can settle downward before straightening. A light one can hop and flick its ears. Start and end in neutral. Use short holds, offsets of a few pixels, and a clear pose change. Preview both the opening send-out and a later switch.
- **Idle and reactions** can use the engine's small command bounce, hit blink, recall shrink, and faint sink. Add a new state or pose only if it serves the brief. Keep the HP drain and faint message tied to the battle event so they work with any opponent.
- **Cry** should identify the creature in one compact sound. Build it with a clear attack, a body or pitched contour, and a quick tail. Try about 0.25–0.9 seconds as a starting point. An airy creature might use a narrow chirp and a breathy tail. A heavy creature might use a low pulse and a dry rattle. Keep the sound intelligible over the battle music and check it through the slower faint playback.
- **Extra cues** such as a shell clack or wing flutter are optional for special poses. Give them a separate cue ID if the moment needs one. The current send-out plays shared throw and release cues. The current faint sequence plays the creature cry at 0.8× and a shared faint cue.

### Set the stats and register the creature

| Field | Editor range or form | How to choose it |
| --- | --- | --- |
| `name` | Up to 10 characters in the editor | Use the requested spelling. Preview the name in the HP box and send-out text. |
| `type`, `secondary` | Keys from `typeMatchups` in `src/data.js` | Choose a primary type and optionally a different secondary type. Use the English key in data and the Korean label in the UI. |
| `level` | Integer 1–100 | Choose it for the intended encounter. Level contributes directly to damage. |
| `hp` | Integer 1–999 | The configured starting HP is also maximum HP. |
| `attack`, `defense`, `speed` | Integers 1–999 | These are final battle stats. Attack and defense affect every damaging move today. Speed decides turn order, with a random tie-break. |
| `sprite`, `cry` | String asset IDs in source | Use the creature ID for `sprite`. Omit `cry` if its audio uses that same ID, or specify the cue ID explicitly. |
| `moves` | Ordered list of 1–4 known move IDs | Check coverage, power, and PP together. Assign the species ID to the requested index in `teams.player` or `teams.rival` when the brief asks for a default team member. |

For a creature around level 10–12, the current teams give a practical baseline of 29–37 HP, 17–23 attack, 12–22 defense, and 14–22 speed. Compare the new creature's damage taken and dealt against both teams. Adjust toward its intended role, such as faster and more fragile or slower with higher defense.

For original entry metadata, check `entryPose()` and `timeline()` in `src/battleTiming.js` and the creature positioning in `src/render.js`. Both look up species metadata by `member.cry ?? member.sprite`. Using one ID for the species art, cry, and metadata keeps the wiring straightforward. If those IDs differ, make the metadata lookup explicit and verify that saving an edited slot still keeps the intended cry.

- A metadata entry has `player` and `rival` faces. Each face reads `height`, `poses`, `cry`, `delay`, and `curves`. Basic custom faces can use `delay: 0` and `curves: []`. Use a separate `height` per face if needed. Positive values move the sprite down.
- Each pose is `[tile, duration, x, y]`. Tile 0 is neutral and tile 1 is the second frame. Duration is in animation ticks of two display frames each. Offsets are in pixels. A sequence like `[[0, 3, 0, 0], [1, 4, 0, -3], [0, 4, 0, 0]]` makes a compact hop. The sequence falls back to neutral after the last hold.
- `cryLength` is the clip duration in display frames. Estimate it with `Math.round(seconds * 59.826)`. Each face's `cry` offset is in animation ticks. Preview the cue relative to the pose because the release and entry logic already add delays.

## Move design and implementation

### Define the rules before making the effect

| Field | Editor range or form | Design notes |
| --- | --- | --- |
| `name` | Up to 14 characters in the editor | Test both screen layouts. Long names may be shortened in compact cards. |
| `type` | A supported key in `typeMatchups` | Type drives same-type attack bonus and matchups, including a defender's second type. |
| `power` | Integer 1–250 | The default attacks are mostly 35–65 power. A strong move can trade accuracy or PP for power, or have a condition if that rule is implemented. |
| `accuracy` | Integer 1–100 percent | Accuracy is checked when the move acts. A miss still spends PP. |
| `pp` | Integer 1–99 | PP initializes at the start of a battle. The selected slot loses one use when it acts. When all slots run out, the game offers its fallback attack. |
| `animation` | Optional animation ID in source | Selects an existing sequence or an ID that has been registered for this new move. |

The current data path handles a single damaging hit against the active opposing creature. A new status move, heal, stat stage, priority move, multi-hit move, new target, separate physical or special stats, or custom secondary effect requires battle logic in `src/battle.js`. For those requests, write down target, trigger, chance, duration, ordering, stack rules, and interactions with misses, immunities, knockouts, and switches. Resolve the effect in the battle engine. Use emitted battle events for dialogue, visuals, and sound. A value like `power: 0` alone does not make a status move because the engine currently clamps successful damage to at least 1.

### Draw the move and time the cues

1. **Wind-up.** Show the attacker leaning, bracing, or gathering energy before the action. Keep movement suited to the move. A body strike can use a short lunge, while a projectile can start with a small muzzle flash or object appearing at the attacker.
2. **Travel or contact.** Use a clear path from the attacker toward the target, or a local strike shape for immediate contact. Draw a few original transparent particle PNGs such as a 16 × 16 trail tile and a 32 × 32 impact tile. These are useful starting sizes. Keep the direction obvious and vary frames by changing shape, spacing, and density.
3. **Impact and recovery.** Give contact a clear brightest frame or strongest silhouette. Let the defender recoil slightly and settle. Break the impact into a small number of fragments that fade or move away. Keep the intended focal point clear and check both directions of attack. The renderer uses y=108 near the player and y=64 near the rival as effect anchors. Preview against the actual sprites and keep labels and HP visible.
4. **Audio.** Use a short swell, scrape, or intake for a distinctive wind-up. For a ranged move, add a short pass or launch cue. Give contact a sharper transient and a short decay. Often one or two cues plus the shared hit sound are enough. Time a custom cue to a visible change. The battle engine already uses shared hit feedback for normal, weak, and strong hits, so check the combined mix to avoid a doubled impact.

Use integer pixel positions and hard-edged shapes for the main action. Animation can include discrete fades, quick palette changes, and a few small particles. Favor short holds and a distinct contact pose over a long, smooth blur. The engine uses about 59.826 display frames per second. `motion()` and `effects.move()` receive animation ticks at half that rate. One starting sequence might use ticks 0–6 for anticipation, 7–12 for travel, 13 for impact, and 14–23 for recovery. Total duration is 24 ticks, or 48 display frames. Aim for the effect to end before the event advances to HP feedback.

### Wire a new visual and audio sequence

- A data-only move can set `animation: "ember"` or another existing animation ID. With an unregistered ID, the timing code chooses a fallback by type for Grass, Fire, Flying, and Electric, then uses the basic contact effect for the other types. The party editor also picks existing animations from matching names or a compatible original slot.
- For a bespoke sequence, register the animation ID in `src/battleTiming.js` with `[durationTicks, cueStartTick, ...]`. Give the same ID a move metadata entry with a `sounds` array. Each sound record has `key`, `pan`, `interval`, and `count`. `key` matches a manifest audio key. Use `interval: 0` and `count: 1` for a one-shot. Cue starts and repeat spacing are animation ticks. The plan converts them to display frames. Keep starts in playback order, sort expanded cues by frame if repeats interleave, and keep every cue inside the sequence duration. Use an empty array for a silent effect.
- Draw the effect in `makeEffects().move()` in `src/effects.js` and add attacker or defender motion in `motion()` as needed. The particle helper takes the asset key without its `fx.` prefix. Use the current attacker's side to set the origin, target, direction, and stereo placement. Keep the sprite motion and audio on the same timeline. The captured release and contact layers have special cases for specific stock sprites. Custom creatures use the generic rendering path.
- `src/battle.js` supplies `event.moveId` on a successful hit after the accuracy and immunity checks. The current renderer therefore skips the attack effect and its sound on those outcomes. If the brief calls for visible wind-up or a projectile on a miss, add a separate start or miss event and keep contact, HP drain, and damage cues tied to the actual outcome.

### Produce and check the audio files

Keep original cries, wind-ups, launches, and impact cues as separate one-shots. Record or design from the user's brief and supplied assets. Give each cue a distinct envelope and a recognizable texture. A dry click suits a small hard impact. A layered low thud and short debris rattle suit a larger one. Keep pitches and timbres distinct enough to hear over the music. Audition a quick sequence of several attacks and a cry in context.

Use WAV for editable masters and short mono effects, with 44.1 kHz as a practical default. Ogg is also supported by the standalone packer. Trim long leading silence. Keep a short, clean tail and check for clicks or clipping. Start with peaks around −6 to −3 dBFS as a mixing target, then adjust by ear in the actual battle. The game applies cue gain, stereo panning, and a master soft ceiling in `src/audio.js`. Positional mono cues pan cleanly, and the timeline flips the pan for the opposing side. Verify that the game's mute control also covers the new cues.

## Register files and assemble the content

Put original runtime PNG and audio files under `public/assets/custom/`. Add their keys to the appropriate existing sections of `public/assets/manifest.json`. Each path is relative to `public/assets/`. Keep the IDs unique and preserve the other manifest entries.

Here are sample entries for an original stone moth and its pebble attack. The paths and IDs are illustrative.

```json
{
  "graphics": {
    "creature.stoneMoth.front": "custom/stone-moth/front.png",
    "creature.stoneMoth.back": "custom/stone-moth/back.png",
    "icon.stoneMoth": "custom/stone-moth/icon.png",
    "fx.pebbleArcTrail": "custom/pebble-arc/trail.png",
    "fx.pebbleArcBurst": "custom/pebble-arc/burst.png"
  },
  "audio": {
    "stoneMoth": "custom/stone-moth/cry.wav",
    "pebbleArcLaunch": "custom/pebble-arc/launch.wav",
    "pebbleArcImpact": "custom/pebble-arc/impact.wav"
  }
}
```

A playable first pass can use an existing animation while its custom cues and effects are developed.

```js
// Add pebbleArc to moves in src/data.js.
pebbleArc: { name: "조약돌 던지기", type: "Rock", power: 45, accuracy: 95, pp: 20, animation: "tackle" },

// Add stoneMoth to species in src/data.js.
stoneMoth: {
  name: "돌나방",
  type: "Rock",
  secondary: "Flying",
  level: 11,
  hp: 32,
  attack: 19,
  defense: 20,
  speed: 17,
  sprite: "stoneMoth",
  moves: ["pebbleArc"],
},
```

This first pass uses the stone moth's sprite, icon, and cry if those files are registered. The pebble trail, burst, and custom sounds play once the custom animation sequence is wired. Use `src/korean.js` and its existing custom attack templates for Korean dialogue. For a bespoke line, reuse the placeholder and particle handling, then verify how it reads with player and rival names that end in a vowel or consonant.

`src/battle-assets.json` and `src/ko.json` are generated by the import scripts. For additions that need custom timing, localization, or pose tables, keep custom source in an editable module and wire it into the corresponding lookup. Alternatively, extend the relevant generation step to merge your original definitions. Make sure reimporting existing project resources preserves the custom entries. A wholly new type also needs a Korean label and matchup rules. The UI can use a text label when that type has no badge asset.

## Create a custom location

Record the playable area, spawn and facing, trainer positions, interaction tiles, destinations, return rules, music and what survives a transition or loss. Sketch a numbered grid. Mark where the player first sees the objective, where they can get supplies and their last chance to turn back.

### Choose the closest source assets

Use the user's local Korean Platinum cartridge (CPUK) and the project assets already extracted from it. Keep cartridge images, generated packs and bundled games local. Preserve editable artwork outside the importer output.

| Need | Source and use |
| --- | --- |
| Outdoor paths, trees and ledges | See `scripts/terrain.py`, `src/route.json` and the `route` and `canopy` slots in `public/assets/manifest.json`. Draw overhead foliage separately so actors pass under it. |
| Lobby, counter, statues and shop | Start with `room.208`. Use land 208, map texture bank 5 and building texture bank 17. The nurse and clerk use field models 24 and 25. |
| Themed arenas | Land 260 has leaves, 261 stone, 262 flame, 263 light and 264 the Champion's platform. Use map bank 35 and building bank 32. These are land archive entries, distinct from map headers. |
| Connecting paths | Use 306 before the first fight, 307 between Elite rooms and 308 before the Champion. The prototype advances the player automatically during each short passage. |
| Geometry and textures | `scripts/import-league.py` uses `fielddata/land_data/land_data.narc`, `fielddata/areadata/area_map_tex/map_tex_set.narc`, `fielddata/build_model/build_model.narc` and `fielddata/areadata/area_build_model/areabm_texset.narc`. For other areas, identify both texture banks and update `scene()`. |
| Battle terrain | Pair `stage.N`, `base.N.player` and `base.N.rival` from the same stage, N from 0 through 4. The sky is 512 × 192, near platform 256 × 32 and far platform 128 × 64. See `stage()` for the matching graphic, screen, cell and palette indices in `pl_batt_bg.narc` and Korean `pl_batt_obj.narc`. |
| Audio | The local `data/sound/pl_sound_data.sdat` provides sequences. See `tracks` and `effects` in the importer. Lobby, interior, Elite battle, Champion battle, both victories and Hall of Fame use separate loop points. Purchases, healing, stairs, doors and menus use one-shot cues. |

### Draw and place a room

1. Work at 1×. The view is 256 × 192. The original League rooms use native DeSmuME camera samples. Hand-painted rooms can use a transparent 512 × 512 PNG and the flat fallback projection. Each land block has 32 × 32 cells. The usable interior can be much smaller. Match the slight overhead angle, visible front faces, straight vertical seams and floor compression of the chosen room.
2. Block in a clear route first. Use a central floor motif to frame a duel, contrasting thresholds to show where paths continue and paired props to guide attention. Keep the walking lane free of patterns that resemble obstacles. Inspect the entrance view with the player present and the bottom 48 pixels covered by dialogue.
3. Sample a single reference room's floor, trim, wall and shadow colors. Group shades into clean clusters with short ramps. Place one-pixel highlights on hard edges and darker contact pixels at wall bases. Use restrained dithering only where the reference uses it. Avoid soft edges and scaling artifacts. Keep characters, labels, shadows, effects and messages separate from the floor.
4. Use zero-based tiles. In the flat fallback, resting feet are at `(16*x + 8, 14*y + 59)` before camera subtraction. Place the actor's 32 × 32 frame at the feet minus `(16, 30)`. Keep the 48-pixel projection offset out of the walk grid. Sort actors by foot Y and redraw foreground trim over a character behind a counter.
5. In `src/leagueData.js`, set `land`, `spawn`, `position`, `gate` and `bottom`. The first four arenas default to spawn [8,10], trainer [8,5], gate [8,2]. The lobby starts at [11,5] with gate [11,2]. Check the X and Y limits in `canStep()`, camera samples in `src/leaguePresentation.js` and the two cells beside the trainer for stepping aside after defeat.
6. Supply `maps[land]` with 32 strings of 32 characters. A dot means floor and a hash means blocked. The importer derives blocking from bit 15 of the land permissions. Block unused space even if transparent. Reserve the trainer cell and an adjacent approach. Gate triggers are checked before ordinary movement. A counter can put its interaction tile one row in front of its actor.
7. For a painted room, register both its image and its grid under a fresh ID before writing the League manifest. For example, add the following to the Python importer's main block, then use `land: 901` on the desired encounter. Preserve these source files across imports.

```python
export("room.901", Image.open("local/observatory.png").convert("RGBA"))
pack["maps"][901] = Path("local/observatory.txt").read_text().splitlines()
```

### Match camera and transition timing

- `view.<land>` stores 256 × 192 images for each camera tile starting at [1,3]. `track.<land>` adds seven intermediate views per row on the center path. `ambient.<land>` adds light and lava changes. Give a painted room a fresh land ID or replace its camera layers together.
- Walking takes sixteen refreshes at 59.826 Hz. Sample every two refreshes. Keep the player centered and check rail occlusion at the first and last row. The Champion room uses spawn [8,15] and trainer [8,11].
- For the VS strip the importer crops each trainer's portrait. Custom art can replace `vs.leader.N` with a 96 × 64 transparent close-up. Leave room for the Korean name at lower left. Check the silhouette before the reveal and keep the two palette cycles of `vs.ribbon.N` independent.
- The scripted lift uses a timed sequence captured from the local cartridge. E skips it. Align its frames with the motor and stop sounds in `src/leaguePresentation.js` and `src/league.js`.

### Configure progression and purchases

- In this sample the lobby is round −1. Confirming its gate commits the player. Later exits require the current victory flag. Winning moves the trainer aside, opens the north door and preserves the active slot, HP and PP. No south return trigger exists. Losing restores the initial party, budget and empty bag. The final win opens the Hall of Fame. Reloading starts over.
- Use `newRun()`, `advanceRoom()` and `roomFor()` for run data. Use `enter()`, `interact()`, `next()` and `finish()` in `src/league.js` for scene changes. Check progression in game logic even if a button is hidden. Clear held movement before changing scenes.
- The initial 2,000 coins come from `START_COINS`. The shop sells 상처약 for 200, 기력의조각 for 500 and PP에이더 for 300. Define effects in `src/medicine.js` and icon pairs in the importer from `itemtool/itemdata/item_icon.narc`. Each 32 × 32 icon has transparent padding. A valid battle use spends a turn. An invalid target costs neither a turn nor an item. Balance over five fights, including one where the lead faints.

## Create a custom trainer

Record the name, Korean spelling, title, personality, room theme, silhouette, signature motif, team order and the line the player should remember. Specify whether they challenge on sight or interaction, which way they turn, where they move after losing and whether a rematch is allowed. The League uses adjacent, facing-based E interaction and a single victory per room.

### Make a matched pair of sprites

| Asset | How to make it |
| --- | --- |
| Field sheet | Use `data/mmodel/mmodel.narc` via `actor()` or draw a transparent 128 × 96 PNG. Columns are down, left, right, up. Rows are idle, first step, opposite step. Each cell is 32 × 32. Align soles across frames and keep the head stable. Check `src/sprites.js` before changing the frame order. |
| Battle portrait | For class C in `poketool/trgra/trfgra.narc`, use graphic `5*C+4` and palette `5*C+1`. Crop the first 80 × 80 frame. Leave transparent padding so shoes meet the far platform and raised hands fit. The current entrance slides one front pose. Extra poses need timing and renderer support. |
| Playable trainer | Also supply back and throwing poses. Consult `poketool/trgra/trbgra.narc`, `trainer.back`, `throwPose`, `data.poses` and the ball launch time. An opponent only needs the front battle view. |
| Team and sound | Use the creature and move sections above. Register both creature views, cries, heights, entry data and move timings. Choose battle and victory tracks. The trainer speaks through the Korean message window without a voice clip. |

Start with the face, hair mass, collar, sleeves and shoes at actual size. On the field sprite, emphasize the head and one accessory. Separate the arms and torso where possible. On the portrait carry the same colors into a stronger full-body pose with a readable gesture. Use tapered dark outlines, selective colored interior lines, crisp shadow shapes and upper-left light. A good starting budget is 15 visible colors plus transparency per palette. Avoid subpixel edges, soft gradients and automatic shrinking of large illustrations. Check the silhouette on both the brightest and darkest stages.

The five sample costumes adapt existing class art with hue offsets. The importer's `costumes` records give field model, portrait class and hue shift. The model/class pairs in order are 2/7, 39/9, 29/14, 26/27 and 23/25. For bespoke art, replace both `actor.leaderN` and `portrait.N`. The stage and portrait share an index. Give the portrait a separate key when several trainers share an arena.

### Register the encounter

Replace a record in `leaders` in `src/leagueData.js`. For example, this swaps the fourth opponent while keeping that room's assets.

```js
{
  name: "은별", land: 263, stage: 3, actor: "leader3",
  spawn: [8, 10], position: [8, 5], gate: [8, 2], bottom: 10,
  team: ["abra", "espeon"],
  dialogue: ["별빛이 바닥에 닿는 순간을 봐.", "바로 지금이야!"],
  defeat: "네가 먼저 알아챘구나!",
}
```

- Use two valid species IDs in lead and reserve order. Define League-only stats and moves in `installRoster()`. The party selector, stock display and Hall of Fame assume two each. Recheck all three before changing team size.
- Supply a short Korean name without the title. `enter()` sets 사천왕 or 챔피언 from encounter order. `trainerMessage()` fills the class and name placeholders and chooses particles. Use an array for separate pages and `\n` for a deliberate break. Test two lines per page at 221 pixels per line. Give the trainer a detail tied to the room and let the defeat line answer it.
- The sample has custom lines, teams and stats. Its added moves share existing effect sequences. For unique choreography register the effect and sounds as described above. A name change alone does not add a mechanic.

### Build and check the League

Open `/` under Vite or `index.html` directly from disk. The League build merges the base manifest and `public/assets/league/manifest.json`. Both use paths relative to `public/assets/`. The second pack includes maps, entry data and loop times.

With the Korean base pack, Python dependencies and local OptimePlayer setup present, set `PLATINUM_ROM` to the user's local cartridge path. Regenerate the pack only after asset or importer changes. The optional `--reuse-audio` flag requires matching cached sequence renders in `.tools`. Ordinary roster, trigger and text edits just need a rebuild.

```powershell
$env:PYTHONPATH = ".tools;scripts"
python scripts/import-league.py
npm.cmd test
npm.cmd run build
```

The importer expects the local DeSmuME camera cache. To recreate it, run `python scripts/capture-league.py --prepare` before import. This depends on this workspace's `.tools/play.py`, CPUK DeSmuME core and local `62.state` snapshot. The snapshot layout is session-specific. The command redirects the house exit in temporary copies. After rebuilding, run `node scripts/capture-league-browser.mjs`, then `python scripts/compare-league.py`. Open `local/league-comparison.html` for matched samples of the first room, elevator and VS sequence.

Check the standalone file offline. Press E facing the right counter and test Q as a shortcut. Spend the last coin, try an unaffordable purchase and cancel at the lobby gate. Test B in the field and 가방 in battle. Walk around an unbeaten trainer and confirm the gate refuses passage. Win, check the vacated tile, try to go back and inspect HP and PP on the next send-out. Verify every trainer, platform, cry and win cue, forced replacement, loss reset, Champion ending and restart. Test both screen layouts.

## Verify creature and move changes

1. Confirm filenames, image dimensions, alpha edges, and frame order. Check both creature views and the two stacked icon frames. Confirm the manifest loads the assets in Vite and the standalone build.
2. Play a match on each side that should use the addition. Confirm send-out, switching, hit reactions, fainting, and the return to the command or result screen. Check the front/back alignment and sound with both screen layouts.
3. Open the four-move menu with the new move in slot 3 or 4. Check keyboard and pointer selection, Korean name fit, type display, and PP. Use the move until it runs out and test switching and a rematch. If the editor is part of the workflow, save and reload the changed team.
4. Check normal, strong, weak, immune, and missed outcomes as applicable. Verify one PP decrement per executed move, accurate HP changes, correct knockout and replacement behavior, and cues that play once and in sequence. For new mechanics, add deterministic tests using `createBattle(() => 0.25)` or another fixed value suited to the case.
5. Run `npm test`, then `npm run build`. Open the generated `index.html` directly from disk. Run `npm run test:browser` when changing a battle or editor path. PowerShell users can use `npm.cmd` if needed. The standalone build regenerates both `index.html` and `dist/index.html`.
6. Report the final IDs, stats and rule choices, file paths, where to try the addition, and any art, audio, or animation still using a fallback. Include the tests and browser checks that actually ran.
