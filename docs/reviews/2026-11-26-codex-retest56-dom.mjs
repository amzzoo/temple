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



const root = process.env.TEMPLE_RETEST_DIR;
if (!root) throw new Error('Set TEMPLE_RETEST_DIR to be29c9b checkout.');
const THREE = await import(new URL('file://' + root + '/public/vendor/three.module.min.js'));
const { Room } = await import(new URL('file://' + root + '/shared/room.js'));
async function setup() {
  const { window, document } = parseHTML(fs.readFileSync(path.join(root, 'public/index.html'), 'utf8'));
  const raf = [], intervals = new Map(), timeouts = new Map(), sent = [];
  let timerId = 0, socket;
  let clock = 1_800_000_000_000;
  class AuditDate extends Date { static now() { return clock; } }
  const room = new Room({ now: () => clock });
  const advance = (ms) => {
    const target = clock + ms;
    for (let count = 0; count < 1000; count++) {
      const next = [...timeouts].filter(([, t]) => t.due <= target).sort((a, b) => a[1].due - b[1].due)[0];
      if (!next) { clock = target; return; }
      clock = next[1].due; timeouts.delete(next[0]); next[1].fn();
    }
    throw new Error('Unexpected timer loop');
  };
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
    document, window, console, URL, URLSearchParams, Date: AuditDate, performance,
    crypto: webcrypto, btoa, navigator: { language: 'zh', languages: ['zh'], hardwareConcurrency: 8 },
    location: new URL('http://localhost/?debug&lang=zh'),
    localStorage: memory(), sessionStorage: memory(), WebSocket: Socket,
    devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800,
    addEventListener: window.addEventListener.bind(window),
    requestAnimationFrame: (fn) => raf.push(fn),
    setTimeout: (fn, ms) => { const id = ++timerId; timeouts.set(id, { fn, ms, due: clock + ms }); return id; },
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
  return { window, document, cv, dispatch, debug, room, socket, peer, sent, intervals, advance };
}

function begin(h) {
  let arrived = 0, failed = 0;
  h.debug.walker.to({ x: 0, z: 8 }, () => arrived++, () => failed++, 'bow:' + h.peer.id);
  assert.equal(h.debug.walker.busy(), true);
  return { arrived: () => arrived, failed: () => failed };
}
function drag(h, button = 0) {
  h.dispatch(h.cv, 'pointerdown', { pointerId: 1, button, clientX: 640, clientY: 400 });
  h.dispatch(h.cv, 'pointermove', { pointerId: 1, button, clientX: 720, clientY: 400 });
  h.dispatch(h.cv, 'pointerup', { pointerId: 1, button, clientX: 720, clientY: 400 });
}
for (const button of [0, 2]) {
  const h = await setup(), job = begin(h), before = h.sent.length, yaw = h.debug.scene.debug.cam.yaw;
  drag(h, button);
  assert.notEqual(h.debug.scene.debug.cam.yaw, yaw);
  assert.equal(h.debug.walker.busy(), true);
  assert.equal(h.sent.length, before, 'camera drag sends no stop/replacement move');
  h.advance(10_000);
  assert.equal(h.debug.walker.busy(), false);
  assert.equal(job.arrived(), 1); assert.equal(job.failed(), 0);
  assert.ok(Math.abs(h.room.where(h.socket.id).z - 8) < 0.01);
  console.log('PASS #45: button=' + button + ' drag rotates camera, preserves chase, sends no move, and original arrival callback runs once.');
}
{
  const h = await setup(), job = begin(h), before = h.sent.length;
  h.document.querySelector('#pop').style.display = 'block';
  h.dispatch(h.cv, 'pointerdown', { pointerId: 1, button: 0, clientX: 740, clientY: 400 });
  h.dispatch(h.cv, 'pointerup', { pointerId: 1, button: 0, clientX: 740, clientY: 400 });
  const moves = h.sent.slice(before).filter(m => m.t === 'move');
  assert.equal(moves.length, 1, 'ground tap replaces chase without separate stop move');
  assert.notEqual(moves[0].x, 0);
  assert.equal(h.document.querySelector('#pop').style.display, 'none');
  assert.equal(h.debug.walker.busy(), true);
  h.advance(30_000);
  assert.equal(h.debug.walker.busy(), false);
  assert.equal(job.arrived(), 0); assert.equal(job.failed(), 0);
  const at = h.room.where(h.socket.id);
  assert.ok(Math.abs(at.x - moves[0].x) < 0.01 && Math.abs(at.z - moves[0].z) < 0.01);
  console.log('PASS: ground tap replaces chase, hides nameplate, reaches new destination, and never calls old arrival.');
}
{
  const h = await setup(), job = begin(h), before = h.sent.length;
  h.dispatch(h.window, 'keydown', { code: 'Escape' });
  assert.equal(h.debug.walker.busy(), false);
  assert.equal(h.sent.slice(before).filter(m => m.t === 'move').length, 1);
  h.advance(10_000);
  assert.equal(job.arrived(), 0); assert.equal(job.failed(), 0);
  console.log('PASS: Escape cancels chase and sends exactly one stop move; old arrival never runs.');
}
