// "Wear my face": a photo of the child's face goes into the hood of the onesie character.
// Everything happens on this device: the photo is read from the camera or the photo library, the face is found
// with the body model the game already ships (nose, eyes, ears), cut into an oval, and kept in localStorage.
// Nothing is uploaded, and "Remove photo" deletes it.
const KEY = 'bd2_face';
export const TILE_W = 240, TILE_H = 300;   // the stored face oval

let img = null, loaded = false;
export function faceImage() {
  if (loaded) return img;
  loaded = true;
  try { const d = localStorage.getItem(KEY); if (d) { img = new Image(); img.src = d; } } catch (e) { img = null; }
  return img;
}
export const hasFace = () => { const i = faceImage(); return !!(i && i.complete && i.naturalWidth); };
export function clearFace() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } img = null; loaded = true; }

// open the camera (front = selfie, back = someone else takes it) or the photo library; resolves to a bitmap or null
export function pickPhoto(facing = 'user') {
  return new Promise(resolve => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    if (facing) inp.setAttribute('capture', facing);   // 'user' | 'environment'; ignored where not supported
    inp.style.display = 'none'; document.body.appendChild(inp);
    let done = false; const end = v => { if (done) return; done = true; inp.remove(); resolve(v); };
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return end(null);
      try { end(await createImageBitmap(f, { imageOrientation: 'from-image' })); }
      catch (e) { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { end(im); URL.revokeObjectURL(u); }; im.onerror = () => end(null); im.src = u; }
    };
    window.addEventListener('focus', () => setTimeout(() => { if (!inp.files || !inp.files.length) end(null); }, 1500), { once: true });
    inp.click();
  });
}

// find the face box in a still photo: {cx, cy, w, h, rot} in photo pixels. Uses the pose model (IMAGE mode)
// that ships with the game; falls back to a centred guess the grown-up can nudge.
let still = null, vis = null;
const VENDOR = new URL('../../vendor/', import.meta.url).href;
export async function findFace(bmp) {
  let vision, files; const modelUrl = VENDOR + 'models/pose_landmarker_full.task';
  try { if (!vis) { const v = await import(VENDOR + 'mediapipe/vision_bundle.mjs'); vis = { v, f: await v.FilesetResolver.forVisionTasks(VENDOR + 'mediapipe/wasm') }; } vision = vis.v; files = vis.f; } catch (e) { console.warn('vision not loaded', e); }
  const W = bmp.width, H = bmp.height;
  const guess = { cx: W / 2, cy: H * 0.42, w: Math.min(W, H) * 0.5, h: Math.min(W, H) * 0.62, rot: 0, auto: false };
  if (!vision || !files) return guess;
  try {
    if (!still) still = await vision.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: modelUrl, delegate: 'CPU' }, runningMode: 'IMAGE', numPoses: 1, minPoseDetectionConfidence: 0.3 });
    const r = still.detect(bmp), lm = r && r.landmarks && r.landmarks[0];
    if (!lm) return guess;
    const P = i => [lm[i].x * W, lm[i].y * H];
    const eL = P(2), eR = P(5), nose = P(0), mL = P(9), mR = P(10), aL = P(7), aR = P(8);
    const eyeD = Math.hypot(eR[0] - eL[0], eR[1] - eL[1]), earD = Math.hypot(aR[0] - aL[0], aR[1] - aL[1]);
    const w = Math.max(eyeD * 2.5, earD * 1.05); if (!(w > 20)) return guess;
    let rot = Math.atan2(eR[1] - eL[1], eR[0] - eL[0]); if (Math.abs(rot) > Math.PI / 2) rot += rot > 0 ? -Math.PI : Math.PI;
    const ex = (eL[0] + eR[0]) / 2, ey = (eL[1] + eR[1]) / 2, my = (mL[1] + mR[1]) / 2;
    return { cx: (ex + nose[0]) / 2, cy: ey + (my - ey) * 0.45, w, h: w * 1.28, rot, auto: true };
  } catch (e) { console.warn('face find failed', e); return guess; }
}

