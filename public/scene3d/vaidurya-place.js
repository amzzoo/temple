// 静山寺 · 净琉璃世界：每一样东西做好、摆在哪里（vaidurya-scene.js 用；测试、白模图也照它）。位置只从 shared/vaidurya.js 读。
import * as T from '../vendor/three.module.min.js';
import { CITY, GATE, QUE, PALACES, CORNERS, LIBRARY, SUN, MOON, THRONE, TERRACE, GALLERY, WINGS, wingPost, QUARTER, EMBLEMS } from '../shared/vaidurya.js';
import * as F from './vaidurya-forms.js';

const { PI } = Math, UP = new T.Vector3(0, 1, 0);
export const at = (x, y, z, turn = 0, size = [1, 1, 1]) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(UP, turn), new T.Vector3(...size));
// 一样一样地交出来（中间可以让出）：{ name, form, list: [矩阵], ground 地面高，没有就 null }
export function* pieces(fin, low) {
  const h = CITY.half, w = 10, W = (h - GATE.hz) / 5, walls = [];
  for (let i = 0; i < 12; i++) { const t = -h + w * (i + .5); walls.push(at(t, 0, -h, PI), at(t, 0, h), at(h, 0, t, PI / 2)); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) walls.push(at(-h, 0, s * (GATE.hz + W * (i + .5)), -PI / 2, [W / w, 1, 1]));
  yield { name: 'terrace', form: F.terrace(fin), list: [at(0, 0, 0)], ground: 0 };
  yield { name: 'gate', form: F.dyed('shell', () => F.gate(fin, low)), list: [at(GATE.x, 0, 0)], ground: 0 };
  yield { name: 'que', form: F.dyed('lapis', () => F.que(fin, low)), list: [at(QUE.x, 0, QUE.z), at(QUE.x, 0, -QUE.z, PI)], ground: 0 };
  yield { name: 'pavilion', form: F.dyed('gold', () => F.pavilion(fin, low)), list: [at(0, 0, 0)], ground: TERRACE.y };
  yield { name: 'throne', form: F.throne(fin), list: [at(THRONE.x, TERRACE.y, 0)], ground: 0 };
  yield { name: 'wall', form: F.dyed('shell', () => F.wallBay(fin, w)), list: walls, ground: 0 };
  yield { name: 'palace', form: F.dyed('crystal', () => F.palace(fin, low)), dyes: ['crystal', QUARTER], list: PALACES.map(([x, z]) => at(x, 0, z)), ground: 0 };
  yield { name: 'corner', form: F.dyed('crystal', () => F.corner(fin, low)), dyes: ['crystal', QUARTER], list: CORNERS.map(([x, z]) => at(x, 0, z)), ground: 0 };
  yield { name: 'library', form: F.dyed('agate', () => F.library(fin, low)), list: [at(LIBRARY.x, 0, LIBRARY.z)], ground: 0 };
  yield { name: 'sun', round: true, form: F.dyed('sun', () => F.lightTower(fin, low)), list: [at(SUN.x, 0, SUN.z)], ground: 0 };
  yield { name: 'moon', round: true, form: F.dyed('moon', () => F.lightTower(fin, low, true)), list: [at(MOON.x, 0, MOON.z)], ground: 0 };
  yield { name: 'base', form: F.dyed('shell', () => F.base(fin)), list: [at(0, 0, 0)], ground: 0 };
  { const all = F.emblems(EMBLEMS); yield { name: 'emblem', raw: true, form: all, list: [at(0, 0, 0)], ground: 0 }; }
  const bays = [], posts = [], { at: d, from, bay, n } = GALLERY;
  for (const g of WINGS) for (let i = 0; i <= n; i++) {
    const [x, z] = wingPost(g, i); posts.push(at(x, 0, z)); if (i === n) continue;
    const t = g.s > 0 ? from + i * bay : -from - (i + 1) * bay; // 一间从左脚起；北、南两面的左右相反
    bays.push(g.side === 0 ? at(t, 0, -d) : g.side === 2 ? at(t + bay, 0, d, PI) : g.side === 1 ? at(d, 0, t, -PI / 2) : at(-d, 0, t + bay, PI / 2));
  }
  yield { name: 'gallery', form: F.dyed('shell', () => F.galleryBay(fin, low)), list: bays, ground: 0 };
  yield { name: 'post', form: F.post(fin, low), list: posts, ground: 0 };
}
