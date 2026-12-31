// 静山寺 · 兜率天的画面（#716）。位置和尺寸只从 shared/tushita.js 读；经文依据、哪些是设计见 docs/sutra/places/tushita.md。
// 照《观弥勒菩萨上生兜率天经》：七重垣的宝宫、浮在空中的四十九重宝宫、八色琉璃渠和往上涌的水、四门外的四朵花、四角宝柱、大师子座和宝帐、摩尼殿。
// 景全部在程序里拼。人物：大师子座前两边有五位听法的天众（tushita-devas.js，#785）；弥勒的师子床座、七宝大师子座空着，座上加一点光；栏楯间的天子天女、花上的天女、持拂的宝女还没有做。
// 人物、镜头、点地面由 realm.js 做。能走的地方，膝盖到头顶之间只有共享地图里挡路的东西。
import * as T from '../vendor/three.module.min.js';
import { elevation, PALACE, WALL, WALL_OUT, wallRing, TOWER, BASIN, CANAL, canalAngle, around, FLOWER_AT, FLOWER_POOL, PILLAR_AT, PILLAR_R, THRONE, TENT_POSTS, MANI, MANI_POSTS, TREES, TRUNK, SHORE, FAR_FROM } from '../shared/tushita.js';
import { createFinish, finishTexture, fineTexture } from './finish.js';
import { noiseTexture } from './yama-light.js';
import { TAU, rgb, rnd, seedAt, span } from './yama-forms.js';
import { AIR, EIGHT, HEAD, OUT, materials, dome, clouds, glows, petals, incense } from './tushita-light.js';
import * as F from './tushita-forms.js';
import * as N from './tushita-nature.js';
import * as Tower from './tushita-palace-hero.js';
import { away, createHeroes, fading, heroic, planted, whole, worn } from './hero.js';
import { heroUniforms } from './near-far.js';
import { DIM, tinge } from './tree-far.js';
import { createTushitaDevas } from './tushita-devas.js';

const tone = new T.Color(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), M = new T.Matrix4(), POS = new T.Vector3(), SIZE = new T.Vector3(), EYE = new T.Vector3();
const LEAVES = [0xdcae52, 0xd9ded9, 0x9cbcc8, 0xe4cc94, 0xb7cdc0, 0xcf9f48, 0xb6cad6]; // 七宝行树：金、银、淡琉璃相间，一棵一色（设计）

// 地上的行树照长阿含经卷二十配对：根枝一种宝，叶、花、果另一种（tree-hero.js 的 PAIRS 同一个次序）：金银、银金、水精琉璃、琉璃水精、赤珠马瑙、马瑙赤珠、车𤦲众宝
const GROVE = [[0xe0ac4a, 0xe2e8ec], [0xd5dce4, 0xe8b850], [0xbfe0ea, 0x4a86d0], [0x3f74c4, 0xc4e6f0], [0xcc4038, 0xd08a54], [0xc98452, 0xd0473f], [0xf0e6da, 0xe8b6c4]];
const SEAT = [1.23, 1.12, 1.03]; // 宝座、宝帐远处的颜色乘上这个，换的时候不变亮变暗（scripts/shots/hero-tone.mjs）
const GATE_FAR = [[0.77, 1.04, 1.16], [0.7, 0.77, 0.82], [0.78, 0.95, 1.42], [0.98, 1.03, 0.99]]; // 四门外的花：和走近时换上的宝花（canal-hero.js）平均色一样，换的时候不变亮变暗
const NICHES = [0xf4eee2, 0xc3d6df, 0xf1e2c0, 0xc9d9d2]; // 垣面的龛：白玉、淡琉璃、金相间

