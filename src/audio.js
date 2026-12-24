import loops from "./loops.json" with { type: "json" };

export function createAudio(clips) {
  let context, master, music;
  let scene = "route";
  let muted = false;
  let generation = 0;
  const buffers = new Map();

  function load(id) {
    if (!buffers.has(id)) {
      buffers.set(id, fetch(clips[id]).then(response => response.arrayBuffer())
        .then(bytes => context.decodeAudioData(bytes)).catch(() => null));
    }
    return buffers.get(id);
  }

  async function play(id, background = false) {
    if (!context || !clips[id]) return;
    const ticket = generation;
    const buffer = await load(id);
    if (!buffer || generation !== ticket) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const volume = context.createGain();
    volume.gain.value = background ? .34 : .45;
    source.connect(volume).connect(master);
    if (background) {
      music = source;
      source.loop = true;
      source.loopStart = loops[id] < buffer.duration ? loops[id] : 0;
    }
    source.start();
  }

  return {
    unlock() {
      if (!context && window.AudioContext) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = muted ? 0 : 1;
        master.connect(context.destination);
        void play(scene, true);
      }
      if (context?.state === "suspended") void context.resume().catch(() => {});
    },
    scene(next) {
      if (next === scene) return;
      generation++;
      music?.stop();
      music = null;
      scene = next;
      void play(scene, true);
    },
    mute(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 1;
    },
    cue(id) {
      if (!muted) void play(id);
    },
  };
}
