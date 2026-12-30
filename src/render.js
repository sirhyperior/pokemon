import { formatMessage, ko } from "./korean.js";
import { HEIGHT, ROW, route, trainer, WIDTH } from "./data.js";
import data from "./battle-assets.json" with { type: "json" };
import { active, clamp, displayedHp, entryPose, exitDarkness, FLASH_FRAMES, gaugeHp, frameAt, leaderDrop, poseAt, stockPosition, victoryOffset } from "./battleTiming.js";
import { atlasFrame, encounter, fadeBand, makeEffects, motion } from "./effects.js";
import { dialogueFrame } from "./dialogue.js";
import { fitText, makeFont, textWidth } from "./font.js";
import { touchBounds } from "./menu.js";
import { oval, picture, rect } from "./pixel.js";
import { arenaPicture } from "./scenery.js";
import { makeSprites } from "./sprites.js";
import { actorFoot, cameraAt } from "./world.js";

function windowBox(ctx, x, y, w, h, fill = "#fff", edge = "#424252") {
  rect(ctx, edge, x + 2, y, w - 4, h);
  rect(ctx, edge, x, y + 2, w, h - 4);
  rect(ctx, "#bbc4ce", x + 2, y + 2, w - 4, h - 4);
  rect(ctx, fill, x + 3, y + 3, w - 6, h - 6);
}

