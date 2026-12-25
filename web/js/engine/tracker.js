// The scanner: opens the phone camera, runs MediaPipe Pose Landmarker on the device (33 points per person, up to
// 4 people), and hands out frames { ts, w, h, aspect, people:[ [ {x,y,v} ×33 ], ... ], ms, model }.
// The camera picture never leaves the device: only these point lists are used (and sent to a TV if one is linked).
// Camera + model choices are the ones proven on the family's iPhone in the first web game.
const VENDOR = new URL('../../vendor/', import.meta.url).href;
const LOCAL = k => VENDOR + `models/pose_landmarker_${k}.task`;
const REMOTE = k => `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${k}/float16/1/pose_landmarker_${k}.task`;
// Models inside the app come first, so tracking starts with no internet and no request to anyone ("full" is bundled).
// only = true: this kind or nothing (used when stepping down to the lighter model on a slow phone).
// The light model comes first even when it has to be downloaded: on a phone the full model can take longer than a frame,
// and that makes the whole game stutter. The full model inside the app is the fallback when there is no internet.
const MODEL_TRIES = (kind, only) => { const other = kind === 'lite' ? 'full' : 'lite'; return only ? [[kind, LOCAL(kind)], [kind, REMOTE(kind)]] : [[kind, LOCAL(kind)], [kind, REMOTE(kind)], [other, LOCAL(other)], [other, REMOTE(other)]]; };
const RES = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };

export class Tracker {
  constructor(video) {
    this.video = video; this.stream = null; this.landmarker = null; this.model = ''; this.on = false; this.maxPeople = 4;
    this.cam = { label: '', w: 0, h: 0, zoom: null, zoomMin: null, how: '', facing: '' };
    this.ms = []; this.n = 0; this.listeners = []; this.fpsT = []; this.lastFull = 0; this.startedAt = 0; this.busy = false; this.error = null;
  }
  onFrame(fn) { this.listeners.push(fn); }
  fps() { const t = performance.now(); this.fpsT = this.fpsT.filter(x => t - x < 1000); return this.fpsT.length; }
  medianMs() { if (!this.ms.length) return 0; const s = [...this.ms].sort((a, b) => a - b); return s[s.length >> 1]; }

