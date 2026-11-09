#!/usr/bin/env node
/**
 * Copies the human-voice runtime from node_modules into public/ so the web app
 * serves it itself (no CDN, and Metro never has to bundle it):
 *   public/kokoro/kokoro.web.js   the prebuilt kokoro-js browser build (pinned version)
 *   public/ort/*                  the onnxruntime wasm files that library needs
 * Runs after `npm install` (postinstall) and with `npm run copy:voice`.
 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const nm = path.join(root, 'node_modules');

function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

const lib = path.join(nm, 'kokoro-js', 'dist', 'kokoro.web.js');
const ortDir = path.join(nm, 'onnxruntime-web', 'dist');
if (!fs.existsSync(lib) || !fs.existsSync(ortDir)) {
  console.log('kokoro-js is not installed; skipping the human-voice assets');
  process.exit(0);
}
copy(lib, path.join(root, 'public', 'kokoro', 'kokoro.web.js'));
for (const f of fs.readdirSync(ortDir)) {
  // The browser build of kokoro-js uses the "jsep" variant of the wasm runtime.
  if (/^ort-wasm-simd-threaded\.jsep\.(wasm|mjs)$/.test(f)) copy(path.join(ortDir, f), path.join(root, 'public', 'ort', f));
}
console.log('Copied the human-voice assets to public/kokoro and public/ort');
