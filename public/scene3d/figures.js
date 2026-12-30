// 静山寺 · 经典场景里的人物（#698）：天王、守护神等成年人样子的 NPC。模型由 scripts/figures.mjs 从 art/figures/ 转出。
// 主景先出来，人物随后一位一位下载，离得近的先；失败了安静地不画，过一阵再试。不挂名字、不算人数、点不到。
import * as T from '../vendor/three.module.min.js';
import { createShadows } from './ground-shadow.js';

export function unpackFigure(buffer) {
  const size = new DataView(buffer).getUint32(0, true), { v, i, unit } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  let at = 4 + size;
  if (at + i * 2 + v * 13 !== buffer.byteLength) throw new Error('Invalid figure length');
  const take = (K, n) => { const a = new K(buffer, at, n); at += a.byteLength; return a; };
  const index = take(Uint16Array, i), position = take(Int16Array, v * 3), uv = take(Uint16Array, v * 2), normal = take(Int8Array, v * 3);
  const g = new T.BufferGeometry();
  g.setIndex(new T.BufferAttribute(index, 1));
  g.setAttribute('position', new T.BufferAttribute(Float32Array.from(position, (k) => k * unit), 3));
  g.setAttribute('uv', new T.BufferAttribute(uv, 2, true));
  g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(normal, (k) => k / 127), 3));
  g.computeBoundingSphere();
  return g;
}

// 回传 { geometry, texture }；small：贴图缩一半，手机少用显存
export async function loadFigure(key, { signal, small = false } = {}) {
  const get = async (ext) => { const r = await fetch(`/models/figure-${key}.${ext}`, { signal }); if (!r.ok) throw new Error('Figure HTTP ' + r.status); return r; };
  const [mesh, picture] = await Promise.all([get('bin').then((r) => r.arrayBuffer()), get('webp').then((r) => r.blob())]);
  const geometry = unpackFigure(mesh);
  const image = await createImageBitmap(picture, small ? { resizeWidth: 512, resizeHeight: 512, resizeQuality: 'high' } : undefined);
  if (signal?.aborted) { image.close(); signal.throwIfAborted(); }
  const texture = new T.Texture(image);
  Object.assign(texture, { flipY: false, colorSpace: T.SRGBColorSpace, anisotropy: 4, needsUpdate: true });
  texture.addEventListener('dispose', () => image.close());
  return { geometry, texture };
}

const FADE = 8; // 到了看不见的距离以前，这么多米内一点一点淡掉
// 两只脚各在哪里（模型自己的坐标）：贴着地的那些点，照左右分开取平均
function soles(g) {
  const p = g.getAttribute('position'), sum = [[0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < p.count; i++) if (p.getY(i) < .03) { const s = sum[p.getX(i) < 0 ? 0 : 1]; s[0] += p.getX(i); s[1] += p.getZ(i); s[2]++; }
  return sum.map(([x, z, n]) => (n ? [x / n, z / n] : [0, 0]));
}

function skin(texture, shared, options) {
  // 「四天王……身色光明」：自己有一点光，在宫里的阴影中也看得清
  const mat = new T.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: .24, roughness: .58, metalness: .08, side: T.DoubleSide, ...options });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    // 呼吸：胸口微微起伏，头跟着抬一点，整个人很慢地晃；脚不动。看得见的程度在每一位的位置上算
    s.vertexShader = 'uniform float clock, appear; uniform vec4 near; varying float vSeen;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 spot=modelMatrix[3].xyz; float t=clock*1.5+spot.x*.9+spot.z*.37, y=position.y, b=sin(t)*.5+.5;
      float chest=smoothstep(.48,.70,y)*(1.-smoothstep(.76,.88,y));
      transformed.xz*=1.+.012*b*chest; transformed.y+=.0028*b*smoothstep(.5,.8,y); transformed.x+=.0035*sin(t*.31)*y*y;
      vSeen=appear*(1.-smoothstep(near.w-${FADE.toFixed(1)},near.w,distance(spot.xz,near.xz)));`);
    s.fragmentShader = 'varying float vSeen;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (vSeen<.999 && fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>=vSeen) discard;`);
  };
  return mat;
}

// spots：[{ figure, x, y, z, angle, height }]，figure 相同的共用一份模型。far 米以外不画。离开场景要 dispose()，会停掉还没下载完的
export function createFigures(spots, { lowPower = false, envMap = null, onArrive } = {}) {
  const group = new T.Group(), far = lowPower ? 45 : 70, clock = { value: 0 }, near = { value: new T.Vector4(0, 0, 0, far) };
  const life = new AbortController(), stop = life.signal;
  const all = [...new Set(spots.map((s) => s.figure))].map((key) => ({ key, spots: spots.filter((s) => s.figure === key), meshes: null, retry: 0, fails: 0, appear: { value: 0 } }));
  let busy = false, last = 0;
  const shadows = createShadows(); let drawn = ''; // 脚下贴着座面的影子：所有人物合起来画一次
  const distance = (s, at) => Math.hypot(s.x - at.x, s.z - at.z);

  async function fetchOne(f, now) {
    busy = true;
    try {
      const { geometry, texture } = await loadFigure(f.key, { signal: stop, small: lowPower });
      const material = skin(texture, { clock, near, appear: f.appear }, { envMap, envMapIntensity: .8 });
      f.meshes = f.spots.map((s) => { // 一处一个，看不见的那边不画
        const mesh = new T.Mesh(geometry, material); mesh.position.set(s.x, s.y, s.z); mesh.rotation.y = s.angle; mesh.scale.setScalar(s.height);
        mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh;
      });
      f.feet = soles(geometry);
      onArrive?.(f.key);
    } catch (e) {
      if (!stop.aborted) { f.retry = now + Math.min(60, 5 * 2 ** f.fails++) * 1000; console.warn('[figures]', f.key, e.message); }
    } finally { busy = false; }
  }

  return {
    group,
    update(tms, at) {
      clock.value = (tms * .001) % 4000;
      const dt = Math.min(100, tms - last); last = tms;
      if (!at || stop.aborted) return;
      near.value.set(at.x, 0, at.z, far);
      let next = null, best = far + 30; // 离看得见还有三十米就开始下载
      for (const f of all) {
        if (f.meshes) { f.appear.value = Math.min(1, f.appear.value + dt / 700); for (const m of f.meshes) m.visible = distance(m.position, at) < far; continue; }
        const d = Math.min(...f.spots.map((s) => distance(s, at)));
        if (d < best && tms >= f.retry) { best = d; next = f; }
      }
      if (next && !busy) fetchOne(next, tms);
      const seen = all.flatMap((f) => (f.meshes || []).filter((m) => m.visible).map((m) => [f, m])), key = seen.map(([f, m]) => m.id + ':' + f.appear.value.toFixed(2)).join();
      if (key === drawn) return;
      drawn = key; shadows.begin();
      for (const [f, m] of seen) {
        const { x, y, z } = m.position, k = m.scale.x, S = Math.sin(m.rotation.y) * k, C = Math.cos(m.rotation.y) * k;
        shadows.add(null, x, z, m.rotation.y, f.feet.map(([a, b]) => [x + a * C + b * S, z - a * S + b * C, 0, y]), { size: k / 1.9, y, fade: f.appear.value });
      }
      shadows.end(); if (!shadows.mesh.parent) group.add(shadows.mesh);
    },
    dispose() {
      life.abort(); group.removeFromParent(); shadows.dispose();
      for (const { meshes } of all) if (meshes) { const [{ geometry, material }] = meshes; geometry.dispose(); material.map.dispose(); material.dispose(); }
    },
  };
}