  stopStream() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); this.stream = null; }
  stop() { this.on = false; clearTimeout(this.timer); this.stopStream(); }

  // which lens: back ultra-wide (0.5x) by default, back normal, or front
  async openCamera(want = 'wide') {
    this.stopStream();
    const gum = video => navigator.mediaDevices.getUserMedia({ video, audio: false });
    const facing = want === 'front' ? 'user' : 'environment';
    try { this.stream = await gum(Object.assign({ facingMode: { ideal: facing } }, RES)); }
    catch (e) { this.stream = await gum({ facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }); }
    this.cam.how = facing;
    if (want === 'wide' && navigator.mediaDevices.enumerateDevices) {
      try {
        const devs = await navigator.mediaDevices.enumerateDevices();
        const back = devs.filter(d => d.kind === 'videoinput' && !/front|user|facetime/i.test(d.label));
        const pick = back.find(d => /ultra/i.test(d.label)) || back.find(d => /dual wide|triple/i.test(d.label)) || null;
        const cur = this.stream.getVideoTracks()[0].getSettings().deviceId;
        if (pick && pick.deviceId && pick.deviceId !== cur) {
          this.stopStream();
          try { this.stream = await gum(Object.assign({ deviceId: { exact: pick.deviceId } }, RES)); this.cam.how = 'lens: ' + pick.label; }
          catch (e) { this.stream = await gum(Object.assign({ facingMode: { ideal: facing } }, RES)); this.cam.how = facing + ' (ultra-wide refused)'; }
        } else if (pick) this.cam.how = 'lens: ' + pick.label;
      } catch (e) { console.warn('device list failed', e); }
    }
    const tr = this.stream.getVideoTracks()[0];
    this.cam.zoom = this.cam.zoomMin = null;
    try {   // zoom all the way out where the browser lets us (0.5x on lenses that report it)
      const caps = tr.getCapabilities ? tr.getCapabilities() : {};
      if (caps.zoom && want !== 'front') {
        this.cam.zoomMin = caps.zoom.min;
        const z = want === 'wide' ? caps.zoom.min : Math.max(caps.zoom.min, Math.min(1, caps.zoom.max));
        await tr.applyConstraints({ advanced: [{ zoom: z }] });
      }
    } catch (e) { console.warn('zoom not applied', e); }
    const st = tr.getSettings ? tr.getSettings() : {};
    this.cam.label = tr.label || ''; this.cam.facing = st.facingMode || facing; if (st.zoom != null) this.cam.zoom = st.zoom;
    const v = this.video; v.srcObject = this.stream; v.muted = true; v.playsInline = true;
    await v.play().catch(() => {});
    await new Promise(r => { if (v.videoWidth) r(); else { v.onloadedmetadata = r; setTimeout(r, 1500); } });
    this.cam.w = v.videoWidth || st.width || 1280; this.cam.h = v.videoHeight || st.height || 720;
  }

  async loadModel(kind = 'lite', only = false) {
    if (!this.vision) {
      this.vision = await import(VENDOR + 'mediapipe/vision_bundle.mjs');
      this.files = await this.vision.FilesetResolver.forVisionTasks(VENDOR + 'mediapipe/wasm');
    }
    const opts = (url, d) => ({ baseOptions: { modelAssetPath: url, delegate: d }, runningMode: 'VIDEO', numPoses: this.maxPeople, outputSegmentationMasks: !!this.wantMask,
      minPoseDetectionConfidence: 0.4, minPosePresenceConfidence: 0.4, minTrackingConfidence: 0.4 });
    let lmk = null;
    outer: for (const [k, url] of MODEL_TRIES(kind, only)) for (const d of ['GPU', 'CPU']) {
      try { lmk = await this.vision.PoseLandmarker.createFromOptions(this.files, opts(url, d)); this.model = k + '/' + d; break outer; }
      catch (e) { console.warn('pose model failed', k, d, url, e && e.message); }
    }
    if (!lmk) throw new Error('pose model failed');
    const old = this.landmarker; this.landmarker = lmk; this.ms = []; this.n = 0;
    if (old) try { old.close(); } catch (e) { /* ignore */ }
  }

  async start(want = 'wide') {
    this.error = null;
    try { await this.openCamera(want); await this.loadModel('lite'); }
    catch (e) { this.error = e; this.stop(); throw e; }
    this.on = true; this.startedAt = performance.now(); this.lastFull = 0;
    this.loop();
  }

  // pose runs on its own timer (~30 fps), separate from the 60 fps drawing loop
  loop() {
    if (!this.on) return;
    const t0 = performance.now(), v = this.video;
    if (this.landmarker && v.readyState >= 2) {
      if (this.n % 45 === 0) this.dark = this.light(v) < 55;                // look at the room's light every second and a half
      let res = null; try { res = this.landmarker.detectForVideo(this.dark ? this.boost(v) : v, t0); } catch (e) { /* one bad frame */ }
      const took = performance.now() - t0;
      if (++this.n > 10) { this.ms.push(took); if (this.ms.length > 60) this.ms.shift(); }
      const people = (res && res.landmarks ? res.landmarks : []).map(l => l.map(p => ({ x: p.x, y: p.y, v: p.visibility ?? 1 })));
      this.fpsT.push(t0);
      const frame = { ts: t0, w: this.cam.w, h: this.cam.h, aspect: this.cam.w / this.cam.h, people, ms: took, model: this.model };
      // the person's outline (Phone mode's costume): copied out, then the model's own copy is released
      if (res && res.segmentationMasks && res.segmentationMasks.length) {
        try { const m = res.segmentationMasks[0]; frame.mask = { w: m.width, h: m.height, data: m.getAsFloat32Array().slice() }; } catch (e) { /* no mask this frame */ }
        for (const m of res.segmentationMasks) try { m.close(); } catch (e) { /* ignore */ }
      }
      if (people.some(fullBody)) this.lastFull = t0;
      for (const fn of this.listeners) fn(frame);
      // model switching: "full" sees small, far bodies better; fall back to "lite" if this phone is too slow for it
      if (!this.busy) {
        if (this.model.startsWith('lite') && !this.lastFull && t0 - this.startedAt > 6000 && !this.triedFull) { this.triedFull = true; this.swap('full'); }
        else if (this.model.startsWith('full') && this.ms.length >= 40 && this.medianMs() > 45 && !this.noLite) this.swap('lite', true);
      }
    }
    // Body tracking shares one thread with drawing and sound. It never takes more than half of it: after a slow look
    // it waits at least as long as the look took, so the game stays smooth and tracking simply runs a little less often.
    const took = performance.now() - t0;
    this.timer = setTimeout(() => this.loop(), Math.max(10, 1000 / 30 - took, took));
  }
  swap(kind, only) { this.busy = true; this.loadModel(kind, only).catch(() => { if (only) this.noLite = true; }).finally(() => { this.busy = false; }); }
  // average brightness of a frame, 0-255 (from a tiny copy: cheap)
  light(src) {
    try { const c = this.lc || (this.lc = Object.assign(document.createElement('canvas'), { width: 32, height: 18 })), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(src, 0, 0, 32, 18); const d = g.getImageData(0, 0, 32, 18).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; return s / (d.length / 4);
    } catch (e) { return 255; }
  }
  // a dim room: hand the pose model a brightened copy of the frame (the Gym Form Coach lifts dark video the same way).
  // The copy lives only in memory for this one frame. Where the browser cannot brighten a canvas, the frame is used as it is.
  boost(src) {
    try { const w = Math.min(512, src.videoWidth || src.width), h = Math.round(w * (src.videoHeight || src.height) / (src.videoWidth || src.width));
      const c = this.bc || (this.bc = document.createElement('canvas')); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const g = c.getContext('2d'); if (!('filter' in g)) return src; g.filter = 'brightness(1.9) contrast(0.92)'; g.drawImage(src, 0, 0, w, h); return c;
    } catch (e) { return src; }
  }
}

