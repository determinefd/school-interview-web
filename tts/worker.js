import { synthesize } from "./luroufan.js";
let chain = Promise.resolve(), skip = 0;   // 一次合成一句；停止後，還沒開始的就跳過
onmessage = ({ data: m }) => {
  if (m.stop) { skip = m.id; return; }
  chain = chain.then(async () => {
    if (m.id <= skip) return;
    try {
      const r = await synthesize(m.text, { voice: m.voice, speed: m.speed, pitch: m.pitch });
      if (m.warm) return postMessage({ id: m.id, warm: 1 });
      const pcm = new Float32Array(r.audio).buffer;
      postMessage({ id: m.id, i: m.i, pcm, rate: r.sampleRate }, [pcm]);
    } catch (e) { postMessage({ id: m.id, i: m.i, fail: 1 }); }
  });
};
