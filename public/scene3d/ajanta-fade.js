// 静山寺 · 阿旃陀：挡在镜头和人之间的柱、树干，整根一起均匀地淡掉（#772；照龙宫 naga-cull.js 的分法）。
// 着色器里只要有 discard，显卡就不能先比深度再上色。所以平常每一根都用不挖洞的材质；只有真的碰到镜头到人那条线的几根，换到会挖洞的那一份（cut）里画，
// 淡出淡入各用一会儿，走开了再换回来。cut 平时一根也没有，不送去画。
import * as T from '../vendor/three.module.min.js';
import { DOTS, share } from './near-far.js';

const DEEP = .86, TIME = .22; // 淡到剩一成半的点；用几秒
export const FADED = { vhead: 'attribute float fade; varying float vFade;\n', vert: 'vFade=fade;', head: 'varying float vFade;\n', peek: `if(${DOTS}<vFade) discard;` };

// 一根柱 { x, z, r, y0, y1 } 挡不挡得到人：人越靠近镜头那一头看起来越细，照比例收窄；在人旁边、后面的不算
export function blocks(eye, p, s) {
  const dx = p.x - eye.x, dz = p.z - eye.z, l = Math.hypot(dx, dz), ex = s.x - eye.x, ez = s.z - eye.z; if (l < .2) return false;
  const along = (ex * dx + ez * dz) / l, t = along / l; if (along < 0) return Math.hypot(ex, ez) < s.r + .12; if (l - along < .3) return false; // 镜头在柱里面的也算
  const y = eye.y + (p.y - eye.y) * t; return y > s.y0 - .3 && y < s.y1 + .2 && Math.abs(ex * dz - ez * dx) / l < s.r + .3 * t;
}

export function createFade(peek) { // peek：人的位置，w = 有没有
  const list = [], eye = new T.Vector3(); let last = null;
  return {
    // mesh：平常的那一份；material：会挖洞的；spots：每一根在哪里、多粗。回传要一起放进场景的另一份
    add(mesh, material, spots) {
      const n = mesh.count, g = share(mesh.geometry), fade = new T.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(T.DynamicDrawUsage), cut = new T.InstancedMesh(g, material, n); g.setAttribute('fade', fade); cut.name = mesh.name + '-cut'; cut.castShadow = mesh.castShadow; cut.receiveShadow = true;
      if (mesh.instanceColor) cut.instanceColor = mesh.instanceColor.clone(); cut.boundingSphere = mesh.boundingSphere; cut.count = 0; cut.visible = false; for (const o of [mesh, cut]) for (const a of [o.instanceMatrix, o.instanceColor]) a?.setUsage(T.DynamicDrawUsage);
      list.push({ mesh, cut, fade, spots, all: mesh.instanceMatrix.array.slice(), dye: mesh.instanceColor?.array.slice(), now: new Float32Array(n) }); return cut;
    },
    run(camera, ms = performance.now()) { // 每画一格以前
      const dt = last === null ? 9 : Math.min(.1, Math.max(0, (ms - last) * .001)); last = ms; eye.setFromMatrixPosition(camera.matrixWorld);
      for (const { mesh, cut, fade, spots, all, dye, now } of list) {
        let moved = false; spots.forEach((s, i) => { const to = peek.w > .5 && blocks(eye, peek, s) ? 1 : 0, was = now[i]; now[i] = to > was ? Math.min(to, was + dt / TIME) : Math.max(to, was - dt / TIME); if (now[i] !== was) moved = true; }); if (!moved) continue;
        let a = 0, b = 0; now.forEach((k, i) => { const o = k > 0 ? cut : mesh, j = k > 0 ? b++ : a++; o.instanceMatrix.array.set(all.subarray(i * 16, i * 16 + 16), j * 16); if (dye) o.instanceColor.array.set(dye.subarray(i * 3, i * 3 + 3), j * 3); if (k > 0) fade.array[j] = DEEP * k * k * (3 - 2 * k); });
        mesh.count = a; mesh.visible = a > 0; cut.count = b; cut.visible = b > 0; fade.needsUpdate = true; for (const o of [mesh, cut]) { o.instanceMatrix.needsUpdate = true; if (dye) o.instanceColor.needsUpdate = true; }
      }
    },
  };
}