// Inside the iPhone / Android app the camera and the body tracking are the phone's own (outside this page): the app
// opens the camera, finds the body points and hands them over as numbers. Same frames, same 33-point layout as above.
// The camera picture stays inside the app on the device; the page only gets a small preview for the grown-up's aiming view.
export class NativeTracker {
  constructor() {
    this.native = true; this.on = false; this.maxPeople = 4; this.model = 'native'; this.dark = false; this.preview = null; this.pvT = 0;
    this.cam = { label: '', w: 0, h: 0, zoom: null, zoomMin: null, how: '', facing: '' };
    this.ms = []; this.listeners = []; this.fpsT = []; this.error = null;
  }
  onFrame(fn) { this.listeners.push(fn); }
  fps() { const t = performance.now(); this.fpsT = this.fpsT.filter(x => t - x < 1000); return this.fpsT.length; }
  medianMs() { if (!this.ms.length) return 0; const s = [...this.ms].sort((a, b) => a - b); return s[s.length >> 1]; }
  post(m) {
    try { window.webkit.messageHandlers.bd.postMessage(m); return true; } catch (e) { /* not the iPhone app */ }
    try { const P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.BDCamera; if (P) { P.post({ msg: JSON.stringify(m) }); return true; } } catch (e) { /* not the Android app */ }
    return false;
  }
  openCamera(want = 'wide') {
    return new Promise((res, rej) => {
      const to = setTimeout(() => rej(new Error('camera timeout')), 20000);
      window.__bdCamReady = (ok, info) => { clearTimeout(to); if (ok) { Object.assign(this.cam, info || {}); if (info && info.model) this.model = info.model; res(); } else rej(new Error((info && info.error) || 'camera failed')); };
      window.__bdPose = m => { const L = Array.isArray(m) ? m : [m]; this.sync(L[L.length - 1]); for (const x of L) this.pose(x); };
      window.__bdPreview = src => { const im = new Image(); im.onload = () => { this.preview = im; }; im.src = src; };
      if (!this.post({ t: 'camStart', want, max: this.maxPeople })) { clearTimeout(to); rej(new Error('no native camera')); }
    });
  }
  async start(want = 'wide') {
    this.error = null;
    try { await this.openCamera(want); } catch (e) { this.error = e; this.stop(); throw e; }
    this.on = true;
  }
  stop() { this.on = false; this.preview = null; this.post({ t: 'camStop' }); }
  // camera time -> this page's clock. The newest frame of a delivery is the least late, so it sets the offset; the offset
  // follows slowly (a late delivery is not mistaken for a slow camera) and jumps only after a real pause.
  sync(m) {
    if (!m || m.t == null) return;
    const d = performance.now() - m.t;
    if (this.off == null || d < this.off || d - this.off > 400) this.off = d; else this.off += (d - this.off) * 0.01;
  }
  pose(m) {
    if (!this.on) return;
    if (m.m) this.model = m.m;
    const now = performance.now(), f = unpackFrame(m);
    // the camera's own time for this frame, moved onto this page's clock: even spacing, so speeds (jumps) come out right
    const t = (m.t != null && this.off != null) ? m.t + this.off : now;
    f.ts = t; f.w = this.cam.w; f.h = this.cam.h; f.model = this.model; if (m.d != null) this.dark = !!m.d;
    this.ms.push(m.ms || 0); if (this.ms.length > 60) this.ms.shift();
    this.fpsT.push(now);
    for (const fn of this.listeners) fn(f);
  }
  // auto framing: on during the scan only (zoom moves change body sizes, so a game never sees a zoom change)
  autoZoom(on) { if (on !== this.az) { this.az = on; this.post({ t: 'autoZoom', on }); } }
  // the scan screen's camera box: the app shows its live camera and body lines exactly there (page points)
  box(x, y, w, h, st) {
    const r = st.cv.getBoundingClientRect(), s = st.scale;
    const b = { x: Math.round(r.left + st.offX + x * s), y: Math.round(r.top + st.offY + y * s), w: Math.round(w * s), h: Math.round(h * s) };
    this.boxT = performance.now();
    const k = b.x + ',' + b.y + ',' + b.w + ',' + b.h;
    if (k !== this.boxK) { this.boxK = k; this.post(Object.assign({ t: 'camBox', show: true }, b)); }
    if (!this.boxTimer) this.boxTimer = setInterval(() => { if (this.boxK && performance.now() - this.boxT > 250) { this.boxK = null; this.post({ t: 'camBox', show: false }); } }, 120);
  }
  // the scan screen asks for the small aiming picture only while it is showing it
  picture() { const t = performance.now(); if (t - this.pvT > 250) { this.pvT = t; this.post({ t: 'camPreview' }); } return this.preview; }
}

