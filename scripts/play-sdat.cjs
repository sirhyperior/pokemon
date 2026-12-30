// Local batch adapter for OptimePlayer (040549d). Takes an extracted SDAT only.
const fs = require("node:fs");

const player = fs.readFileSync(".tools/optime/OptimePlayer/OptimePlayer.js","utf8").replace("case 0xE0:", "case 0xE3: this.readPcInc(2); break; case 0xE0:");
const {Sdat,Controller,WavEncoder} = new Function("console", player + "\n;return {Sdat,Controller,WavEncoder}")({log(){},warn(){},error: console.error});
const [sdat] = Sdat.loadAllFromDataView(new DataView(fs.readFileSync(".tools/pl.sdat").buffer));
const rate = 32768;
for(const name of process.argv.slice(2)) {
  const id = sdat.sseqNameIdDict.get(name);
  if (!id) throw Error(name);
  const playback = new Controller(rate, sdat, id);
  const output = new WavEncoder(rate,16);
  const fx = name.startsWith('SEQ_SE_');
  const seconds = name === "SEQ_SE_DP_W089" ? 8 : fx ? 3 : 240;
  let end = rate * seconds, clock = 0, peak = 0;
  const loops = [];
  for(let i=0;i<end;i++) {
    clock += 33513982;
    while(clock >= 64*2728*rate) {
      clock -= 64*2728*rate;
      playback.tick();
      if (playback.jumps) {
        playback.jumps = 0;
        if(!loops.length || i-loops.at(-1)>rate) loops.push(i);
        if (loops.length===2) end = i;
      }
      if (playback.fadingStart) end = Math.min(end,i+rate/2);
    }
    let l=0,r=0;
    for(const channel of playback.synthesizers) {
      channel.nextSample();
      l+=channel.valL; r+=channel.valR;
    }
    peak = Math.max(peak,Math.abs(l),Math.abs(r));
    output.addSample(l*.18,r*.18);
  }
  console.log(name, peak, loops, output.recordBufferAt/4/rate);
  if(!peak) throw Error('Silent sequence');
  fs.writeFileSync('.tools/'+name+'.wav',output.encode());
  fs.writeFileSync('.tools/'+name+'.json',JSON.stringify(loops));
}


