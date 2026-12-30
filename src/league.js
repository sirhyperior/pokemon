import { teams, trainer } from "./data.js";
import { ko } from "./korean.js";
import { frameAt } from "./battleTiming.js";
import { LIFTS, drawLeagueRoom, drawLift, drawVersus, vsLength } from "./leaguePresentation.js";
import battleAssets from "./battle-assets.json" with { type: "json" };
import { medicines, applyMedicine } from "./medicine.js";
import { advanceRoom, buy, canStep, installRoster, leaders, lobby, newRun, roomFor } from "./leagueData.js";
import { installTopStudent } from "./topStudent.js";
import { setupStudentDemo, prepareDemo } from "./studentDemo.js";

export function createLeague(assets, audio, state, hooks) {
  const { show, syncButtons, announce, stopWalking, useItem } = hooks;
  const { graphics, league } = assets;
  Object.assign(battleAssets.species, league.species);
  installRoster();
  if (document.body.hasAttribute("data-top-student")) installTopStudent();
  const demo = document.body.hasAttribute("data-demo");
  const preview = demo ? setupStudentDemo(graphics, audio, stopWalking) : null;
  const start = () => demo ? prepareDemo(newRun()) : newRun();
  let run = start();
  let room = lobby;
  let panel = null;
  let transit = null;
  const shopButton = document.querySelector("#shop");
  const bagButton = document.querySelector("#bag");
  const champion = () => run.round === leaders.length - 1;

  function refresh() {
    const field = state.mode === "field";
    const atStart = room === lobby;
    shopButton.hidden = !atStart;
    shopButton.disabled = !field || !!panel || !!transit;
    bagButton.disabled = (!field && state.mode !== "command") || !!panel || !!transit;
    if (demo) {
      document.querySelector("#roster").disabled = !!panel || !["field", "command", "moves", "party", "replace"].includes(state.mode);
      document.querySelector("#location").textContent = "사천왕 체험전";
      document.querySelector("#goal").textContent = field ? "전교 1등 앞에서 E를 눌러 도전하세요." : trainer.name;
      document.querySelector("#coins").textContent = state.view
        ? "상대 포켓몬  " + state.view.rival.members.filter(m => m.hp > 0).length + " / " + room.team.length
        : "첫 번째 방";
      return;
    }
    document.querySelector("#location").textContent = atStart ? "로비" : champion() ? "챔피언의 방" : "사천왕 " + (run.round + 1);
    document.querySelector("#coins").textContent = run.coins + "코인";
    document.querySelector("#goal").textContent = atStart ? "오른쪽 상점에서 준비하고 위쪽 문으로 가세요."
      : run.cleared ? champion() ? "전당등록을 축하합니다!" : "위쪽 문으로 나아가세요. 돌아갈 수 없습니다."
      : trainer.name + (field ? "에게 말을 걸어 승부하세요." : "  ·  " + (run.round + 1) + " / " + leaders.length);
  }

  function enter() {
    room = roomFor(run.round);
    const [x,y] = demo ? [room.position[0] - 1, room.position[1]] : room.spawn;
    // The lift arrival includes a step before control returns to the player.
    state.actor = { x, y, facing: demo ? "right" : "up", nextFrame: room === lobby ? 1 : 2 };
    state.nearTrainer = false;
    state.trainerFacing = demo ? "left" : "down";
    if (room === lobby) {
      Object.assign(trainer, { x: -1, y: -1 });
    } else {
      ko.trainerClass = champion() ? "챔피언" : "사천왕";
      ko.trainerName = room.name;
      Object.assign(trainer, {
        x: room.position[0], y: room.position[1], name: ko.trainerClass + " " + room.name,
        dialogue: room.dialogue, defeat: room.defeat,
      });
      teams.rival = room.team;
      graphics["trainer.front"] = graphics["portrait." + (room.portrait ?? room.stage)];
      graphics.sky = graphics["stage." + room.stage];
      for (const side of ["player", "rival"]) graphics["path." + side] = graphics["base." + room.stage + "." + side];
    }
    audio.scene(room === lobby ? "lobby" : "league");
    show("field");
    state.fadeIn = true;
    announce(document.querySelector("#goal").textContent);
  }

  function close() {
    panel = null;
    syncButtons();
    announce(state.mode === "field" ? document.querySelector("#goal").textContent : "행동을 선택하세요.");
  }

  function open(title, rows, cancel = close, index = 0, note = "") {
    stopWalking();
    panel = { title, rows, cancel, index, note };
    syncButtons();
    announce([title, rows[index].label, note || rows[index].help].join(" "));
  }

  function shop(index = 0, note = "") {
    if (room !== lobby || state.mode !== "field" || transit) return;
    open("프렌들리숍", Object.entries(medicines).map(([id, item], i) => ({
      label: item.name, right: item.price + "코인", icon: id,
      help: "가진 수 " + run.bag[id] + "개\n" + item.description.replace("\n", " "),
      choose: () => {
        const ok = buy(run, id);
        if (ok) audio.cue("purchase");
        shop(i, ok ? item.name + " 구입!  가진 수 " + run.bag[id] + "개" : "코인이 부족합니다!");
      },
    })), close, index, note);
  }

  function bag(index = 0, note = "") {
    if (!["field", "command"].includes(state.mode) || transit) return;
    open("가방", Object.entries(medicines).map(([id, item], i) => ({
      label: item.name, right: run.bag[id] + "개", icon: id, help: item.description,
      choose: () => {
        if (!run.bag[id]) return bag(i, "가진 도구가 없습니다.");
        const party = state.view?.player ?? run.party;
        open(item.name, party.members.map((member, j) => ({
          label: member.name, right: "HP " + member.hp + "/" + member.maxHp,
          help: "PP  " + member.moves.map(slot => slot.pp).join(" / "),
          choose: () => {
            const ok = state.view ? useItem(id, j) : applyMedicine(member, id);
            if (!ok) return bag(i, "사용해도 효과가 없습니다.");
            audio.cue("heal");
            run.bag[id]--;
            if (state.view) close();
            else bag(i, member.name + "에게 " + item.name + " 사용!");
          },
        })), () => bag(i));
      },
    })), close, index, note);
  }

  function next() {
    if (!advanceRoom(run)) return;
    stopWalking();
    panel = null;
    const last = document.querySelector("#game").getContext("2d").getImageData(0,0,256,192);
    transit = { start: performance.now(), id: run.round === 0 ? 0 : champion() ? 2 : 1, last };
    audio.scene("league");
    audio.cue("steps");
    syncButtons();
  }

  function interact(x, y, walking = false) {
    if (x === room.gate[0] && y === room.gate[1]) {
      stopWalking();
      if (room === lobby) {
        open("포켓몬리그", [
          { label: "도전한다", help: "이 문을 지나면 돌아올 수 없습니다.\n준비가 다 되었습니까?", choose: next },
          { label: "더 준비한다", help: "상점에서 도구를 살 수 있습니다.", choose: close },
        ]);
      } else if (!run.cleared) show("talk", "아직 문이 굳게 닫혀 있다.");
      else next();
      return true;
    }
    if (walking) return false;
    if (room === lobby && y === 2 && x >= 14 && x <= 20) {
      audio.cue("menu");
      shop();
    }
    else if (room === lobby && y === 2 && x <= 7) show("talk", "포켓몬은 모두 건강합니다!\n도구는 오른쪽 숍에 있어요.");
    else if (room === lobby && ((x === 6 && y === 9) || (x === 17 && y === 8))) {
      show("talk", x === 6 ? "사천왕에게 도전할 거니?\n도구는 넉넉히 챙겨 둬!" : "챔피언의 방까지 가 본 적 있어?");
    }
    else if (run.cleared && x === trainer.x && y === trainer.y) show("talk", room.defeat);
    else return false;
    stopWalking();
    return true;
  }

  function reset() {
    panel = null;
    run = start();
    enter();
  }

  function finish(view) {
    if (demo) {
      reset();
      show("talk", view.result === "win" ? "전교 1등에게 승리했다!\n다시 말을 걸면 재도전할 수 있다." : "포켓몬이 모두 회복되었다!\n다시 도전해 보자!");
      return;
    }
    if (view.result === "loss") {
      reset();
      show("talk", "다시 도전해 보자!\n포켓몬과 코인이 원래대로 돌아왔다.");
      return;
    }
    run.party = view.player;
    run.cleared = true;
    state.trainerFacing = "down";
    state.nearTrainer = false;
    audio.scene(champion() ? "hall" : "league");
    show("field");
    if (champion()) {
      const team = run.party.members.map(m => m.name).join("  ");
      open("전당등록", [{ label: "처음부터 다시 도전", help: "새 챔피언  " + ko.player + "\n" + team, choose: reset }], () => {});
      panel.winners = run.party.members;
    } else {
      const [x,y] = room.position;
      room.position = [state.actor.x === x + 1 && state.actor.y === y ? x - 1 : x + 1, y];
      trainer.x = room.position[0];
      audio.cue("door");
      show("talk", "다음 방으로 가는 문이 열렸다!");
    }
  }

  function handle(code, direction) {
    if (transit) {
      if (code === "KeyE") transit.start = -10000;
      return;
    }
    if (panel) {
      if (direction) {
        const delta = ["up", "left"].includes(direction) ? -1 : 1;
        point((panel.index + delta + panel.rows.length) % panel.rows.length);
      } else if (code === "KeyE") {
        audio.cue("confirm");
        panel.rows[panel.index].choose();
      } else if (code === "Escape") panel.cancel();
      return;
    }
    if (code === "KeyB" && !bagButton.disabled) {
      audio.cue("menu");
      bag();
    }
    if (code === "KeyQ" && !shopButton.disabled) {
      audio.cue("menu");
      shop();
    }
  }

  function point(index) {
    if (!panel || index === panel.index) return;
    audio.cue("cursor");
    panel.index = index;
    panel.note = "";
    const row = panel.rows[index];
    announce(row.label + " " + (row.right ?? "") + " " + row.help);
  }

  function draw(ctx, sprites, now) {
    if (transit) drawLift(ctx, graphics, transit, frameAt(now, transit.start));
    else drawLeagueRoom(ctx, graphics, sprites, room, state, now);
  }

  function tick(now) {
    preview?.(now);
    if (!transit) return;
    const age = frameAt(now, transit.start);
    const { frames, stop } = LIFTS[transit.id];
    if (age >= frames + 32) {
      audio.stopEffect("liftMotor");
      transit = null;
      enter();
    } else if (age >= stop+12 && !transit.stopped) {
      transit.stopped = true;
      audio.stopEffect("liftMotor");
      audio.cue("liftStop");
    } else if (age >= 104 && !transit.started && !transit.stopped) {
      transit.started = true;
      audio.cue("liftMotor", { loop: true });
    }
  }

  for (const [button, code] of [[bagButton, "KeyB"], [shopButton, "KeyQ"]]) {
    button.addEventListener("click", () => {
      audio.unlock();
      handle(code);
    });
  }
  return {
    get panel() { return panel; },
    get busy() { return !!panel || !!transit; },
    get party() { return run.party; },
    get battleTrack() { return champion() ? "champion" : "elite"; },
    get victoryTrack() { return champion() ? "champWin" : "eliteWin"; },
    get coins() { return run.coins; },
    enter, finish, refresh, interact, draw, handle, point, bag,
    canWalk: (x,y) => canStep(room, league.maps, x, y),
    tick,
    get transitionFrames() { return vsLength(room.stage); },
    challenge() { audio.scene(champion() ? "eyeChampion" : "eyeElite"); },
    cancel() { audio.scene("league"); },
    versus(ctx, f, print) { drawVersus(ctx, graphics, room.stage, f, room.name, print, room.portrait); },
  };
}
