// Execute the unchanged connection functions with a controlled clock and fake sockets.
// This is a unit simulation, not a Chrome/network test. It does not contact the live site.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { Room, validToken } from '../../shared/room.js';

const source = fs.readFileSync(new URL('../../public/app.js', import.meta.url), 'utf8');
const session = source.slice(source.indexOf('function sessionToken()'), source.indexOf('// ---------- 语言 ----------'));
const connection = source.slice(source.indexOf('// ---------- 连线 ----------'), source.indexOf("document.addEventListener('visibilitychange'"));
assert.ok(session.includes('sessionStorage.getItem'));
assert.ok(connection.includes('sock.onclose ='));

function setup(storedToken = 'audit-known-token-0001') {
  let now = 0, nextId = 0;
  const timers = new Map(), sockets = [], banners = [], messages = [];
  const memory = new Map(storedToken === null ? [] : [['js_token', storedToken]]);
  class Socket {
    readyState = 0;
    closeRequests = 0;
    constructor(url) { this.url = url; sockets.push(this); }
    open() { this.readyState = 1; this.onopen?.(); }
    send(text) { messages.push({ socket: this, message: JSON.parse(text) }); }
    message(m) { this.onmessage?.({ data: JSON.stringify(m) }); }
    close() { this.closeRequests++; this.readyState = 2; }
    closed() { this.readyState = 3; this.onclose?.(); }
  }
  const math = Object.create(Math); math.random = () => 0.5;
  const S = { status: 'idle' };
  const context = vm.createContext({
    S, console, crypto: webcrypto, btoa, Uint8Array, Math: math,
    DEMO: false, PROTOCOL: 5, location: new URL('https://jingshan.org/'), WebSocket: Socket,
    sessionStorage: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) },
    setStatus: (s) => { S.status = s; }, banner: (key) => banners.push(key),
    setTimeout: (fn, delay = 0) => { const id = ++nextId; timers.set(id, { fn, at: now + delay }); return id; },
    clearTimeout: (id) => timers.delete(id),
  });
  vm.runInContext(session + '\n' + connection + `
    // Only dispatch the two relevant server message types; the connection functions above are unchanged.
    function handle(m) {
      if (m.t === 'bye') onBye(m.reason);
      else if (m.t === 'snapshot') { setStatus('live'); reconnects = 0; }
    }
    globalThis.audit = { connect, onBye, token, current: () => ws, deadline: () => snapTimer, retry: () => retryTimer };
  `, context);
  function advance(ms) {
    const until = now + ms;
    for (;;) {
      const due = [...timers].filter(([, t]) => t.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      now = due[1].at; timers.delete(due[0]); due[1].fn();
    }
    now = until;
  }
  return { api: context.audit, timers, sockets, S, banners, messages, advance, now: () => now };
}

{
  const h = setup();
  h.api.connect();
  const old = h.sockets[0]; old.open(); old.message({ t: 'bye', reason: 'restart' }); old.close();
  h.advance(2300); // 800 + 0.5 * 3000: a new connection starts before the old close callback.
  const next = h.sockets[1];
  assert.equal(next.readyState, 0);
  assert.equal(h.timers.has(h.api.deadline()), true);
  old.closed();
  assert.equal(h.api.current(), next);
  assert.equal(h.timers.has(h.api.deadline()), false);
  h.advance(20000);
  assert.equal(next.readyState, 0);
  assert.equal(next.closeRequests, 0);
  console.log('REPRODUCED: delayed close of the old socket removes the current socket\'s 15-second deadline; the pending replacement remains without an application timeout.');
}

for (const [reason, expected] of [['full', 30000], ['busy', 60000]]) {
  const h = setup(); h.api.connect();
  const socket = h.sockets[0]; socket.open(); socket.message({ t: 'bye', reason });
  assert.equal(h.timers.get(h.api.retry()).at - h.now(), expected);
  socket.closed();
  const actual = h.timers.get(h.api.retry()).at - h.now();
  assert.equal(actual, 2000);
  assert.equal(h.banners.at(-1), 'offline');
  console.log(`REPRODUCED: ${reason} retry delay ${expected}ms is overwritten by close handling with ${actual}ms, and the reason banner becomes offline.`);
}

{
  const h = setup('bad');
  assert.equal(validToken(h.api.token), false);
  for (let i = 0; i < 3; i++) {
    if (i === 0) h.api.connect();
    const socket = h.sockets.at(-1); socket.open();
    assert.equal(h.messages.at(-1).message.token, 'bad');
    const room = new Room();
    assert.equal(room.join(h.messages.at(-1).message.token).error, 'hello');
    socket.message({ t: 'bye', reason: 'hello' }); socket.closed();
    if (i < 2) h.advance(h.timers.get(h.api.retry()).at - h.now());
  }
  console.log('REPRODUCED: a malformed nonempty session token is reused through three failed hello/retry cycles; there is no token repair. This occurs after socket open.');
}

{
  const token = 'audit-known-token-0001';
  const room = new Room();
  const first = room.join(token); room.disconnect(first.person.id);
  const resumed = room.join(token);
  assert.equal(resumed.resumed, true); assert.equal(resumed.person.id, first.person.id);
  const afterExpiry = new Room().join(token);
  assert.equal(afterExpiry.error, undefined);
  console.log('VERIFIED: a syntactically valid known token resumes; the same token absent from room state can join as a new visitor. Old age alone does not reject it.');
}
