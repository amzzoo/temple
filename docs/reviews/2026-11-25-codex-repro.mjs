// Unit-level DOM/event simulation; no browser or GPU is used.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const domDir = process.env.TEMPLE_AUDIT_DOM_DIR;
if (!domDir) throw new Error('Set TEMPLE_AUDIT_DOM_DIR to a temporary npm prefix containing linkedom@0.18.12.');
const { parseHTML } = createRequire(path.resolve(domDir, 'package.json'))('linkedom');
import * as THREE from '../../public/vendor/three.module.min.js';
import { Room } from '../../shared/room.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
async function setup() {
  const { window, document } = parseHTML(fs.readFileSync(path.join(root, 'public/index.html'), 'utf8'));
  const raf = [], intervals = new Map(), timeouts = new Map(), sent = [];
  let timerId = 0, socket;
  const room = new Room();
  const peer = room.join('audit-peer-token-00001').person;
  Object.assign(peer, { x: 0, dx: 0, z: 6, dz: 6 });
  const memory = () => {
    const values = new Map();
    return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, String(v)) };
  };
  class Socket {
    readyState = 1;
    constructor() { socket = this; }
    emit(m) { this.onmessage?.({ data: JSON.stringify(m) }); }
    send(text) {
      const m = JSON.parse(text); sent.push(m);
      if (m.t === 'hello') {
        const p = room.join(m.token).person;
        this.id = p.id;
        Object.assign(p, { x: 0, dx: 0, z: 14, dz: 14 });
        this.emit(room.snapshot(p.id));
      } else if (m.t === 'state') {
        for (const ev of room.setState(this.id, m).events) this.emit(ev);
      } else if (m.t === 'move') {
        const result = room.move(this.id, m.x, m.z);
        for (const ev of [...result.reply, ...result.events]) this.emit(ev);
      }
    }
    close() { this.readyState = 3; }
  }
  class Renderer {
    setPixelRatio() {}
    setSize() {}
    render(scene, camera) { scene.updateMatrixWorld(); camera.updateMatrixWorld(); }
  }
  const cv = document.querySelector('#scene');
  cv.setPointerCapture = () => {};
  cv.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1280, height: 800 });
  const createElement = document.createElement.bind(document);
  document.createElement = (name) => {
    const el = createElement(name);
    if (name === 'canvas') el.getContext = () => ({});
    return el;
  };
  const sound = new Proxy({ on: false }, { get: (o, k) => k in o ? o[k] : () => {} });
  const sandbox = {
    document, window, console, URL, URLSearchParams, Date, performance,
    crypto: webcrypto, btoa, navigator: { language: 'zh', languages: ['zh'], hardwareConcurrency: 8 },
    location: new URL('http://localhost/?debug&lang=zh'),
    localStorage: memory(), sessionStorage: memory(), WebSocket: Socket,
    devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800,
    addEventListener: window.addEventListener.bind(window),
    requestAnimationFrame: (fn) => raf.push(fn),
    setTimeout: (fn, ms) => { const id = ++timerId; timeouts.set(id, { fn, ms }); return id; },
    clearTimeout: (id) => timeouts.delete(id),
    setInterval: (fn, ms) => { const id = ++timerId; intervals.set(id, { fn, ms }); return id; },
    clearInterval: (id) => intervals.delete(id),
  };
  // The simulated window has no enclosing iframe.
  window.top = window; window.self = window;
  const context = vm.createContext(sandbox);
  const cache = new Map();
  function synthetic(id, exports) {
    const names = Object.keys(exports);
    return new vm.SyntheticModule(names, function () {
      for (const name of names) this.setExport(name, exports[name]);
    }, { context, identifier: id });
  }
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    let mod;
    if (file.endsWith('/public/vendor/three.module.min.js')) mod = synthetic(file, { ...THREE, WebGLRenderer: Renderer });
    else if (file.endsWith('/public/audio.js')) mod = synthetic(file, { Sound: sound });
    else mod = new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { context, identifier: file });
    cache.set(file, mod); return mod;
  }
  const app = load(path.join(root, 'public/app.js'));
  await app.link((spec, parent) => load(path.resolve(path.dirname(parent.identifier), spec).replace('/public/shared/', '/shared/')));
  await app.evaluate();
  const debug = window.__js;
  assert.equal(debug.scene.three, true);
  const dispatch = (el, type, props = {}) => {
    const ev = new window.Event(type, { bubbles: true, cancelable: true });
    Object.assign(ev, props); el.dispatchEvent(ev);
  };
  dispatch(document.querySelector('#enter'), 'click');
  socket.onopen();
  assert.equal(debug.S.status, 'live');
  raf.shift()(performance.now() + 100);
  // Render once more after camera world matrix has been initialized.
  raf.shift()(performance.now() + 200);
  return { document, cv, dispatch, debug, room, socket, peer, sent, intervals };
}

{
  const h = await setup();
  h.dispatch(h.document.querySelector('#ovSit .chips button'), 'click');
  assert.equal(h.debug.Med.on, true);
  assert.equal(h.room.people.get(h.socket.id).sitting, true);
  const before = h.sent.length;
  h.dispatch(h.cv, 'pointerdown', { pointerId: 1, button: 0, clientX: 740, clientY: 400 });
  h.dispatch(h.cv, 'pointerup', { pointerId: 1, button: 0, clientX: 740, clientY: 400 });
  const moves = h.sent.slice(before).filter((m) => m.t === 'move');
  assert.ok(moves.length > 0);
  assert.equal(h.room.people.get(h.socket.id).sitting, false);
  assert.equal(h.debug.S.people.get(h.socket.id).sitting, false);
  assert.equal(h.debug.Med.on, true);
  assert.equal(h.document.body.classList.contains('med'), true);
  assert.equal(h.intervals.has(h.debug.Med.timer), true);
  console.log('REPRODUCED: ground click during meditation sends move; server and client presence are standing, but meditation timer and UI remain active.');
}

{
  const h = await setup();
  h.debug.walker.to({ x: 0, z: 8 }, () => {}, () => {}, 'bow:' + h.peer.id);
  assert.equal(h.debug.walker.busy(), true);
  const before = h.sent.length;
  h.dispatch(h.cv, 'pointerdown', { pointerId: 1, button: 0, clientX: 640, clientY: 400 });
  h.dispatch(h.cv, 'pointermove', { pointerId: 1, button: 0, clientX: 700, clientY: 400 });
  h.dispatch(h.cv, 'pointerup', { pointerId: 1, button: 0, clientX: 700, clientY: 400 });
  assert.notEqual(h.debug.scene.debug.cam.yaw, 0);
  assert.equal(h.debug.walker.busy(), false);
  assert.ok(h.sent.slice(before).some((m) => m.t === 'move'));
  console.log('REPRODUCED: camera-only drag cancels a bow walking job and sends a stop move on pointerdown.');
}
