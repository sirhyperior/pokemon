import { formatMessage, ko } from "./korean.js";
import { HEIGHT, ROW, route, trainer, WIDTH } from "./data.js";
import { dialogueFrame } from "./dialogue.js";
import { makeFont, textWidth } from "./font.js";
import { oval, rect } from "./pixel.js";
import { arenaPicture } from "./scenery.js";
import { makeSprites } from "./sprites.js";
import { actorFoot, cameraAt } from "./world.js";

function windowBox(ctx, x, y, w, h, fill = "#fff", edge = "#424252") {
  rect(ctx, edge, x + 2, y, w - 4, h);
  rect(ctx, edge, x, y + 2, w, h - 4);
  rect(ctx, "#bbc4ce", x + 2, y + 2, w - 4, h - 4);
  rect(ctx, fill, x + 3, y + 3, w - 6, h - 6);
}

export function makeRenderer(canvas, graphics) {
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = false;
  const arena = graphics.arena ?? arenaPicture();
  const sprites = makeSprites(graphics);
  const text = makeFont(graphics.koFont);
  const large = graphics.koLarge ? makeFont(graphics.koLarge, "koLarge") : text;

  function messageBox() {
    if (graphics.dialogue) ctx.drawImage(graphics.dialogue, 0, 144);
    else windowBox(ctx, 1, 144, 254, 48);
  }

  function dialogue(state, now) {
    const { lines, complete } = dialogueFrame(state.dialogue, now);
    messageBox();
    lines.forEach((line, i) => text(ctx, line, 16, 152 + i * 16));
    if (complete && state.mode !== "events") {
      const y = 175 + Math.floor(now / 270) % 2;
      for (let i = 0; i < 4; i++) {
        rect(ctx, "#ad3142", 231+i, y+i+1, 8-i*2, 1);
        rect(ctx, "#f75252", 231+i, y+i, 8-i*2, 1);
      }
    }
  }

  function field(state, now) {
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
    if (state.mode === "challenge") dialogue(state, now);
    if (state.mode === "transition") {
      const age = now - state.startedAt;
      if (age < 120) rect(ctx, "#ffffffb0", 0, 0, WIDTH, HEIGHT);
      else for (let y=0; y<HEIGHT; y+=16) {
        const w = Math.min(WIDTH, Math.round((age-120)*1.1));
        rect(ctx, "#080818", y%32 ? WIDTH-w : 0, y, w, 16);
      }
    }
  }

  function health(side, state, now) {
    const self = side === "player";
    const party = state.view[side];
    const mon = party.members[party.active];
    const x = self ? 128 : 0, y = self ? 96 : 16;
    const image = graphics["hud."+side];
    if (image) ctx.drawImage(image, x, y);
    else windowBox(ctx, x, y, 128, self ? 42 : 33);
    const start = x + (self ? 26 : 7);
    text(ctx, mon.name, start, y + 5, 70);
    text(ctx, "Lv"+mon.level, start + 73, y + 5);
    let hp = mon.hp;
    if (state.event?.animation === "hit" && state.event.side === side) {
      const previous = state.previousView[side].members[party.active].hp;
      hp += (previous - hp) * (1 - Math.min(1, (now - state.startedAt) / 340));
    }
    const fraction = hp / mon.maxHp;
    const colors = fraction <= .2 ? ["#bd3121","#ff5242"] : fraction <= .5 ? ["#bd7300","#ffbd00"] : ["#189439","#42e66b"];
    const barX = x + (self ? 72 : 56), barY = y + (self ? 23 : 22);
    const width = hp > 0 ? Math.max(1, Math.round(48 * fraction)) : 0;
    rect(ctx, "#293129", barX, barY, 48, 4);
    rect(ctx, colors[0], barX, barY, width, 4);
    rect(ctx, colors[1], barX, barY + 1, width, 3);
    if (self) {
      const value = String(Math.ceil(hp));
      rect(ctx, "#ffffee", x+49, y+28, 76, 9);
      text(ctx, value, x+88-textWidth(value), y+25);
      text(ctx, "/", x+90, y+25);
      text(ctx, String(mon.maxHp), x+102, y+25);
      rect(ctx, "#418cde", x+24, y+39, 55, 1);
    }
  }

  function creature(side, state, now) {
    const party = state.view[side];
    const mon = party.members[party.active];
    const self = side === "player";
    const action = state.event?.side === side ? state.event.animation : null;
    const age = now - state.startedAt;
    if (mon.hp === 0 && action !== "hit" && action !== "faint") return;
    if (action === "hit" && age < 280 && Math.floor(age / 64) % 2 === 1) return;
    const image = sprites.creature(mon.sprite, self ? "back" : "front");
    const sign = self ? 1 : -1;
    let x = self ? 24 : 152;
    let y = self ? 71 : 13;
    if (action === "attack") x += sign * Math.round(10 * Math.sin(Math.PI * Math.min(1, age / 300)));
    if (action === "enter") x -= sign * Math.round(30 * (1-Math.min(1, age / 250)));
    const sx = image.width === 160 && action === "enter" && age > 230 && age < 600 ? 80 : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WIDTH, self ? 144 : 86);
    ctx.clip();
    if (action === "faint") y += Math.round(age / 5);
    if (!self && action !== "faint") oval(ctx, "#19493855", 172, 72, 40, 8);
    ctx.drawImage(image, sx, 0, Math.min(80,image.width), image.height, x, y, 80, 80);
    ctx.restore();
  }

  function choices(state) {
    messageBox();
    const command = state.mode === "command";
    if (command) {
      const player = state.view.player;
      const prompt = formatMessage(ko.battle.prompt, player.members[player.active].name);
      const split = prompt.lastIndexOf(" 무엇을");
      text(ctx, prompt.slice(0, split), 16, 152, 100);
      text(ctx, prompt.slice(split + 1), 16, 168, 100);
      windowBox(ctx, 119, 144, 137, 48);
    }
    for (const [i, option] of state.choices.entries()) {
      const {x,y,title,subtitle,disabled} = option;
      if (state.selected === i) {
        const cy = y + (command ? 5 : 6);
        for (let row = 0; row < 9; row++) rect(ctx, "#31313a", x+2, cy+row, 6-Math.abs(4-row), 1);
      }
      if (disabled) ctx.globalAlpha = .48;
      const draw = textWidth(title, "koLarge") <= option.width - 11 ? large : text;
      draw(ctx, title, x + 9, y + 1, option.width - 10);
      if (subtitle) text(ctx, subtitle, x + 12, y + 17, option.width - 13);
      ctx.globalAlpha = 1;
    }
  }

  return function render(state, now) {
    if (["field","challenge","transition"].includes(state.mode)) return field(state, now);
    ctx.drawImage(arena, 0, 0);
    const intro = state.mode === "intro";
    const sending = state.event?.opening;
    const defeated = state.mode === "result" && state.view.result === "win" && state.dialogue.page === 1;
    const offset = intro ? Math.max(0, 120 - Math.floor((now-state.startedAt)/3)) : 0;
    if (intro || defeated) {
      if (graphics["trainer.front"]) ctx.drawImage(graphics["trainer.front"], 152+offset, 5);
      else ctx.drawImage(sprites.walker("youngster","down",0), 176, 46);
    } else {
      creature("rival", state, now);
      health("rival", state, now);
    }
    if (intro || sending) {
      const back = graphics["trainer.back"];
      if (back) ctx.drawImage(back, sending && back.width === 160 ? 80 : 0,0,80,80,24-offset,64,80,80);
      else ctx.drawImage(sprites.walker("player","up",0), 48, 100);
    } else {
      creature("player", state, now);
      health("player", state, now);
    }
    if (state.choices.length) choices(state);
    else if (state.dialogue) dialogue(state, now);
  };
}
