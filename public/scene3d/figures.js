// 静山寺 · 经典场景里的人物（#698）：天王、守护神等成年人样子的 NPC。模型由 scripts/figures.mjs 从 art/figures/ 转出。
// 主景先出来，人物随后一位一位下载，离得近的先；失败了安静地不画，过一阵再试。不挂名字、不算人数、点不到。
// STATUES 是立像：不呼吸、不晃，有远、中、近三档（art/figures/kings/statue.py 转出）。远的先来，走近才下载细的，手机不下载近的。
import * as T from '../vendor/three.module.min.js';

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

export const STATUES = { dhrtarastra: true, virudhaka: true, virupaksha: true, vaisravana: true, kisshoten: true };
const TIERS = { '-mid': 30, '-near': 13 }; // 几米以内换上：'' 是远的

// 回传 { geometry, texture, mr, nor }；small：贴图缩一半，手机少用显存。立像多两张：mr 绿是粗糙、蓝是金属，nor 法线（远的没有）
export async function loadFigure(key, { signal, small = false, tier } = {}) {
  const get = async (ext) => { const r = await fetch(new URL(`../models/figure-${key}${tier ?? ''}${ext}`, import.meta.url).href, { signal }); if (!r.ok) throw new Error('Figure HTTP ' + r.status); return r; };
  const [mesh, ...pictures] = await Promise.all([get('.bin').then((r) => r.arrayBuffer()), ...['.webp', ...(tier === undefined ? [] : ['-mr.webp', ...(tier ? ['-nor.webp'] : [])])].map((e) => get(e).then((r) => r.blob()))]);
  const geometry = unpackFigure(mesh);
  const images = await Promise.all(pictures.map((p) => createImageBitmap(p, small && tier === undefined ? { resizeWidth: 512, resizeHeight: 512, resizeQuality: 'high' } : { colorSpaceConversion: 'none' })));
  if (signal?.aborted) { for (const i of images) i.close(); signal.throwIfAborted(); }
  const [texture, mr, nor] = images.map((image, i) => {
    const t = new T.Texture(image);
    Object.assign(t, { flipY: false, colorSpace: i ? T.NoColorSpace : T.SRGBColorSpace, anisotropy: 4, needsUpdate: true });
    t.addEventListener('dispose', () => image.close()); return t;
  });
  return { geometry, texture, mr, nor };
}

const FADE = 8; // 到了看不见的距离以前，这么多米内一点一点淡掉
function skin({ texture, mr, nor }, shared, options) {
  // 「四天王……身色光明」：自己有一点光，在宫里的阴影中也看得清
  const mat = new T.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: .24, roughness: .58, metalness: .08, side: T.DoubleSide, ...options });
  if (mr) Object.assign(mat, { roughnessMap: mr, metalnessMap: mr, normalMap: nor ?? null, roughness: 1, metalness: 1, emissiveIntensity: .2 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    // 呼吸：胸口微微起伏，头跟着抬一点，整个人很慢地晃；脚不动。看得见的程度在每一位的位置上算
    s.vertexShader = 'uniform float clock, breath, appear; uniform vec4 near; varying float vSeen;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 spot=modelMatrix[3].xyz; float t=clock*1.5+spot.x*.9+spot.z*.37, y=position.y, b=sin(t)*.5+.5;
      float chest=smoothstep(.48,.70,y)*(1.-smoothstep(.76,.88,y));
      transformed.xz*=1.+breath*.012*b*chest; transformed.y+=breath*.0028*b*smoothstep(.5,.8,y); transformed.x+=breath*.0035*sin(t*.31)*y*y;
      vSeen=appear*(1.-smoothstep(near.w-${FADE.toFixed(1)},near.w,distance(spot.xz,near.xz)));`);
    s.fragmentShader = 'uniform float gone; varying float vSeen;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float dotted=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))));
      if ((vSeen<.999 && dotted>=vSeen) || dotted<gone) discard;`); // gone：换上另一档的时候，新的点一个，旧的少一个
  };
  return mat;
}

