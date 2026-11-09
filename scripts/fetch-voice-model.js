#!/usr/bin/env node
/**
 * Downloads the Kokoro model files from Hugging Face into public/kokoro-model so
 * the app can serve them itself (about 95 MB; run `npm run fetch:voice-model`).
 * The files are gitignored. If they are missing, the app falls back to
 * downloading from Hugging Face. Re-running skips files that are already complete.
 */
const fs = require('fs');
const path = require('path');

const REPO = 'onnx-community/Kokoro-82M-v1.0-ONNX';
// Keep in sync with MODEL_FILES in src/lib/kokoroVoices.ts (a unit test checks this).
const VOICES = ['af_heart', 'af_bella', 'af_nicole', 'af_sarah', 'bf_emma', 'am_michael', 'am_fenrir', 'am_puck', 'bm_george'];
const FILES = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx', ...VOICES.map((v) => `voices/${v}.bin`)];

async function run() {
  const out = path.join(__dirname, '..', 'public', 'kokoro-model');
  for (const file of FILES) {
    const dest = path.join(out, file);
    const url = `https://huggingface.co/${REPO}/resolve/main/${file}`;
    const head = await fetch(url, { method: 'HEAD', redirect: 'follow' });
    if (!head.ok) throw new Error(`${file}: HTTP ${head.status}`);
    const size = Number(head.headers.get('content-length'));
    if (fs.existsSync(dest) && fs.statSync(dest).size === size) {
      console.log('have', file);
      continue;
    }
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (size && buf.length !== size) throw new Error(`${file}: got ${buf.length} bytes, expected ${size}`);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
    console.log('saved', file, `(${(buf.length / 1e6).toFixed(1)} MB)`);
  }
  console.log('Done. The app will now serve the voice model itself.');
}

module.exports = { FILES };
if (require.main === module) run().catch((e) => { console.error(e.message); process.exit(1); });