export async function buildScene({ scene, renderer, lowPower: low, signal, first, bring, after }) {
  signal?.throwIfAborted(); seedAt(11); const carved = away(...Tower.WORK, [low], signal).catch((e) => { if (signal?.aborted) throw e; return away(...Tower.WORK, [low], signal, false); }); carved.catch(() => {}); // 四十九重的形体先在 worker 里算着，做到那里再等；worker 用不了就在这里算
  const fin = createFinish({ renderer, lowPower: low, bevel: .09, signal }), rough = createFinish({ renderer, lowPower: true }), peek = { value: new T.Vector4(0, 0, 0, 0) }, clock = { value: 0 }, root = new T.Group(); root.name = 'tushita';
  await fin.rest(); const mat = materials({ peek, clock, grain: { value: noiseTexture() }, finTex: { value: finishTexture() }, finFine: { value: fineTexture() } }, low), fine = heroUniforms(), look = { background: scene.background, fog: scene.fog };
  await fin.rest(); scene.background = null; scene.fog = null; scene.userData.ground = { elevation, light: { dir: [-.40, .60, .69], cast: .3, soft: .5 } }; scene.add(root); // ground：访客脚下的影子（#701）照它贴着坡
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; }
  const soft = new T.DirectionalLight(0xfff1da, 1.7); soft.position.set(-.40, .60, .69); root.add(new T.HemisphereLight(0xf2f7ff, 0xd9c2b4, 1.9), soft); // 只照访客

  const add = (name, geometry, material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); root.add(m); return m; };
  const smooth = (g, ground = null, o = {}) => fin.smooth(g, { pack: ['shine', 0, 4], ground, refine: 0, shade: .78, voxels: 2.5e5, ...o });
  // 同样的构件一次画：list = [x, y, z, 转角, 大小 或 [宽, 高, 深], 颜色]
  const many = (name, geometry, material, list) => {
    const m = new T.InstancedMesh(geometry, material, list.length); m.name = name;
    list.forEach(([x, y, z, turn = 0, size = 1, hex], i) => { const s = Array.isArray(size) ? size : [size, size, size]; m.setMatrixAt(i, M.compose(POS.set(x, y, z), Q.setFromAxisAngle(UP, turn), SIZE.set(...s))); if (hex !== undefined) m.setColorAt(i, hex.isColor ? hex : Array.isArray(hex) ? tone.setRGB(...hex) : tone.setHex(hex)); });
    m.computeBoundingSphere(); root.add(m); return m;
  };

  // 远近两种：离访客 r 米以内画细的，远的画粗的（面数少十倍）。没有访客的位置时全部画细的
  const pairs = [], pair = (near, far, r) => { far.visible = false; if (near.isInstancedMesh) far.count = 0; pairs.push({ near, far, r, rows: near.isInstancedMesh && [near, far].map((m) => [m.instanceMatrix, m.instanceColor, m.geometry.attributes.stem].filter(Boolean).map((a) => ({ a, all: a.array.slice() }))) }); };
  let was = null;
  const sort = (at) => {
    if (was && Math.hypot(at.x - was.x, at.z - was.z) < 4) return; was = { x: at.x, z: at.z };
    for (const { near, far, r, rows } of pairs) {
      if (!rows) { const c = near.geometry.boundingSphere.center; near.visible = Math.hypot(near.position.x + c.x - at.x, near.position.z + c.z - at.z) < r; far.visible = !near.visible; continue; }
      const n = [0, 0], m = rows[0][0].all;
      for (let i = 0; i < m.length / 16; i++) { const k = Math.hypot(m[i * 16 + 12] - at.x, m[i * 16 + 14] - at.z) < r ? 0 : 1; for (const { a, all } of rows[k]) { const w = a.itemSize; for (let j = 0; j < w; j++) a.array[n[k] * w + j] = all[i * w + j]; } n[k]++; }
      [near, far].forEach((o, k) => { o.count = n[k]; o.visible = n[k] > 0; for (const { a } of rows[k]) a.needsUpdate = true; });
    }
  };

  // ---------- 天、地 ----------
  root.add(dome(mat.make));
  const feet = [...TREES.map(([x, z]) => [x, z, TRUNK - .1, 2.8, .95]), ...PILLAR_AT.map(([x, z]) => [x, z, PILLAR_R, 3.6, .95]), ...TENT_POSTS.map(([x, z]) => [x, z, .9, 2, .95, true]), ...MANI_POSTS.map(([x, z]) => [x, z, 1.5, 2.2, .95]), ...FLOWER_AT.map(([x, z]) => [x, z, FLOWER_POOL, 1.6, .7]), [PALACE.x, PALACE.z, WALL_OUT + 1.7, 5, .95, false, { a: PALACE.gate, hw: PALACE.half }], [THRONE.x, THRONE.z, 8.4, 3.6, .95], [MANI.x, MANI.z, MANI.seat, 3, .8], [TOWER.x, TOWER.z, BASIN.r, 1.6, .7]];
  // 背着光的一面淡淡的影：树干和树冠、宝柱、垣、座、殿柱；宝帐和摩尼殿的顶下面一团
  const AWAY = [.5015, -.8651], casts = [...TREES.flatMap(([x, z]) => [[x, z, 1.5, 12, .5, .5], [x + AWAY[0] * 11, z + AWAY[1] * 11, 5.5, 0, .38, 3.5]]), ...PILLAR_AT.map(([x, z]) => [x, z, PILLAR_R, 28, .5, 1]), ...TENT_POSTS.map(([x, z]) => [x, z, .9, 12, .5, .4]), ...MANI_POSTS.map(([x, z]) => [x, z, 1.2, 9, .45, .4]),
    [PALACE.x, PALACE.z, WALL_OUT, 22, .85, 3, true], [THRONE.x, THRONE.z, 7.4, 11, .5, 1], [THRONE.x, THRONE.z, 13, 0, .3, 6], [MANI.x, MANI.z, 20, 0, .34, 7]];
  mat.ground.uniforms.foot.value = N.footMap(feet, low ? 1024 : 2048, casts, AWAY); await fin.rest(); add('ground', N.land(low), mat.ground).renderOrder = 2; first?.({ update(tms, at) { clock.value = (tms / 1000) % 3600; if (at) peek.value.set(at.x, at.y, at.z, 1); } }); // 先画建筑、再画树、地、最后画天：挡住的地方不用算

  // ---------- 一、宝宫和七重垣 ----------
  const P = PALACE, facing = (a) => Math.PI / 2 - a; // 本来朝 +z 的，转到朝着 a 这个方向
  await fin.rest(); add('walls', await smooth(F.wallBody(fin, low), null, { shade: 0 }), mat.gem);
  const bays = [], tops = [], crown = [], gates = [], beds = [], W = low ? 8.8 : 6.6;
  for (let i = 0; i < P.rings; i++) {
    const { r0, r1 } = wallRing(i), mid = (r0 + r1) / 2, y = elevation(P.x + mid, P.z) - .4, g = Math.asin(10.6 / mid);
    const row = (r, w, put, turn = 0) => { const n = Math.round((TAU - 2 * g) * r / w), da = (TAU - 2 * g) / n; for (let k = 0; k < n; k++) { const a = P.gate + g + (k + .5) * da; put(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r, facing(a) + turn, 2 * r * Math.tan(da / 2) / w, k); } };
    if (!i) row(r1 - .5, W, (x, z, t, s, k) => bays.push([x, y, z, t, [s, 1, 1], NICHES[k % NICHES.length]])); else row(r1 - .5, W, (x, z, t, s) => tops.push([x, y, z, t, [s, 1, 1]]));
    if (i === P.rings - 1) row(r0 + .5, W, (x, z, t, s, k) => bays.push([x, y, z, t, [s, 1, 1], NICHES[k % NICHES.length]]), Math.PI);
    row(mid, low ? (i ? 14 : 8) : i ? 7.6 : 6.4, (x, z, t, s, k) => { const q = .62 + .16 * rnd(); crown.push([x, y + 24, z, rnd() * TAU, [q, q * span(.95, 1.2), q], LEAVES[(k + i * 2) % 7]]); });
    const [x, z] = around(P, P.gate, mid + (i === P.rings - 1 ? .6 : 0)); gates.push([x, elevation(x, z) - .3, z, facing(P.gate), 1, 0xffffff]);
    if (i) for (const s of [-1, 1]) { const a = P.gate, b = r1 + (P.pitch - WALL.thick) / 2, [u, v] = [P.x + Math.cos(a) * b - Math.sin(a) * 7.2 * s, P.z + Math.sin(a) * b + Math.cos(a) * 7.2 * s]; beds.push([u, elevation(u, v) - .4, v, facing(a) + Math.PI / 2]); }
  }
  if (low) { many('bays', F.wallBay(fin, W, false), mat.gem, bays); await fin.rest(); many('gates', await smooth(F.gatehouse(fin, true), 0, { shade: .4 }), mat.gem, gates); } else {
  await fin.rest(); pair(many('bays', await smooth(F.wallBay(fin, W)), mat.gem, bays), many('bays-far', F.wallBay(rough, W, false), mat.plain, bays), 62);
  await fin.rest(); many('tops', F.wallTop(fin, W), mat.plain, tops); await fin.rest(); many('beds', F.planter(fin), mat.gem, beds);
  await fin.rest(); pair(many('gates', await smooth(F.gatehouse(fin, false), 0, { shade: .6 }), mat.gem, gates), many('gates-far', await smooth(F.gatehouse(rough, true), 0, { shade: .6 }), mat.plain, gates), 26); } // 粗的也留着宝龛、一样压暗：26 米外看得见
  const palace = F.crownPalace(fin, low); await fin.rest(); add('palace', await smooth(palace.geometry, 0, { shade: .55 }), mat.gem, P.x, P.y, P.z);
  if (!low) pair(root.getObjectByName('palace'), add('palace-far', F.crownPalace(rough, true).geometry, mat.plain, P.x, P.y, P.z), 80);
  // 垣上的行树（经「五百億龍王圍繞此垣，一一龍王雨五百億七寶行樹，莊嚴垣上」）和地上的行树
  await fin.rest(); many('wall-trees', N.tree(low ? 8 : 17, 3), mat.leaf, crown).renderOrder = 1;
  const dye = (i, part) => rgb(GROVE[(i * 3) % 7][part]).map((v, j) => v * DIM.grove[(i * 3) % 7][part][j]);
  const grove = TREES.map(([x, z], i) => { const s = 1.5 + .3 * rnd(); return [x, elevation(x, z) - .3, z, rnd() * TAU, [s, s * 1.05, s], dye(i, 1)]; }), stems = Float32Array.from(grove.flatMap((_, i) => dye(i, 0))), stemmed = (g) => { g.setAttribute('stem', new T.InstancedBufferAttribute(stems.slice(), 3)); return g; }; heroic(mat.leaf, fine, false);
  await fin.rest(); pair(many('trees', stemmed(N.tree(low ? 40 : 112, 7, 9)), mat.leaf, grove), many('trees-far', stemmed(N.tree(low ? 26 : 44, 4, 9)), mat.leaf, grove), low ? 30 : 70);
  await breathe(); signal?.throwIfAborted();

  // 龙王绕垣
  const long = N.dragon(low); long.setAttribute('run', new T.InstancedBufferAttribute(Float32Array.from(N.DRAGONS.flat()), 3)); long.setAttribute('hue', new T.InstancedBufferAttribute(Float32Array.from(N.DRAGONS.flatMap((_, i) => rgb([0x6f8fbc, 0xeae3d3, 0xb8776a, 0x86aa96, 0xd3ac62, 0x9a95be, 0xa5c4ca][i]))), 3)); long.instanceCount = low ? 4 : N.DRAGONS.length;
  const dragons = add('dragons', long, mat.make('dragon', `attribute float shine; attribute vec3 hue; varying vec3 col; varying float kd; varying vec2 sc; ${HEAD}${N.DRAGON_PATH}
    void main(){ float s=-position.z; vec3 c=course(s),f=normalize(course(s-.6)-course(s+.6)),r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r); kd=shine>1.5?shine-2.:shine; col=shine>1.5?color*hue:color; sc=vec2(s,atan(position.x,position.y));
      wpos=c+r*position.x+u*position.y; nrm=normalize(r*normal.x+u*normal.y+f*normal.z); gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`, `varying vec3 col; varying float kd; varying vec2 sc; ${HEAD}${AIR}
    void main(){ vec3 V=normalize(cameraPosition-wpos),N=normalize(nrm); if(dot(N,V)<0.) N=-N; float gem=step(.3,kd)*step(kd,.7),metal=step(.8,kd),D=distance(wpos,cameraPosition);
      vec2 q=vec2(sc.x*1.5,sc.y*3.2); q.x+=.5*mod(floor(q.y),2.); vec2 e=fract(q)-vec2(.5,.0); float sca=length(e*vec2(1.,.8)),edge=smoothstep(.38,.5,sca)*(1.-smoothstep(.5,.62,sca))*gem*step(0.,sc.x)*(1.-smoothstep(50.,150.,D)); // 鳞：每片边上一圈金
      vec3 R=reflect(-V,N); float fr=pow(1.-max(dot(N,V),0.),3.),key=max(dot(N,LAMP)*.72+.28,0.),lamp=max(0.,max(col.r,max(col.g,col.b))-1.02); vec3 c0=col*(1.-.35*gem*smoothstep(.0,.45,sca)*(1.-smoothstep(60.,160.,D)));
      vec3 c=c0*(around(N)+${'vec3(1.,.87,.68)'}*key*.72); c=mix(c,c0*mirror(R)*1.1+c*.2,metal*.8); c+=gem*(c0*.25+mirror(R)*(.08+.45*fr)); c=mix(c,vec3(.95,.62,.2)*(mirror(R)*.8+.3),edge*.8)+col*lamp*1.5;
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { vertexColors: true })); dragons.frustumCulled = false;
  root.add(incense(mat.make, low));

  // ---------- 二、四十九重宝宫 ----------
  const rows = F.tierRows(), palace49 = Tower.buildHero(T, low, { uniforms: { peek, clock }, made: await carved }); palace49.position.copy(Tower.SPOT); root.add(palace49); // 近的几间画细的、远的画粗的，都在这一件里（#783）
  // 远处的都换粗的（#716 收面数）：同一个轮廓，少圈数、少小件
  const both = (name, near, far, material, plain, r, list) => (low ? many(name, near, material, list) : pair(many(name, near, material, list), many(name + '-far', far(), plain, list), r));
  await fin.rest(); both('tower-lotus', await smooth(F.crownPetals(fin, low), null, { shade: .3 }), () => F.crownPetals(rough, true), mat.mani, mat.maniFar, 120, rows.filter((_, i) => i && i % 7 === 0).map((r, i) => [TOWER.x, r.y, TOWER.z, i * .3, [r.r, Math.max(r.r, 15), r.r], [0xc6cae4, 0xccd4e8, 0xd4deeb, 0xdde7ee, 0xe8eef0, 0xf5f4ee][i]]));
  await fin.rest(); add('tower-ends', await smooth(F.towerEnds(fin, low), null, { shade: .5 }), mat.mani, TOWER.x, 0, TOWER.z);
  await fin.rest(); both('tower-gates', await smooth(F.towerGate(fin, low), null, { shade: .6 }), () => F.towerGate(rough, true), mat.gem, mat.plain, 110, [0, 1, 2, 3].map((k) => [TOWER.x, 0, TOWER.z, k * Math.PI / 2]));
  await breathe(); signal?.throwIfAborted();

  // ---------- 三、八色渠、往上涌的水、四门外的花 ----------
  const pale = EIGHT.map((h) => tone.setHex(h).lerp(new T.Color(0xf1e9da), .5).getHex()), curb = N.curbs(fin, pale, low), flowerY = TOWER.y - 1.4;
  await fin.rest(); add('curbs', curb.geometry, mat.gem); await fin.rest(); many('curb-beads', new F.Form(fin).bead(0, 0, 0, .34, 0xffffff, F.GEM + F.TINT, 1, 6).done(), mat.gem, curb.beads.map(([x, z, y, k]) => [x, y, z, 0, 1, EIGHT[k]]));
  await fin.rest(); add('basin', N.basinRim(fin, BASIN.r - .6, 0xb4cbd8), mat.gem, TOWER.x, 0, TOWER.z); await fin.rest(); many('fall-rims', N.basinRim(fin, FLOWER_POOL - .8, 0xb4cbd8), mat.gem, FLOWER_AT.map(([x, z]) => [x, 0, z]));
  await fin.rest(); add('water', N.canals(EIGHT), mat.water).renderOrder = 1; await fin.rest(); add('fall-ponds', N.ponds(FLOWER_AT, FLOWER_POOL - .7, [0x8fc0d2]), mat.water).renderOrder = 1;
  await fin.rest(); add('risers', N.risers(EIGHT, low), mat.rise).renderOrder = 3; await fin.rest(); add('falls', N.falls(FLOWER_AT, flowerY), mat.fall).renderOrder = 3;
  await fin.rest(); both('gate-flowers', F.gateFlower(fin, low), () => F.gateFlower(rough, true), mat.gem, mat.plain, 110, FLOWER_AT.map(([x, z], i) => [x, flowerY, z, i, 1, new T.Color([0xf2d3cc, 0xffffff, 0xf4e5bf, 0xd6dcee][i]).multiply(tone.setRGB(...GATE_FAR[i]))]));
  const lilies = []; seedAt(31);
  for (let k = 0; k < CANAL.n; k++) for (const r of low ? [33, 54, 68, 82] : [31, 52, 66, 80]) { const [x, z] = around(TOWER, canalAngle(k, r) + span(-1, 1) / r, r); lilies.push([x, N.WATER_Y + .02, z, rnd() * TAU, span(.6, .95), [0xffffff, 0xf4d6cf, 0xf5e7c4, 0xd9e3ec][(k + r) % 4]]); }
  for (let i = 0; i < 18; i++) { const [x, z] = around(TOWER, i * 2.4, 14 + (i % 4) * 2.2); lilies.push([x, N.WATER_Y, z, rnd() * TAU, span(1, 1.6), [0xffffff, 0xf4d6cf, 0xf5e7c4][i % 3]]); }
  await fin.rest(); both('lilies', F.smallLotus(fin, low), () => F.lotusFar(rough), mat.gem, mat.plain, 60, lilies);

  // ---------- 四角宝柱 ----------
  await fin.rest(); many('pillars', await smooth(F.pillar(fin, low), 0, { shade: .5 }), mat.gem, PILLAR_AT.map(([x, z], i) => [x, 0, z, i * .7])); await fin.rest(); both('strings', F.strings(low), () => F.strings(true), mat.plain, mat.plain, 110, PILLAR_AT.map(([x, z], i) => [x, 0, z, i]));
  const kiosks = []; PILLAR_AT.forEach(([x, z], k) => { for (let i = 0; i < 9; i += low ? 3 : 1) for (let j = 0; j < 3; j++) { const n = 3, a = j / n * TAU + i * .5 + k, r = 3.3 - i * .1, s = 1.75 - i * .075; kiosks.push([x + Math.cos(a) * r, 9.4 + i * 8.7, z + Math.sin(a) * r, -a, s, [0xf4eee2, 0xb9cddb, 0xeee7d6, 0xc6d8cf, 0xe8d3a0, 0xccd3e4, 0xf4eee2][(i + j) % 7]]); } });
  await fin.rest(); both('kiosks', F.kiosk(rough), () => F.kioskFar(rough), mat.plain, mat.plain, 80, kiosks);

  // ---------- 四、七宝大师子座、宝帐；六、摩尼殿、师子床座 ----------
  await fin.rest(); add('throne', tinge(T, await smooth(F.throne(fin), 0, { shade: .6 }), SEAT, 1), mat.gem, THRONE.x, 0, THRONE.z); await fin.rest(); add('tent', tinge(T, await smooth(F.tentFrame(fin), 0, { shade: .5 }), SEAT, 1), mat.gem, THRONE.x, 0, THRONE.z); await fin.rest(); add('tent-net', F.tentNet(), mat.net).renderOrder = 2;
  await fin.rest(); both('bells', F.bell(), F.bellFar, mat.gem, mat.plain, 60, F.bells(low).map(([x, y, z, s]) => [x, y, z, 0, s]));
  await fin.rest(); add('mani-hall', await smooth(F.maniHall(fin, low), 0, { shade: .5 }), mat.gem, MANI.x, MANI.y, MANI.z); if (!low) pair(root.getObjectByName('mani-hall'), add('mani-far', await smooth(F.maniHall(rough, true, true), 0, { shade: .5 }), mat.plain, MANI.x, MANI.y, MANI.z), 170); await fin.rest(); add('lion-seat', await smooth(F.lionSeat(fin), 0, { shade: .55 }), mat.gem, MANI.x, MANI.y, MANI.z);

  // ---------- 远处的宝宫：走不到、飞不到的地方（#718 的远景做好以后可以换） ----------
  seedAt(97); const far = Array.from({ length: low ? 6 : 12 }, (_, i) => { const a = i * 2.39996 + .4, r = FAR_FROM + 90 + 620 * ((i * .618) % 1), s = span(.75, 1.5); return [Math.cos(a) * r, span(-60, 30) + r * .05, Math.sin(a) * r, rnd() * TAU, s, [0xfaf0dd, 0xf3e6e0, 0xe2ebf1, 0xfaf3e2, 0xe6e6f1][i % 5]]; });
  await fin.rest(); many('far-palaces', F.farPalace(rough), mat.plain, far).frustumCulled = false;

  // ---------- 云、光、花 ----------
  seedAt(61); const puffs = far.flatMap(([x, y, z, , s]) => [[x, y - 26 * s, z, 78 * s], [x + span(-60, 60), y - 34 * s, z + span(-60, 60), 62 * s]]);
  SHORE.forEach(([x, z], i) => { const [u, v] = SHORE[(i + 1) % SHORE.length]; for (const t of low || i % 2 ? [.5] : [0, .5]) { const px = x + (u - x) * t, pz = z + (v - z) * t, k = 1 + 13 / Math.hypot(px, pz), y = elevation(px, pz); puffs.push([px * k, y - span(9, 13), pz * k, span(15, 22)]); if (!low && !t) puffs.push([px * (k + .08), y - span(18, 26), pz * (k + .08), span(28, 38)]); } });
  puffs.sort((a, b) => Math.hypot(b[0], b[2]) - Math.hypot(a[0], a[2])); root.add(clouds(puffs, mat.make));
  const lights = [[THRONE.x, THRONE.height + 5.2, THRONE.z, 9, 0], [MANI.x, MANI.y + 11, MANI.z, 9, 0], /* 两张弥勒座上的光：座空着 */ [TOWER.x, F.PEARL_Y, TOWER.z, 10, 1], [TOWER.x, TOWER.top + 6, TOWER.z, 9, 4], [TOWER.x, 92, TOWER.z - 40, 120, 0], [P.x, P.y + palace.top, P.z, 6, 0], [THRONE.x, THRONE.tent + 3.6, THRONE.z, 4, 0], [MANI.x, MANI.y + 43, MANI.z, 11, 1], ...TENT_POSTS.map(([x, z]) => [x, 19.4, z, 2.6, 0]), ...PILLAR_AT.map(([x, z]) => [x, 91.4, z, 5, 4]), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [THRONE.x + a * 6.1, 12.4, THRONE.z + b * 6.1, 3.2, 2])];
  root.add(glows(lights, mat.make), petals(low ? 80 : 160, mat.make));

  const heroes = createHeroes({ root, lowPower: low, signal, bring, after, uniforms: fine, ...(low && { most: 191200 }) }), own = { peek, clock }; // 手机留 6,800 面给出口的光和自己。走近时换上高精度的（#783）：地上的行树、七宝大师子座和宝帐
  heroes.add(planted({ key: '行树', file: 'tree-hero.js', form: 'grove', own, near: 20, far: 26, fade: 1100, tiers: { hero: { slots: 2, faces: 60000 }, mid: { slots: 2, faces: 15500 } }, spots: grove.map(([x, y, z, turn, scale], i) => ({ x, y, z, turn, scale, pair: (i * 3) % 7 })) }));
  heroes.add(whole({ key: '宝座宝帐', file: 'tushita-seat-hero.js', own, at: { x: THRONE.x, y: 0, z: THRONE.z }, reach: [9, 24, 9], near: 26, far: 31, fade: 900, tiers: { hero: { slots: 1, faces: 60000 }, mid: { slots: 1, faces: 23500 } }, was: () => root.children.filter((o) => /^(throne|tent|tent-net|bells|bells-far)$/.test(o.name)) }));
  if (!low) heroes.soon(async () => (await import('./native-hero.js')).pillars({ at: PILLAR_AT, was: () => root.children.filter((o) => /^(pillars|strings|strings-far|kiosks|kiosks-far)$/.test(o.name)) })); // 四角宝柱（#783）；手机的面数已经满了，不换
  // 八色渠（#783）：场景到齐以后在背后取远处用的那一份，照网点浮出来，替掉 curbs、curb-beads（外头断开、宽也对不上）；身边最近的 2 段再换细的。飞在宝宫旁边时离地远过 far，渠自己就用远的，让宝宫先用面数
  const rise = { value: 0 }, named = (...names) => root.children.filter((o) => names.includes(o.name)); let canal = null, gone = false, seen = null;
  heroes.soon(async () => {
    const C = await import('./canal-hero.js'), kit = C.loadFar(T, { low, uniforms: own, fade: fading(fine), rise }); if (!gone) await bring?.(kit.meshes, []); if (gone || signal?.aborted) { kit.dispose(); throw new Error('已经离开'); } root.add(...kit.meshes); canal = C;
    heroes.add({ key: '宝花', near: 38, far: 43, fade: 1100, tiers: { hero: { slots: 1, faces: 19600 }, mid: { slots: 1, faces: 2700 } }, spots: C.BLOOMS, load: async ({ tier, slots, uniforms, away }) => { const rough = tier !== 'hero'; return worn(C.loadBloom(T, { low: rough, slots, uniforms: own, fade: fading(uniforms), made: await away(...C.WORK, rough) }), named('gate-flowers', 'gate-flowers-far'), uniforms); } });
    return planted({ key: '八色渠', file: 'canal-hero.js', own, near: 10, far: 13, fade: 900, tiers: { hero: { slots: 2, faces: 33000 }, mid: { slots: 1, faces: 2200 } }, spots: C.REACHES });
  });
  const surface = (tms) => { const dt = seen === null ? 0 : tms - seen; seen = tms; if (!canal || rise.value >= 1) return; rise.value = Math.min(1, rise.value + Math.min(60, Math.max(0, dt)) / 900); if (rise.value < 1) return; canal.tuck(root.getObjectByName('water').geometry); for (const o of named('curbs', 'curb-beads')) { o.removeFromParent(); o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); } };
  const devas = createTushitaDevas({ lowPower: low, renderer, scene, peek }); root.add(devas.group); // 座前听法的五位（#785）：进场后才下载
  return {
    root, heroes, npcs: devas.group, devas,
    update(tms, at, camera) { heroes.update(tms, at, camera); devas.update(tms, at, camera); surface(tms); clock.value = (tms / 1000) % 3600; const eye = camera?.isCamera ? EYE.setFromMatrixPosition(camera.matrixWorld) : at; if (eye) palace49.userData.update(eye, tms); if (at) { peek.value.set(at.x, at.y, at.z, 1); sort(at); } else peek.value.w = 0; },
    dispose() {
      gone = true; devas.dispose(); heroes.dispose(); root.removeFromParent(); Object.assign(scene, look); delete scene.userData.ground; const done = new Set(), free = (o) => { if (o?.dispose && !done.has(o)) { done.add(o); o.dispose(); } };
      root.traverse((o) => { free(o.geometry); if (o.isInstancedMesh) free(o); if (o.material) { for (const u of Object.values(o.material.uniforms || {})) if (u?.value?.isTexture && u.value !== finishTexture()) free(u.value); free(o.material); } });
    },
  };
}
// 做一大段停一下，不让页面卡住太久
const breathe = () => new Promise((r) => setTimeout(r, 0));