export function makeRenderer(canvas, graphics, touch) {
  const lower = touch?.getContext("2d", { alpha: false });
  if (lower) lower.imageSmoothingEnabled = false;
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = false;
  const arena = graphics.arena ?? arenaPicture();
  const sprites = makeSprites(graphics);
  const text = makeFont(graphics.koFont);
  const print = graphics.battleFont ? makeFont(graphics.battleFont) : text;
  const white = graphics.hudFont ? makeFont(graphics.hudFont) : text;
  const nickname = graphics.hudFont ? makeFont(graphics.hudFont, "koFont", 11) : text;
  const effects = makeEffects(ctx, graphics);
  const large = graphics.koLarge ? makeFont(graphics.koLarge, "koLarge") : text;

  function messageBox() {
    if (graphics.dialogue) ctx.drawImage(graphics.dialogue, 0, 144);
    else windowBox(ctx, 1, 144, 254, 48);
  }

  function dialogue(state, now) {
    const { lines, complete } = now < state.dialogue.started && state.plan?.prior
      ? { lines: state.plan.prior, complete: false } : dialogueFrame(state.dialogue, now);
    messageBox();
    lines.forEach((line, i) => print(ctx, line, 16, 152 + i * 16));
    if (complete && !["intro","events","result"].includes(state.mode)) {
      if (graphics.scroll) {
        const frame = [0,1,2,1][Math.floor(frameAt(now, state.dialogue.started) / 9) % 4];
        ctx.drawImage(graphics.scroll, 4, frame*16, 12, 16, 241, 168, 12, 16);
        return;
      }
      const y = 175 + Math.floor(now / 270) % 2;
      for (let i = 0; i < 4; i++) {
        rect(ctx, "#ad3142", 231+i, y+i+1, 8-i*2, 1);
        rect(ctx, "#f75252", 231+i, y+i, 8-i*2, 1);
      }
    }
  }

  function drawRoute(state, now) {
    const player = actorFoot(state.actor, now);
    const camera = cameraAt(player.x, player.y);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    if (graphics.route) ctx.drawImage(graphics.route, 0, 0);
    else {
      route.forEach((line,y) => [...line].forEach((tile,x) =>
        rect(ctx, ({ "#":"#38784d", ".":"#9ae6a0", ":":"#67b860", L:"#987357" })[tile], x*16, y*ROW, 16, ROW)));
    }
    const touching = state.actor.x === trainer.x && Math.abs(state.actor.y - trainer.y) === 1 && !state.actor.step;
    const spacing = touching ? Math.sign(state.actor.y - trainer.y) * 2 : 0;
    const actors = [
      { ...player, lift: player.lift - spacing, image: sprites.walker("player", state.actor.facing, player.frame) },
      { ...actorFoot(trainer, now), lift: spacing, image: sprites.walker("youngster", state.trainerFacing, 0) },
    ];
    for (const {x,y,lift,image} of actors.sort((a,b) => a.y - b.y)) {
      oval(ctx, "#10283843", x - 8, y - 4, 16, 6);
      ctx.drawImage(image, x - 16, y - 30 - lift);
      const tx = Math.floor(x / 16), ty = Math.floor((y - 4) / ROW);
      if (graphics.route && !lift && route[ty]?.[tx] === ":") {
        ctx.drawImage(graphics.route, x-8,y-4,16,6,x-8,y-4,16,6);
      }
    }
    if (graphics.route && graphics.canopy) ctx.drawImage(graphics.canopy, 0, 0);
    ctx.restore();
  }

  function field(state, now) {
    if (state.league) state.league.draw(ctx, sprites, now);
    else drawRoute(state, now);
    if (state.mode === "challenge" || state.mode === "talk") dialogue(state, now);
    if (state.mode === "transition") {
      const f = frameAt(now,state.startedAt);
      if (!state.league && f < 7) dialogue({ ...state, dialogue: state.challenge }, now);
      if (state.league) state.league.versus(ctx, f, white);
      else encounter(ctx, graphics, f);
      if (state.dual && lower) {
        const exit = (state.league?.transitionFrames ?? 225)-38;
        const tile = f < 26 ? 0 : f < 40 ? 1+Math.floor((f-26)/2)
          : f < exit ? 8 : Math.min(24,9+Math.floor((f-exit)/2));
        if (graphics.touchFade) atlasFrame(lower,graphics.touchFade,tile,0,0,256,192);
        else rect(lower,"black",0,0,256,192);
      }
    }
    if (state.fadeIn) dim(1 - frameAt(now, state.startedAt)/12);
  }

  function dim(opacity) {
    ctx.globalAlpha = clamp(opacity);
    rect(ctx, "#000", 0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
  }

  function health(side, state, f) {
    const self = side === "player";
    const mon = active(state.view[side]);
    const action = state.event?.side === side ? state.event.animation : null;
    if (!mon.hp && action !== "hit" && action !== "faint") return;
    let offset = 0;
    if (action === "enter") offset = Math.max(0, 112 - Math.floor((f - state.plan.hud)/2)*24);
    if (action === "recall") offset = Math.max(0, Math.floor(f/2)-8)*24;
    if (action === "faint") {
      const elapsed = f-state.plan.sink;
      if (elapsed >= 27) return;
      if (elapsed >= 23) offset = 24;
    }
    if (offset >= 144) return;
    const x = self ? 128 + offset : -6 - offset, y = self ? 95 - bounce(state, f) : 20;
    const image = graphics["hud."+side];
    if (image) ctx.drawImage(image, x, y);
    else windowBox(ctx, x, y, 128, self ? 42 : 33, "#6a735a");
    const top = self ? y+5 : y+4;
    nickname(ctx, mon.name, x + (self ? 24 : 8), top, 64);
    const condition = mon.sleep ? "잠듦" : mon.poison ? "독" : mon.confusion ? "혼란" : "";
    if (condition) {
      const left = x + (self ? 23 : 8);
      const color = mon.sleep ? "#3161a5" : mon.poison ? "#843e9f" : "#a74c23";
      rect(ctx, color, left, top + 14, 25, 13);
      white(ctx, condition, left + (condition.length === 1 ? 6 : 0), top + 12, 25);
    }
    function digits(number, left, top) {
      if (!graphics.digits) return white(ctx, String(number), left, top-4);
      [...String(number)].forEach((digit, i) => {
        ctx.drawImage(graphics.digits, Number(digit)*8, 0, 8, 8, left+8*i, top, 8, 8);
      });
    }
    const level = x + (self ? 88 : 72);
    if (graphics.level) ctx.drawImage(graphics.level, level, top);
    else white(ctx, "Lv", level, top);
    digits(mon.level, level + 16, top+4);
    const hp = displayedHp(state, side, f);
    const fraction = gaugeHp(state, side, f) / mon.maxHp;
    const row = fraction <= .2 ? 2 : fraction <= .5 ? 1 : 0;
    const bx = x + (self ? 72 : 56), by = top+16;
    const width = hp > 0 ? Math.max(1, Math.floor(48 * fraction)) : 0;
    if (graphics.gauges) {
      for (let i = 0; i < 6; i++) {
        const fill = Math.max(0,Math.min(8,width - i*8));
        ctx.drawImage(graphics.gauges, fill*8,row*8,8,8,bx+i*8,by,8,8);
      }
    } else {
      rect(ctx, "#293129", bx, by+3, 48, 2);
      rect(ctx, ["#18c520","#eeac00","#ff4110"][row], bx, by+3, width, 2);
    }
    if (self) {
      digits(hp, x+88-String(hp).length*8, top+24);
      digits(mon.maxHp, x+96, top+24);
    }
  }

  function bounce(state, f) {
    if (!["moves", "command"].includes(state.mode)) return 0;
    const phase = Math.max(0,f)%36;
    return phase >= 28 ? 1 : phase >= 10 && phase < 18 ? -1 : 0;
  }

  function creature(side, state, f) {
    const mon = active(state.view[side]);
    const self = side === "player";
    const acting = state.event?.side === side;
    const action = acting ? state.event.animation : null;
    if (!mon.hp && !["hit","faint"].includes(action)) return;
    const entry = action === "enter" ? f - state.plan.open : null;
    if (entry !== null && entry < 0) return;
    const original = graphics["creature."+mon.sprite+(self ? ".back" : ".front")];
    if (entry !== null && original && (self ? mon.sprite === "turtwig" : mon.sprite === "starly")) {
      const image = graphics["release."+mon.sprite];
      if (image && entry < (self ? 86 : 68)) {
        if (self) atlasFrame(ctx,image,Math.floor(entry/2),0,48,224,96);
        else atlasFrame(ctx,image,Math.floor(entry/2),95,0,161,144);
        return;
      }
    }
    if (!acting && original && state.plan?.move === "tackle" && f >= 12 && f < 50 &&
        mon.sprite === (self ? "turtwig" : "starly") && graphics["contact."+side]) {
      const index = Math.floor((f-12)/2);
      if (self) atlasFrame(ctx,graphics["contact.player"],index,0,56,128,88);
      else atlasFrame(ctx,graphics["contact.rival"],index,128,0,128,94);
      return;
    }
    const sink = action === "faint" ? Math.max(0, Math.floor((f-state.plan.sink)/2))*8 : 0;
    const scale = entry !== null ? clamp((entry+2)/16) : action === "recall" ? clamp((12-f/2)/8) : 1;
    if (scale === 0 || sink >= 80) return;
    const species = data.species[mon.cry ?? mon.sprite];
    const offset = species?.[side].height ?? (self ? 8 : 12);
    const pose = entryPose(mon, side, entry === null ? -1 : Math.floor(entry/2)-8);
    const movement = motion(state.plan?.move, acting, Math.floor(f/2));
    const dy = self ? bounce(state, f) : 0;
    const cx = (self ? 64 : 192) + (state.event?.side === "rival" ? -1 : 1)*movement.x + pose.x;
    const cy = (self ? 112 : 49) + offset + pose.y + movement.y * (acting && !self ? -1 : 1) + dy;
    if (action === "hit" && f < FLASH_FRAMES && Math.floor(f/6)%2 === 0) return;
    if (!self && !sink) {
      const shadow = species?.shadow ?? [0,0,1];
      const width = Math.round((24 + shadow[2]*8)*scale);
      if (mon.sprite === "starly" && state.dual && original && graphics["shadow.starly"] && scale === 1) {
        ctx.drawImage(graphics["shadow.starly"],172,81);
      } else oval(ctx, "#19493855", Math.round(192 + shadow[1] - width/2), 82, width, 8);
    }
    const image = sprites.creature(mon.sprite, self ? "back" : "front");
    const sx = image.width === 160 && pose.tile === 1 ? 80 : 0;
    const w = Math.round(pose.width*scale), h = Math.round(pose.height*scale);
    const x = Math.round(cx-w/2);
    const y = Math.round(cy-h/2+(80-pose.height)/2+sink);
    const draw = source => ctx.drawImage(source, sx, 0, Math.min(80,image.width), image.height, x, y, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WIDTH, self ? 144 : 90);
    ctx.clip();
    draw(image);
    const flash = entry !== null ? Math.max(pose.flash,clamp((30-entry)/16))
      : action === "recall" ? clamp(f/5) : clamp(movement.flash);
    if (flash > 0) {
      ctx.globalAlpha = flash;
      const color = pose.flash ? "#ffff42" : action === "recall" || entry !== null ? "#ffdeef" : movement.tint;
      draw(effects.tinted(image, color));
    }
    ctx.restore();
  }

  function stock(self, f, exit, count) {
    const sheet = graphics["bar."+(self ? "player" : "rival")];
    if (!sheet || f < 42 || exit >= 42) return;
    const slide = Math.max(0,128 - 18 * Math.floor((f-42)/2));
    const x = self ? 128+slide : -slide;
    const y = self ? 104 : 40;
    ctx.save();
    ctx.globalAlpha = clamp(1 - Math.max(0,exit-12)/30);
    // The rail and the six markers move separately.
    ctx.drawImage(sheet,0,16,128,8,x,y+16,128,8);
    for (let i=0;i<6;i++) {
      const sx = self ? 26+i*16 : 86-i*16;
      const left = stockPosition(f, i) - Math.max(0,exit-10-i*2)*4;
      const px = self ? 240-left : left;
      if (i < count && graphics.stock) {
        const tile = f < 98 ? (Math.floor(f/2) + 3*i) % 8 : 0;
        ctx.drawImage(graphics.stock,tile*16,0,16,16,px,y+2,16,16);
      } else ctx.drawImage(sheet,i >= count ? (self ? 106 : 6) : sx,0,16,16,px,y,16,16);
    }
    ctx.restore();
  }

  // The cartridge pass has its own camera, shadow, particles and background.
  // Composite only the live battlers between the captured layers. The mask
  // prevents translucent particles from being applied twice over the terrain.
  const actors = picture(256, 144, () => {});
  const layer = actors.getContext("2d");
  function cartridgeFrame(state, f) {
    if (f < 0 || !state.plan?.cartridge) return false;
    const key = state.plan.move + "." + state.event.side;
    const sample = graphics.moveLayers?.[key]?.[f];
    if (!sample) return false;
    const [tile, near, nearY, far, farY] = sample;
    const draw = (target, id) => target.drawImage(graphics[key + id], tile%8*256,
      Math.floor(tile/8)*144, 256,144,0,0,256,144);
    draw(ctx, ".base");
    layer.clearRect(0,0,256,144);
    for (const side of ["rival", "player"]) {
      const self = side === "player";
      const mon = active(state.view[side]);
      const sprite = sprites.creature(mon.sprite, self ? "back" : "front");
      const offset = data.species[mon.cry ?? mon.sprite]?.[side].height ?? (self ? 8 : 12);
      layer.drawImage(sprite,0,0,80,80,self ? 24+near : 152+far,(self ? 72+nearY : 9+farY)+offset,80,80);
    }
    layer.globalCompositeOperation = "source-atop";
    draw(layer, ".over");
    layer.globalCompositeOperation = "source-over";
    ctx.drawImage(actors,0,0);
    if (state.plan.keepHud) {
      health("rival", state, f);
      health("player", state, f);
    }
    return true;
  }

  function stage(state, f, now) {
    if (cartridgeFrame(state, f)) return;
    const intro = state.mode === "intro";
    const event = state.event;
    const offset = intro ? Math.max(0,264 - 8*Math.floor(f/2)) : 0;
    const nearOffset = Math.max(0, offset-8);
    const suffix = state.dual && !state.league ? "Night" : "";
    const sky = graphics["sky"+suffix] ?? graphics.sky;
    const rivalBase = graphics["path"+suffix+".rival"] ?? graphics["grass.rival"];
    const playerBase = graphics["path"+suffix+".player"] ?? graphics["grass.player"];
    if (sky && rivalBase && playerBase) {
      // The terrain moves eight pixels per task, the sky only four.
      const scroll = intro && sky.width === 512 ? Math.max(0, 124 - 4*Math.floor(f/2)) : 0;
      ctx.drawImage(sky,scroll,0);
      if (scroll) ctx.drawImage(sky,scroll-512,0);
      ctx.drawImage(rivalBase,128-offset,56);
      ctx.drawImage(playerBase,-64+nearOffset,120);
    } else ctx.drawImage(arena, 0, 0);
    const defeated = state.mode === "result" && state.view.result === "win";
    const opening = event?.opening;
    const throwing = event?.throwPose;
    if (intro || opening || defeated) {
      const slide = opening ? Math.max(0,Math.floor((f-4)/2))*5
        : defeated ? victoryOffset(state.dialogue.page ? 150 : f) : 0;
      const drop = intro && state.league && sky === graphics["stage.0"] ? leaderDrop(f) : 0;
      if (drop !== null) {
        if (graphics["trainer.front"]) ctx.drawImage(graphics["trainer.front"], 152-offset+slide, 10+drop);
        else ctx.drawImage(sprites.walker("youngster","down",0), 176-offset+slide, 46+drop);
      }
    }
    if (intro || opening || throwing) {
      const pose = throwing ? poseAt(data.poses, Math.max(0,f-4))[0] : 0;
      const x = 64+nearOffset-(throwing ? Math.max(0,Math.floor((f-6)/2))*5 : 0);
      if (graphics.throwPose) ctx.drawImage(graphics.throwPose, pose*116,0,116,80,x-58,72,116,80);
      else if (graphics["trainer.back"]) ctx.drawImage(graphics["trainer.back"],0,0,80,80,x-40,72,80,80);
      else ctx.drawImage(sprites.walker("player","up",0),x-16,100);
    }
    if (!intro) {
      if (!defeated) creature("rival", state, f);
      if (!opening) creature("player", state, f);
      if (event?.animation === "enter") {
        const self = event.side === "player";
        const name = active(state.view[event.side]).sprite;
        if (opening && graphics.ball && f >= 6 && f < 52) {
          ctx.drawImage(graphics.ball,0,0,16,16,184,78,16,16);
        } else if (throwing && graphics.ballArc && f >= 48 && f < 100) {
          atlasFrame(ctx,graphics.ballArc,Math.floor((f-48)/2),0,54,117,90);
        } else if (!opening && !throwing) effects.ball(event.side,state.plan,f);
        if (!graphics["creature."+name+(self ? ".back" : ".front")] || name !== (self ? "turtwig" : "starly") || !graphics["release."+name]) {
          effects.release(self ? 64 : 192,self ? 138 : 86,Math.floor((f-state.plan.open)/2));
        }
      }
      if (event?.animation === "recall") effects.release(64,106,16-Math.floor(f/2));
      if (state.plan?.move) {
        const target = event.side === "player" ? "rival" : "player";
        const sprite = active(state.view[target]).sprite;
        if (!graphics["creature."+sprite+(target==="player" ? ".back" : ".front")] || state.plan.move !== "tackle" || sprite !== (target === "player" ? "turtwig" : "starly") || !graphics["contact."+target]) {
          effects.move(state.plan.move,event.side,Math.floor(f/2));
        }
      }
      if (!defeated) health("rival", state, f);
      if (!opening) health("player", state, f);
    }
    if (intro && state.dual && !state.league && f >= 14 && f < 66) {
      atlasFrame(ctx,graphics.streaksNight,Math.floor((f-14)/2),0,0,256,144);
    }
    if (intro || opening) stock(false, intro ? f : 120, opening ? f : 0, state.view.rival.members.length);
    if (intro || opening || throwing) stock(true, intro ? f : 120, throwing ? f : 0, state.view.player.members.length);
  }

  function compactMoves(state) {
    // Leave both combatants and HP boxes visible. The right panel follows
    // the cursor, keeping the type and PP legible at native resolution.
    const selected = state.choices[state.selected];
    windowBox(ctx, 176, 145, 79, 46, "#fff9d6");
    const badge = graphics["type."+selected.type];
    const type = ko.types[selected.type];
    const pp = selected.subtitle.slice(type.length).trim();
    if (badge) ctx.drawImage(badge, 199, 151);
    else print(ctx, type, 215-Math.floor(textWidth(type)/2), 151);
    print(ctx, pp, 215-Math.floor(textWidth(pp)/2), 169, 72);
    if (state.choices.length === 3) windowBox(ctx,88,168,86,23,"#62606b");
  }

  function choices(state, f) {
    const command = state.mode === "command";
    const compact = state.mode === "moves" && state.choices.length > 2;
    const party = state.view.player;
    if (command) {
      messageBox();
      const prompt = formatMessage(ko.battle.prompt, active(party).name);
      const split = prompt.lastIndexOf(" 무엇을");
      text(ctx, prompt.slice(0, split), 16, 152, 100);
      text(ctx, prompt.slice(split + 1), 16, 168, 100);
      rect(ctx, "#292941", 120, 144, 136, 48);
    } else rect(ctx, "#292941", 0, 144, 256, 48);
    if (compact) compactMoves(state);
    for (const [i, option] of state.choices.entries()) {
      const { x, y, width, height, title, subtitle, disabled, type } = option;
      const image = graphics["button." + (command ? option.action : "move")];
      if (compact) {
        windowBox(ctx, x, y, width, height, disabled ? "#b9b7b1" : "#f6eeac", "#18316a");
        rect(ctx, "#5278de", x+2, y+1, width-4, 2);
      } else if (image) ctx.drawImage(image, x, y);
      else windowBox(ctx, x, y, width, height, command ? "#526384" : "#fff");
      if (disabled) ctx.globalAlpha = .56;
      if (command) {
        white(ctx, title, x + Math.round((width-textWidth(title))/2), y+4, width-10);
      } else if (compact) {
        const label = fitText(title, width-14);
        print(ctx, label, x + Math.floor((width-textWidth(label))/2), y+4);
      } else if (option.action.kind === "switch") {
        const member = party.members[i];
        const icon = graphics["icon."+member.sprite];
        const step = disabled || Math.floor(f/8)%2 === 0 ? 0 : 1;
        if (icon) ctx.drawImage(icon,0,step*32,32,32,x+10,y+6,32,32);
        const left = icon ? x+43 : x+14;
        text(ctx, title, left, y+7, x+113-left);
        text(ctx, subtitle, left, y+22, x+114-left);
      } else {
        const nameWidth = textWidth(title,"koLarge");
        const draw = nameWidth <= 97 ? large : text;
        const titleWidth = nameWidth <= 97 ? nameWidth : textWidth(title);
        draw(ctx, title, x + Math.max(14,Math.floor((width-titleWidth)/2)), y+7, 98);
        const badge = graphics["type."+type];
        if (badge) {
          ctx.drawImage(badge,x+15,y+23);
          text(ctx, subtitle.slice(ko.types[type].length).trim(), x+50,y+22,68);
        } else text(ctx, subtitle, x + Math.max(14,Math.round((width-textWidth(subtitle))/2)), y+22, 99);
      }
      ctx.globalAlpha = 1;
      if (state.selected === i) {
        if (graphics.pointer) {
          const d = [0,1,2,1][Math.floor(Math.max(0,f)/6)%4];
          const size = command || compact ? 8 : 12;
          for (let corner = 0; corner < 4; corner++) {
            const right = corner % 2;
            const bottom = Math.floor(corner/2);
            const left = x + (right ? width-size-2+d : 2-d);
            const top = y + (bottom ? height-size-2+d : 2-d);
            ctx.drawImage(graphics.pointer,corner*16+right*4,bottom*4,12,12,left,top,size,size);
          }
        } else {
          ctx.strokeStyle = "#ff2921";
          ctx.lineWidth = 2;
          ctx.strokeRect(x+1,y+1,width-2,height-2);
        }
      }
    }
  }

  function touchscreen(state, f, now) {
    const press = state.pressed;
    const elapsed = frameAt(now, state.startedAt);
    const holding = press && elapsed < press.frames;
    const command = state.mode === "command";
    const choosing = Boolean(state.choices.length);
    const image = graphics[command ? "touchMenu" : choosing ? "touchMoves" : "touchIdle"];
    if (image) lower.drawImage(image,0,0);
    else rect(lower,"#edfdd5",0,0,256,192);
    if (state.mode === "intro" && f < 14 && graphics.touchFade) {
      atlasFrame(lower,graphics.touchFade,25+Math.floor(f/2),0,0,256,192);
    }
    if (holding) {
      lower.drawImage(press.image,0,0);
      if (elapsed >= 6 && elapsed < 10) {
        const [x,y,w,h] = press.area;
        const lift = elapsed < 8 ? 3 : 1;
        lower.drawImage(press.image,x,y,w,h,x-lift/2,y-lift,w+lift,h);
      }
    }
    if (!choosing) return;
    const player = state.view.player;
    const member = active(player);
    const icon = graphics["icon."+member.sprite];
    const step = Math.floor(Math.max(0,f)/8)%2;
    const prompt = formatMessage(ko.battle.prompt,member.name);
    messageBox();
    print(ctx,prompt,16,152,191);
    if (graphics.promptIcon && (f+46)%64 >= 16) ctx.drawImage(graphics.promptIcon,208,152);
    if (holding) return;
    if (command && state.openMenu && f < 12 && graphics.touchIdle && graphics.touchSlide) {
      if (f < 4) lower.drawImage(graphics.touchIdle,0,0);
      else atlasFrame(lower,graphics.touchSlide,f-4,0,0,256,192);
      return;
    }
    if (command && image) {
      if (icon) lower.drawImage(icon,0,step*32,32,32,76,64,32,32);
      if (player.members.filter(m => m.hp).length === 2) lower.drawImage(image,5,6,14,14,24,7,13,13);
      const remaining = state.view.rival.members.filter(m => m.hp).length;
      for (let i = 1; i < remaining; i++) lower.drawImage(image,240,3,13,13,240-12*i,3,13,13);
    } else if (command) {
      for (const option of state.choices) {
        const [x, y, w, h] = touchBounds(option.action);
        windowBox(lower, x, y, w, h);
        print(lower, option.title, x+Math.floor((w-textWidth(option.title))/2), y+h/2-8);
      }
    } else {
      // The cartridge template contains two filled slots and two empty ones.
      if (image && state.choices.length === 1) lower.drawImage(image,128,88,128,56,128,24,128,56);
      for (const [i,option] of state.choices.entries()) {
        const [x, y, w, h] = touchBounds(option.action, i);
        const { title, subtitle, type, disabled } = option;
        const badge = graphics["type."+type];
        const monIcon = option.action.kind === "switch" && graphics["icon."+player.members[i].sprite];
        if (!image) windowBox(lower,x,y,w,h);
        else if (i >= 2) lower.drawImage(image,x,24,w,h,x,y,w,h);
        if (disabled) lower.globalAlpha = .5;
        if (monIcon) lower.drawImage(monIcon,0,step*32,32,32,x+12,y+11,32,32);
        const left = x + (monIcon ? 45 : Math.max(16,Math.floor((128-textWidth(title))/2)));
        print(lower,title,left,y+14,112+x-left);
        if (badge) {
          lower.drawImage(badge,x+16,y+30);
          print(lower,subtitle.slice(ko.types[type].length).trim(),x+56,y+30,57);
        } else print(lower,subtitle,monIcon ? left : x+16,y+30,monIcon ? 68 : 96);
        lower.globalAlpha = 1;
      }
    }
    if (state.touchInput) return;
    const [x,y,w,h] = touchBounds(state.choices[state.selected].action, state.selected);
    const d = [0,1,2,1][Math.floor(Math.max(0,f)/12)%4];
    if (graphics.pointer) {
      for (let i=0; i<4; i++) {
        const xi = i%2 ? x+w-16+d : x-d;
        const yi = i>=2 ? y+h-16+d : y-d;
        lower.drawImage(graphics.pointer,i*16,0,16,16,xi,yi,16,16);
      }
    } else {
      lower.strokeStyle = "#f00";
      lower.strokeRect(x+1,y+1,w-2,h-2);
    }
  }

  function drawScene(state, now) {
    if (state.returnFrame != null) {
      if (state.league) state.league.draw(ctx, sprites, now);
      else drawRoute(state, now);
      fadeBand(ctx, 0, 192, exitDarkness(state.returnFrame), false);
      return;
    }
    if (["field","challenge","transition","talk"].includes(state.mode)) return field(state, now);
    const frame = frameAt(now, state.plan?.start ?? state.startedAt);
    if (state.mode === "exit") {
      ctx.putImageData(state.exitView, 0, 0);
      const darkness = exitDarkness(frame);
      if (darkness) fadeBand(ctx, 0, 192, darkness, false, false);
      if (state.dual && lower) {
        if (graphics.touchIdle) lower.drawImage(graphics.touchIdle, 0, 0);
        else rect(lower, "#edfdd5", 0, 0, 256, 192);
        if (darkness) fadeBand(lower, 0, 192, darkness, false, false);
      }
      return;
    }
    stage(state, frame, now);
    if (state.dual && lower) touchscreen(state, frame, now);
    else if (state.choices.length) choices(state, frame);
    if (state.dialogue) dialogue(state, now);
    if (state.mode === "intro") {
      const step = 2 * Math.floor(frame/2);
      const firstRoom = state.league && graphics.sky === graphics["stage.0"];
      if (step < 14 || firstRoom) fadeBand(ctx, 0, 144, Math.max(0, 14-step), true);
      if (firstRoom && step < 100) atlasFrame(ctx,graphics.studentStreaks,step/2,0,0,256,144);
      if (step < 44) rect(ctx, "#000", 0,144,256,48);
      else if (step < 58) fadeBand(ctx, 144, 48, 58-step, false);
    }
  }

  return function render(state, now) {
    drawScene(state, now);
    if (state.returnFrame != null) return;
    const panel = state.league?.panel;
    if (!panel) return;
    if (panel.winners) {
      ctx.drawImage(graphics.sky, 0, 0);
      windowBox(ctx, 20, 6, 216, 25);
      const title = "전당등록   챔피언  " + ko.player;
      print(ctx, title, Math.floor(128 - textWidth(title)/2), 10);
      panel.winners.forEach((member, i) => {
        const x = 67 + i*122;
        ctx.drawImage(graphics["path.rival"], x-64, 74);
        ctx.drawImage(graphics["creature." + member.sprite + ".front"], 0, 0, 80, 80, x-40, 31, 80, 80);
        windowBox(ctx, x-53, 116, 106, 24);
        const label = member.name + " Lv" + member.level;
        print(ctx, label, Math.floor(x-textWidth(label)/2), 120, 98);
      });
      messageBox();
      print(ctx, "전당등록을 축하합니다!", 16, 152);
      print(ctx, "E  처음부터 다시 도전", 16, 168);
      return;
    }
    const { rows, index, title, note } = panel;
    ctx.fillStyle = "rgba(8,16,32,.4)";
    ctx.fillRect(0,0,256,192);
    windowBox(ctx, 20, 12, 216, 35 + rows.length*29);
    rect(ctx, "#e0eff7", 24, 16, 208, 23);
    print(ctx, title, 32, 19);
    const money = state.league.coins + "코인";
    print(ctx, money, 222-textWidth(money), 19);
    rows.forEach(({ label, right, icon }, i) => {
      const y = 42 + i*29;
      if (i === index) {
        rect(ctx, "#e74831", 24, y, 208, 28);
        rect(ctx, "#fff7d6", 26, y+2, 204, 24);
        for (let j = 0; j < 6; j++) rect(ctx, "#4a4a52", 31+j, y+8+j, 1, 12-j*2);
      }
      if (icon) ctx.drawImage(graphics["item."+icon], 41, y+2);
      print(ctx, label, icon ? 70 : 44, y+6);
      if (right) print(ctx, right, 219-textWidth(right), y+6);
    });
    messageBox();
    const lines = (note || rows[index].help).split("\n");
    lines.forEach((line,i) => print(ctx, line, 16, 152+16*i, 224));
    if (lines.length === 1) print(ctx, "E 결정     Esc 돌아가기", 16, 168);
  };
}