// cut the face oval out of the photo, upright, with a soft edge
export function cutFace(bmp, box, zoom = 1, dx = 0, dy = 0) {
  const c = document.createElement('canvas'); c.width = TILE_W; c.height = TILE_H; const g = c.getContext('2d');
  const s = TILE_W / (box.w * zoom);
  g.save(); g.beginPath(); g.ellipse(TILE_W / 2, TILE_H / 2, TILE_W / 2 - 1, TILE_H / 2 - 1, 0, 0, Math.PI * 2); g.clip();
  g.translate(TILE_W / 2, TILE_H / 2); g.rotate(-box.rot); g.scale(s, s);
  g.drawImage(bmp, -(box.cx + dx * box.w), -(box.cy + dy * box.w));
  g.restore();
  // soft edge so the hood rim blends into the skin
  const fx = document.createElement('canvas'); fx.width = TILE_W; fx.height = TILE_H; const f = fx.getContext('2d');
  const gr = f.createRadialGradient(TILE_W / 2, TILE_H / 2, TILE_W * 0.36, TILE_W / 2, TILE_H / 2, TILE_W * 0.5);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  f.setTransform(1, 0, 0, TILE_H / TILE_W, 0, 0); f.fillStyle = gr; f.fillRect(0, 0, TILE_W, TILE_W);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(fx, 0, 0);
  return c;
}
export function saveFace(canvas) {
  // png keeps the soft edge; a 240x300 face is well under 200 KB
  const p = canvas.toDataURL('image/png');
  try { localStorage.setItem(KEY, p); } catch (e) { return false; }
  img = new Image(); img.src = p; loaded = true; return true;
}

// draw one costume frame with the face: the face goes BEHIND the frame, inside the hood opening
// (the frame's opening is transparent), so the hood rim sits on top of the face edge like real fabric.
// a = the frame's opening {cx, cy, rx, ry} in frame pixels.
export function drawCostume(g, frame, a, x, y, w, h, face = faceImage()) {
  const k = w / frame.naturalWidth;
  if (a && face && face.complete && face.naturalWidth) {
    const rx = a.rx * k * 1.08, ry = a.ry * k * 1.08;
    g.drawImage(face, x + a.cx * k - rx, y + a.cy * k - ry, rx * 2, ry * 2);
  } else if (a) {   // no photo: a friendly plain face so the costume never shows a hole
    const cx = x + a.cx * k, cy = y + a.cy * k, rx = a.rx * k, ry = a.ry * k;
    g.fillStyle = '#ffd9b8'; g.beginPath(); g.ellipse(cx, cy, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3b2a4a'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * rx * 0.36, cy - ry * 0.1, rx * 0.09, ry * 0.12, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#3b2a4a'; g.lineWidth = Math.max(2, rx * 0.07); g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy + ry * 0.18, rx * 0.32, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    g.fillStyle = 'rgba(255,120,140,0.35)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * rx * 0.58, cy + ry * 0.15, rx * 0.16, ry * 0.1, 0, 0, Math.PI * 2); g.fill(); }
  }
  g.drawImage(frame, x, y, w, h);
}

// the costume frames (onesie with a face opening) and where the opening is in each frame
const COST = { meta: null, sheets: {} };
const CBASE = new URL('../../assets/characters/bunny/anim/onesie/', import.meta.url).href;
export function loadCostume() {
  if (COST.meta) return COST;
  COST.meta = {};
  fetch(CBASE + 'meta.json').then(r => r.ok ? r.json() : {}).then(m => {
    COST.meta = m;
    for (const k of Object.keys(m)) COST.sheets[k] = Array.from({ length: 10 }, (_, i) => { const im = new Image(); im.src = CBASE + k + '/' + i + '.webp'; return im; });
  }).catch(() => {});
  return COST;
}
export const costumeHas = sheet => !!(COST.sheets[sheet] && COST.meta[sheet]);
