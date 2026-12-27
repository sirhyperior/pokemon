import baseLoops from "./loops.json" with { type: "json" };

// The local cartridge mix measured -14.3 dBFS RMS over the comparison.
export function mixLevel(sample) {
  const scaled = sample * 2.16;
  const peak = Math.abs(scaled);
  if (peak <= .84) return scaled;
  return Math.sign(scaled) * (.84 + .15 * Math.tanh((peak - .84) / .15));
}

export function createAudio(clips, extraLoops) {
  const loops = { ...baseLoops, ...extraLoops };
  let context, master, music, alarm;
  let warning = false;
  let scene = "route";
  let muted = false;
  let generation = 0;
  const buffers = new Map();
  const loopedEffects = new Map();
  function stopEffect(id) {
    loopedEffects.get(id)?.stop();
    loopedEffects.delete(id);
  }

  function load(id) {
    if (!buffers.has(id)) {
      buffers.set(id, fetch(clips[id]).then(response => response.arrayBuffer())
        .then(bytes => context.decodeAudioData(bytes)).catch(() => null));
    }
    return buffers.get(id);
  }

  async function play(id, background = false, { pan = 0, rate = 1, gain = 1, loop = false } = {}) {
    if (!context || !clips[id]) return;
    const ticket = generation;
    if (loop) loopedEffects.set(id, null);
    const buffer = await load(id);
    if (!buffer || generation !== ticket) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const volume = context.createGain();
    volume.gain.value = background ? (id === "battle" ? .66 : .34) : .39 * gain;
    source.playbackRate.value = rate;
    source.connect(volume);
    if (pan && context.createStereoPanner) {
      const stereo = context.createStereoPanner();
      stereo.pan.value = pan / 256;
      volume.connect(stereo).connect(master);
    } else volume.connect(master);
    if (id === "alarm") {
      if (!warning || alarm) return;
      alarm = source;
      source.loop = true;
    }
    if (background) {
      music = source;
      source.loop = true;
      source.loopStart = loops[id] < buffer.duration ? loops[id] : 0;
    }
    if (loop) {
      if (!loopedEffects.has(id)) return;
      source.loop = true;
      loopedEffects.set(id, source);
    }
    source.start();
  }

  return {
    unlock() {
      if (!context && window.AudioContext) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = muted ? 0 : 1;
        // Apply the gain and a soft ceiling together. Preserve digital silence.
        const output = context.createWaveShaper();
        output.curve = Float32Array.from({ length: 8193 }, (_, i) => mixLevel(i / 4096 - 1));
        master.connect(output).connect(context.destination);
        if (clips.battle) void load("battle");
        void play(scene, true);
      }
      if (context?.state === "suspended") void context.resume().catch(() => {});
    },
    scene(next) {
      if (next === scene) return;
      generation++;
      music?.stop();
      music = null;
      alarm?.stop();
      alarm = null;
      warning = false;
      scene = next;
      if (context && ["battle", "elite", "champion"].includes(scene)) {
        for (const key of Object.keys(clips)) if (!Object.hasOwn(loops, key)) void load(key);
      }
      void play(scene, true);
    },
    mute(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 1;
    },
    lowHp(enabled) {
      if (enabled === warning) return;
      warning = enabled;
      if (enabled) void play("alarm", false, { gain: .4 });
      else {
        alarm?.stop();
        alarm = null;
      }
    },
    stopEffect,
    cue(id, options) {
      if (!muted) void play(id, false, options);
    },
  };
}
