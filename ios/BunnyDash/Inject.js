// Bunny Dash iPhone app helper. Added to every page of the game by the app (never part of the website).
// It lets the phone remote-control the game when the game is shown on the TV, and sends a small camera picture back to the phone.
(function(){
  if (window.__bdApp) return; window.__bdApp = true;
  const post = m => { try { webkit.messageHandlers.bd.postMessage(m); } catch (e){} };
  const css = document.createElement('style');
  css.textContent =
    'html.bd-tv #btnTv,html.bd-tv #btnTvTop{display:none!important}' +              // no TV button on the TV itself
    'html.bd-tv #pip{opacity:0!important;pointer-events:none!important}' +           // the TV shows only the game (camera stays working)
    'html.bd-tv #rotate{display:none!important}';
  document.documentElement.appendChild(css);
  document.documentElement.classList.add('bd-app');

  // the game's 📺 buttons open the app's own TV help (AirPlay TV, or G-Guard / Google TV through the TV's browser)
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('#btnTv,#btnTvTop');
    if (b){ e.preventDefault(); e.stopImmediatePropagation(); post({t:'tvhelp'}); }
  }, true);

  // ---- taps from the phone's small TV picture (fx, fy are 0..1 of the game screen) ----
  let downEl = null;
  window.__bdTap = function(fx, fy, ph){
    const x = fx * innerWidth, y = fy * innerHeight;
    const el = document.elementFromPoint(x, y) || document.body;
    const o = {bubbles:true, cancelable:true, composed:true, clientX:x, clientY:y, screenX:x, screenY:y, pageX:x, pageY:y,
               pointerId:7, pointerType:'touch', isPrimary:true, button:0, buttons:ph === 'up' ? 0 : 1};
    if (ph === 'down'){ downEl = el; el.dispatchEvent(new PointerEvent('pointerdown', o)); }
    else if (ph === 'move'){ (downEl || el).dispatchEvent(new PointerEvent('pointermove', o)); }
    else {
      const t = downEl || el; t.dispatchEvent(new PointerEvent('pointerup', o));
      if (t === el || t.contains(el) || el.contains(t)) el.click();
      downEl = null;
    }
    return el.id || el.tagName;
  };
  const visible = el => { if (!el) return false; const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 &&
      r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight; };
  const tapEl = el => { const r = el.getBoundingClientRect(); const fx = (r.left + r.width / 2) / innerWidth, fy = (r.top + r.height / 2) / innerHeight;
    window.__bdTap(fx, fy, 'down'); window.__bdTap(fx, fy, 'up'); return el.id || 'button'; };
  window.__bdTapAtId = id => { const el = document.getElementById(id); return el && visible(el) ? tapEl(el) : 'missing ' + id; };
  const base = () => location.href.split('?')[0].split('#')[0].replace(/[^/]*$/, '');
  const page = () => /warmup\.html/.test(location.pathname) ? 'warmup' : 'game';

  // ---- big buttons on the phone ----
  window.__bdAction = function(a){
    if (window.__bd2Action) return window.__bd2Action(a);          // the new game (web/) answers the phone's buttons itself
    const first = ids => { for (const s of ids){ const el = s.startsWith('#') ? document.querySelector(s) : document.querySelector(s); if (visible(el)) return el; } return null; };
    if (a === 'play'){
      const go = [...document.querySelectorAll('body > div button.big.green')].find(visible);   // the LET'S PLAY! cover after the warm-up
      const el = go || first(['#btnGo', '#btnStart', '#btnBody', '#btnRetry']);
      return el ? tapEl(el) : 'nothing to press';
    }
    if (a === 'touch'){ const el = first(['#btnTouch']); return el ? tapEl(el) : 'nothing'; }
    if (a === 'did'){ const el = first(['#btnDid']); return el ? tapEl(el) : 'nothing'; }
    if (a === 'sound'){ const el = document.getElementById('btnMute'); if (el) el.click(); return 'sound'; }
    if (a === 'lang'){ const el = document.getElementById('btnLang'); if (el){ el.click(); return 'lang'; } return 'nothing'; }
    if (a === 'warm'){ location.href = base() + 'warmup.html' + location.search.replace(/[?&]go=body/, ''); return 'warm'; }
    if (a === 'home'){ location.href = base() + 'index.html?app=ios'; return 'home'; }
    if (a === 'gear'){
      const g = document.getElementById('btnGear'); if (!g) return 'no gear';
      const r = g.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const o = {bubbles:true, cancelable:true, clientX:x, clientY:y, pointerId:8, pointerType:'touch', isPrimary:true};
      g.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => g.dispatchEvent(new PointerEvent('pointerup', o)), 1300);
      if (page() === 'game') setTimeout(() => { try { window.__game.openParent(); } catch (e){} }, 1400);
      return 'gear';
    }
    return 'unknown';
  };

  // ---- TV mode: hide the small camera picture on the TV and send it to the phone instead ----
  let tvOn = false, camTimer = null;
  const cc = document.createElement('canvas');
  function camTick(){
    const v = document.getElementById('video') || document.getElementById('cam'), s = document.getElementById('skel');
    if (!v) return;
    const ar = v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 16 / 9, W = 360, H = Math.round(W / ar);
    if (cc.width !== W) cc.width = W; if (cc.height !== H) cc.height = H;
    const c = cc.getContext('2d'), live = v.readyState >= 2 && v.videoWidth > 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#20263a'; c.fillRect(0, 0, W, H);
    const mirror = /^matrix\(-1/.test(getComputedStyle(v).transform);
    if (mirror){ c.translate(W, 0); c.scale(-1, 1); }
    if (live) try { c.drawImage(v, 0, 0, W, H); } catch (e){}
    if (s && s.width) try { c.drawImage(s, 0, 0, W, H); } catch (e){}
    c.setTransform(1, 0, 0, 1, 0, 0);
    let dot = ''; const pd = document.getElementById('pipDot'); if (pd) dot = pd.style.background || '';
    post({t:'cam', live, dot, d:cc.toDataURL('image/jpeg', 0.6)});
  }
  window.__bdSetTV = function(on){
    tvOn = !!on; document.documentElement.classList.toggle('bd-tv', tvOn);
    clearInterval(camTimer); camTimer = (tvOn && !(window.BDNative && window.BDNative.camera)) ? setInterval(camTick, 180) : null;   // in the app the phone's own camera draws that picture
    return tvOn;
  };
  post({t:'page', page:page(), url:location.href});
})();
