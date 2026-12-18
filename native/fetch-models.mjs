// Put the MediaPipe pose models INSIDE the app (www/vendor/models), so body tracking works with no internet.
// The game looks there first and only falls back to Google's server when the files are missing.
import fs from 'node:fs';
const dir = new URL(process.argv[2] ? process.argv[2] + '/' : './www/vendor/models/', 'file://' + process.cwd() + '/').pathname; fs.mkdirSync(dir, { recursive: true });
for (const k of ['lite', 'full']) {
  const f = dir + `pose_landmarker_${k}.task`; if (fs.existsSync(f) && fs.statSync(f).size > 1e6) { console.log('have', f); continue; }
  const r = await fetch(`https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${k}/float16/1/pose_landmarker_${k}.task`);
  if (!r.ok) throw new Error('download failed: ' + r.status);
  fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); console.log('saved', f, fs.statSync(f).size);
}
