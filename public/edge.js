// 走到尽头自动换图（#673、#694）：没有牌子的入口（物件带 edge，shared/room.js 的 edgeAt）。
// 走进带子送一次 go{map}；服务器说还要等 wait 而人还在里面，到期再送一次；走开、换图、断线就取消。
// 不碰画面、不碰网络，测试直接用。
import { walkable } from './shared/room.js';

const RETRY_MS = 1000; // 没有给 wait 的拒绝（还在礼拜、服务器那边还差一点才走到）：隔这么久再试

// find()：自己现在在哪一个入口里，回要去的地图；不在、或看不到大家时回 null。send(map)：送 go
export function createEdge({ find, send, later = setTimeout, clear = clearTimeout }) {
  let to = null, timer = null;
  const reset = () => { if (timer !== null) clear(timer); timer = null; to = null; };
  function tick() {
    const now = find();
    if (now === to) return;
    reset();
    if (now) { to = now; send(to); }
  }
  // 服务器回 no{a:'go'}：是这里送的就处理掉，回 true（不用跳提示）；不是、或怎么等都去不了，回 false
  function onNo(m) {
    if (!to || m.reason === 'target') return false;
    if (timer !== null) clear(timer);
    timer = later(() => { timer = null; if (find() === to) send(to); else reset(); }, Math.max(50, m.wait || RETRY_MS));
    return true;
  }
  return { tick, onNo, reset };
}

// 点到入口外面那一片（海、湖、天空）：那里不能走，改成走到入口的带子里。别的点原样回传
export function pastEdge(p, w) {
  if (walkable(p.x, p.z, w)) return p;
  const all = Object.values(w.objects).filter((k) => k.edge);
  const side = all.find((k) => k.hd > k.hw && Math.abs(p.z - k.z) < k.hd && (p.x - k.x) * (k.x - w.spawn.x) > 0); // 开在东西两边的
  if (side) return { x: side.x, z: p.z };
  const o = all.find((k) => k.hd <= k.hw && Math.abs(p.x - k.x) < k.hw && (p.z - k.z) * (k.z - w.spawn.z) > 0);
  return o ? { x: p.x, z: o.z } : p;
}
