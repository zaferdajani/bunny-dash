// The TV link. The TV page ("screen") runs the game; the phone ("sensor") is the camera and the remote.
// Only body-point numbers and button presses travel, peer to peer on the home Wi-Fi (WebRTC data channel).
// Transports, tried in this order:
//   1. native bridge  - inside the iOS / Android app shell, when the shell provides window.BDNative
//   2. same-device    - BroadcastChannel (two windows of one browser, e.g. a second display or a cast tab)
//   3. PeerJS         - TV and phone on different devices; the free PeerJS server only introduces them
const PREFIX = 'bunnydash2-';

export class Link {
  constructor() { this.state = 'off'; this.code = null; this.role = null; this.onMessage = null; this.onState = null; this.conn = null; this.peer = null; this.bc = null; this.sent = 0; }
  _set(s) { if (this.state !== s) { this.state = s; console.info('BD link', this.role, s); this.onState && this.onState(s); } }
  _got(m) { if (m && m.t === 'hello') { this._set('open'); if (this.role === 'screen') this._raw({ t: 'hello' }); return; } this.onMessage && this.onMessage(m); }

  async _loadPeer() {
    if (window.Peer) return;
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../../vendor/peerjs.min.js', import.meta.url).href; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  _local(code) {
    if (!('BroadcastChannel' in window)) return;
    this.bc = new BroadcastChannel(PREFIX + code);
    this.bc.onmessage = e => { if (e.data && e.data.from !== this.role) { this.via = 'local'; this._got(e.data.m); } };
  }
  // TV side: show `code`, wait for the phone
  async host(code) {
    this.role = 'screen'; this.code = code; this._set('waiting'); this._local(code);
    if (window.BDNative && window.BDNative.onMessage) window.BDNative.onMessage(m => { this.via = 'native'; this._got(m); });
    try {
      await this._loadPeer();
      this.peer = new window.Peer(PREFIX + code, { debug: 0 });
      this.peer.on('connection', c => { this.conn = c; c.on('data', m => { this.via = 'peer'; this._got(m); }); c.on('open', () => this._set('open')); c.on('close', () => { if (this.via === 'peer') this._set('waiting'); }); });
      this.peer.on('error', e => { console.warn('peer', e.type); if (e.type === 'unavailable-id') this.onState && this.onState('taken'); });
      this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) { /* offline */ } });
    } catch (e) { console.warn('no peer server (offline?)', e); }
  }
  // phone side: connect to the TV showing `code`
  async join(code) {
    this.role = 'sensor'; this.code = code; this._set('connecting'); this._local(code);
    clearTimeout(this.giveUp); this.giveUp = setTimeout(() => { if (this.state === 'connecting') this._set('error'); }, 15000);   // no endless spinner: after 15 s say so and offer Try again
    this._raw({ t: 'hello' });
    this.helloT = setInterval(() => { if (this.state === 'open' || this.state === 'off') clearInterval(this.helloT); else this._raw({ t: 'hello' }); }, 1000);
    if (window.BDNative && window.BDNative.onMessage) window.BDNative.onMessage(m => { this.via = 'native'; this._got(m); });
    try {
      await this._loadPeer();
      this.peer = new window.Peer({ debug: 0 });
      this.peer.on('open', () => {
        const c = this.peer.connect(PREFIX + code, { reliable: false, serialization: 'json' });
        this.conn = c;
        c.on('open', () => { this.via = 'peer'; this._set('open'); });
        c.on('data', m => this._got(m));
        c.on('close', () => { if (this.via === 'peer') this._set('lost'); });
      });
      this.peer.on('error', e => { console.warn('peer', e.type); if (this.state !== 'open') this._set(e.type === 'peer-unavailable' ? 'notfound' : 'error'); });
    } catch (e) { if (this.state !== 'open') this._set('error'); }
  }
  _raw(m) {
    if (window.BDNative && window.BDNative.send) { try { window.BDNative.send(m); } catch (e) { /* ignore */ } }
    if (this.bc && this.via !== 'peer') this.bc.postMessage({ from: this.role, m });
    if (this.conn && this.conn.open && this.via !== 'local') { try { this.conn.send(m); } catch (e) { /* dropped frame */ } }
  }
  send(m) { if (this.state === 'open') { this._raw(m); this.sent++; } }
  close() { try { this.conn && this.conn.close(); this.peer && this.peer.destroy(); this.bc && this.bc.close(); } catch (e) { /* ignore */ } this._set('off'); }
}
export const newCode = () => String(1000 + Math.floor(Math.random() * 9000));