export function fullBody(lm) {
  const v = i => (lm[i] ? (lm[i].v ?? 1) : 0);
  return v(11) > 0.35 && v(12) > 0.35 && v(23) > 0.35 && v(24) > 0.35 && (v(27) > 0.3 || v(28) > 0.3) && (v(0) > 0.3 || v(7) > 0.3 || v(8) > 0.3);
}

// compact wire format for the TV link: each person = 99 integers (x, y in 1/10000, visibility in 1/100)
export function packFrame(f) {
  return { t: 'p', ts: Math.round(f.ts), a: +f.aspect.toFixed(4), ms: Math.round(f.ms || 0), m: f.model,
    P: f.people.map(lm => { const o = new Array(99); for (let i = 0; i < 33; i++) { const p = lm[i]; o[i * 3] = Math.round(p.x * 10000); o[i * 3 + 1] = Math.round(p.y * 10000); o[i * 3 + 2] = Math.round((p.v ?? 1) * 100); } return o; }) };
}
export function unpackFrame(m) {
  return { ts: m.ts, aspect: m.a, w: 0, h: 0, ms: m.ms, model: m.m,
    people: m.P.map(o => { const lm = new Array(33); for (let i = 0; i < 33; i++) lm[i] = { x: o[i * 3] / 10000, y: o[i * 3 + 1] / 10000, v: o[i * 3 + 2] / 100 }; return lm; }) };
}