// spots：[{ figure, x, y, z, angle, height }]，figure 相同的共用一份模型。far 米以外不画。离开场景要 dispose()，会停掉还没下载完的
export function createFigures(spots, { lowPower = false, envMap = null, onArrive, bring = async () => {} } = {}) {
  const group = new T.Group(), far = lowPower ? 45 : 70, clock = { value: 0 }, near = { value: new T.Vector4(0, 0, 0, far) };
  const life = new AbortController(), stop = life.signal, trash = [];
  const all = [...new Set(spots.map((s) => s.figure))].map((key) => ({ key, spots: spots.filter((s) => s.figure === key), meshes: null, retry: 0, fails: 0, appear: { value: 0 }, statue: key in STATUES, tiers: {}, now: '', was: null }));
  let busy = false, last = 0;
  const distance = (s, at) => Math.hypot(s.x - at.x, s.z - at.z);

  // 一处一个，看不见的那边不画。立像的每一档自己淡进淡出
  async function fetchOne(f, now, tier = '') {
    busy = true;
    try {
      const kit = await loadFigure(f.key, { signal: stop, small: lowPower, tier: f.statue ? tier : undefined }), appear = tier ? { value: 0 } : f.appear, gone = { value: 0 };
      const material = skin(kit, { clock, near, appear, gone, breath: { value: f.statue ? 0 : 1 } }, { envMap, envMapIntensity: .8 });
      const meshes = f.spots.map((s) => {
        const mesh = new T.Mesh(kit.geometry, material); mesh.position.set(s.x, s.y, s.z); mesh.rotation.y = s.angle; mesh.scale.setScalar(s.height);
        mesh.castShadow = mesh.receiveShadow = true; mesh.updateMatrixWorld(true); return mesh;
      });
      trash.push(kit.geometry, material, ...[kit.texture, kit.mr, kit.nor].filter(Boolean));
      if (f.statue) await bring(meshes, [kit.texture, kit.mr, kit.nor].filter(Boolean)); // 在背后编译、传好，换上的那一格不顿
      if (stop.aborted) return dump();
      group.add(...meshes); f.tiers[tier] = { meshes, appear, gone }; if (!tier) f.meshes = meshes; f.fails = 0;
      onArrive?.(f.key);
    } catch (e) {
      if (!stop.aborted) { f.retry = now + Math.min(60, 5 * 2 ** f.fails++) * 1000; console.warn('[figures]', f.key, e.message); }
    } finally { busy = false; }
  }
  const dump = () => { for (const o of trash.splice(0)) o.dispose(); };

  // 立像该用哪一档：近的还没到就先用中的、远的；退出去多两米才换回来，不会在边上来回换
  function choose(f, d, dt) {
    const fits = (t) => d < TIERS[t] + (f.now === t || (t === '-mid' && f.now === '-near') ? 2 : 0), want = !lowPower && fits('-near') ? '-near' : fits('-mid') ? '-mid' : '', use = [want, '-mid', ''].find((t) => f.tiers[t] && (want || !t));
    if (use !== f.now && !f.was) { f.was = f.now; f.now = use; f.mix = 0; }
    if (f.was !== null) {
      f.mix = Math.min(1, f.mix + dt / 500); const a = f.tiers[f.now], b = f.tiers[f.was]; a.appear.value = f.mix; a.gone.value = 0; b.gone.value = f.mix; b.appear.value = 1;
      if (f.mix === 1) f.was = null;
    }
    for (const [t, o] of Object.entries(f.tiers)) for (const m of o.meshes) m.visible = d < far && (t === f.now || t === f.was);
    return want && !f.tiers[want] ? (want === '-near' && !f.tiers['-mid'] ? '-mid' : want) : null;
  }

  return {
    group,
    update(tms, at) {
      clock.value = (tms * .001) % 4000;
      const dt = Math.min(100, tms - last); last = tms;
      if (!at || stop.aborted) return;
      near.value.set(at.x, 0, at.z, far);
      let next = null, best = far + 30, finer = null; // 离看得见还有三十米就开始下载；大家都到了，才下载细的
      for (const f of all) {
        const d = Math.min(...f.spots.map((s) => distance(s, at)));
        if (f.meshes) {
          f.appear.value = Math.min(1, f.appear.value + dt / 700); if (!f.statue) { for (const m of f.meshes) m.visible = distance(m.position, at) < far; continue; }
          const tier = choose(f, d, dt); if (tier && tms >= f.retry && !(finer?.d < d)) finer = { f, d, tier }; continue;
        }
        if (d < best && tms >= f.retry) { best = d; next = f; }
      }
      if (busy) return;
      if (next) fetchOne(next, tms); else if (finer) fetchOne(finer.f, tms, finer.tier);
    },
    dispose() {
      life.abort(); group.removeFromParent(); dump();
    },
  };
}
