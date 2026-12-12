// Keep independently decodable groups so trimming never starts mid-frame.
importScripts('/muxer.js');
let reader, encoder, timer, canvas, context, start;
let ending = false;
let groups = [];
let frameCount = 0;
let lastKey = -Infinity;
let bytes = 0;
const maxBytes = 96 * 1024 * 1024;

function fail() {
  clearInterval(timer);
  ending = true;
  postMessage({ error: 'Video encoding failed. Try a smaller tab or import a WebM.' });
}

function output(chunk) {
  if (chunk.type === 'key') groups.push([]);
  groups.at(-1).push(chunk);
  bytes += chunk.byteLength;
  while (groups.length > 1 && (groups[0][0].timestamp < chunk.timestamp - 60000000 || bytes > maxBytes)) {
    for (const old of groups.shift()) bytes -= old.byteLength;
  }
}

function encode() {
  if (ending || encoder.encodeQueueSize > 4) return;
  const timestamp = Math.round((performance.now() - start) * 1000);
  const keyFrame = timestamp - lastKey >= 1000000;
  if (keyFrame) lastKey = timestamp;
  const frame = new VideoFrame(canvas, { timestamp, duration: 83333 });
  try { encoder.encode(frame, { keyFrame }); } finally { frame.close(); }
  if (frameCount++ % 12 === 0) postMessage({ seconds: Math.floor(timestamp / 1000000) });
}

async function consume(stream) {
  reader = stream.getReader();
  while (!ending) {
    const { value: frame, done } = await reader.read();
    if (done) return finish();
    try {
      if (!canvas) {
        const scale = Math.min(1, 1440 / frame.displayWidth, 900 / frame.displayHeight);
        const width = 2 * Math.ceil(frame.displayWidth * scale / 2);
        const height = 2 * Math.ceil(frame.displayHeight * scale / 2);
        canvas = new OffscreenCanvas(width, height);
        context = canvas.getContext('2d', { alpha: false });
        encoder = new VideoEncoder({ output, error: fail });
        encoder.configure({ codec: 'vp8', width, height, bitrate: 2200000, framerate: 12, latencyMode: 'realtime' });
        start = performance.now();
      }
      context.drawImage(frame, 0, 0, canvas.width, canvas.height);
      if (!timer) {
        encode();
        timer = setInterval(encode, 1000 / 12);
      }
    } finally { frame.close(); }
  }
}

async function finish() {
  if (ending) return;
  ending = true;
  clearInterval(timer);
  if (!encoder) return fail();
  await encoder.flush();
  encoder.close();
  const target = new WebMMuxer.ArrayBufferTarget();
  const mux = new WebMMuxer.Muxer({
    target, video: { codec: 'V_VP8', width: canvas.width, height: canvas.height, frameRate: 12 }
  });
  const zero = groups[0][0].timestamp;
  for (const group of groups) {
    for (const chunk of group) mux.addVideoChunk(chunk, undefined, chunk.timestamp - zero);
  }
  mux.finalize();
  postMessage({ buffer: target.buffer }, [target.buffer]);
}
onmessage = event => {
  const task = event.data === 'stop' ? finish() : consume(event.data);
  task.catch(fail);
};