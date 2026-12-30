// 静山寺 · 兜率天的画面（#716）。位置和尺寸只从 shared/tushita.js 读；经文依据、哪些是设计见 docs/sutra/places/tushita.md。
// 照《观弥勒菩萨上生兜率天经》：七重垣的宝宫、浮在空中的四十九重宝宫、八色琉璃渠和往上涌的水、四门外的四朵花、四角宝柱、大师子座和宝帐、摩尼殿。
// 全部在程序里拼，没有要下载的模型。人物还没有做：弥勒的师子床座、七宝大师子座都空着，栏楯间的天子天女、花上的天女、持拂的宝女也没有。
// 人物、镜头、点地面由 realm.js 做。能走的地方，膝盖到头顶之间只有共享地图里挡路的东西。
import * as T from '../vendor/three.module.min.js';
import { elevation, PALACE, WALL, WALL_OUT, wallRing, TOWER, BASIN, CANAL, canalAngle, around, FLOWER_AT, FLOWER_POOL, PILLAR_AT, PILLAR_R, THRONE, TENT_POSTS, MANI, MANI_POSTS, TREES, SHORE, FAR_FROM } from '../shared/tushita.js';
import { createFinish, finishTexture } from './finish.js';
import { noiseTexture } from './yama-light.js';
import { TAU, rgb, rnd, seedAt, span } from './yama-forms.js';
import { AIR, EIGHT, HEAD, OUT, materials, dome, clouds, glows, petals, incense } from './tushita-light.js';
import * as F from './tushita-forms.js';
import * as N from './tushita-nature.js';

const tone = new T.Color(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), M = new T.Matrix4(), POS = new T.Vector3(), SIZE = new T.Vector3();
const LEAVES = [0xf2a93c, 0xf07f98, 0x5fc7a8, 0xfbe3d2, 0x79b8f2, 0xe8604f, 0xc9a2f2]; // 七宝行树：一棵一色（设计）

export async function buildScene({ scene, renderer, lowPower: low, signal }) {
  signal?.throwIfAborted(); seedAt(11);
  const fin = createFinish({ renderer, lowPower: low, bevel: .09 }), peek = { value: new T.Vector4() }, clock = { value: 0 }, root = new T.Group(); root.name = 'tushita';
  const mat = materials({ peek, clock, grain: { value: noiseTexture() }, finTex: { value: finishTexture() } }, low), look = { background: scene.background, fog: scene.fog };
  scene.background = null; scene.fog = null; scene.userData.ground = { elevation, light: { dir: [-.40, .60, .69], cast: .3, soft: .5 } }; scene.add(root); // ground：访客脚下的影子（#701）照它贴着坡
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; }
  const soft = new T.DirectionalLight(0xfff1da, 1.7); soft.position.set(-.40, .60, .69); root.add(new T.HemisphereLight(0xf2f7ff, 0xd9c2b4, 1.9), soft); // 只照访客

  const add = (name, geometry, material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); root.add(m); return m; };
  const smooth = (g, ground = null, o = {}) => fin.polish(g, { ground, refine: 0, shade: .7, voxels: 2.5e5, ...o });
  // 同样的构件一次画：list = [x, y, z, 转角, 大小 或 [宽, 高, 深], 颜色]
  const many = (name, geometry, material, list) => {
    const m = new T.InstancedMesh(geometry, material, list.length); m.name = name;
    list.forEach(([x, y, z, turn = 0, size = 1, hex], i) => { const s = Array.isArray(size) ? size : [size, size, size]; m.setMatrixAt(i, M.compose(POS.set(x, y, z), Q.setFromAxisAngle(UP, turn), SIZE.set(...s))); if (hex !== undefined) m.setColorAt(i, tone.setHex(hex)); });
    m.computeBoundingSphere(); root.add(m); return m;
  };

  // ---------- 天、地 ----------
  root.add(dome(mat.make));
  const feet = [...TREES.map(([x, z]) => [x, z, 1, 2.6, .8]), ...PILLAR_AT.map(([x, z]) => [x, z, PILLAR_R, 3.5, .9]), ...TENT_POSTS.map(([x, z]) => [x, z, 1, 1.6, .8]), ...MANI_POSTS.map(([x, z]) => [x, z, 1.2, 1.8, .75]), ...FLOWER_AT.map(([x, z]) => [x, z, FLOWER_POOL, 1.6, .7]), [PALACE.x, PALACE.z, WALL_OUT, 5, .85], [THRONE.x, THRONE.z, 8.4, 3.6, .95], [MANI.x, MANI.z, MANI.seat, 3, .8], [TOWER.x, TOWER.z, BASIN.r, 1.6, .7]];
  mat.ground.uniforms.foot.value = N.footMap(feet.filter((f) => f[0] !== PALACE.x)); add('ground', N.land(), mat.ground);

  // ---------- 一、宝宫和七重垣 ----------
  const P = PALACE, facing = (a) => Math.PI / 2 - a; // 本来朝 +z 的，转到朝着 a 这个方向
  add('walls', smooth(F.wallBody(fin, low), null, { shade: 0 }), mat.gem);
  const bays = [], tops = [], crown = [], gates = [], beds = [], W = low ? 8.6 : 6.3;
  for (let i = 0; i < P.rings; i++) {
    const { r0, r1 } = wallRing(i), mid = (r0 + r1) / 2, y = elevation(P.x + mid, P.z) - .4, g = Math.asin(10.6 / mid);
    const row = (r, w, put, turn = 0) => { const n = Math.round((TAU - 2 * g) * r / w), da = (TAU - 2 * g) / n; for (let k = 0; k < n; k++) { const a = P.gate + g + (k + .5) * da; put(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r, facing(a) + turn, 2 * r * Math.tan(da / 2) / w, k); } };
    if (!i) row(r1 - .5, W, (x, z, t, s, k) => bays.push([x, y, z, t, [s, 1, 1], F.SEVEN[(k * 3 + 2) % 7]])); else row(r1 - .5, W, (x, z, t, s) => tops.push([x, y, z, t, [s, 1, 1]]));
    if (i === P.rings - 1) row(r0 + .5, W, (x, z, t, s, k) => bays.push([x, y, z, t, [s, 1, 1], F.SEVEN[(k * 3 + 2) % 7]]), Math.PI);
    row(mid, low ? (i ? 14 : 8) : i ? 7.6 : 6.4, (x, z, t, s, k) => { const q = .62 + .16 * rnd(); crown.push([x, y + 24, z, rnd() * TAU, [q, q * span(.95, 1.2), q], LEAVES[(k + i * 2) % 7]]); });
    const [x, z] = around(P, P.gate, mid + (i === P.rings - 1 ? .6 : 0)); gates.push([x, elevation(x, z) - .3, z, facing(P.gate), 1, F.SEVEN[(i * 2 + 5) % 7]]);
    if (i) for (const s of [-1, 1]) { const a = P.gate, b = r1 + (P.pitch - WALL.thick) / 2, [u, v] = [P.x + Math.cos(a) * b - Math.sin(a) * 7.2 * s, P.z + Math.sin(a) * b + Math.cos(a) * 7.2 * s]; beds.push([u, elevation(u, v) - .4, v, facing(a) + Math.PI / 2]); }
  }
  many('bays', smooth(F.wallBay(fin, W)), mat.gem, bays); many('tops', F.wallTop(fin, W), mat.gem, tops); many('gates', smooth(F.gatehouse(fin, low), 0, { shade: .4 }), mat.gem, gates); many('beds', F.planter(fin), mat.gem, beds);
  const palace = F.crownPalace(fin, low); add('palace', smooth(palace.geometry, 0, { shade: .35 }), mat.gem, P.x, P.y, P.z);
  // 垣上的行树（经「五百億龍王圍繞此垣，一一龍王雨五百億七寶行樹，莊嚴垣上」）和地上的行树
  many('wall-trees', N.tree(low ? 12 : 18, 3), mat.leaf, crown);
  many('trees', N.tree(low ? 48 : 112, 7, 9), mat.leaf, TREES.map(([x, z], i) => { const s = 1.5 + .3 * rnd(); return [x, elevation(x, z) - .3, z, rnd() * TAU, [s, s * 1.05, s], LEAVES[(i * 3) % 7]]; }));
  await breathe(); signal?.throwIfAborted();

  // 龙王绕垣
  const long = N.dragon(low); long.setAttribute('run', new T.InstancedBufferAttribute(Float32Array.from(N.DRAGONS.flat()), 3)); long.setAttribute('hue', new T.InstancedBufferAttribute(Float32Array.from(N.DRAGONS.flatMap((_, i) => rgb([0x2f6fe8, 0xf4ede0, 0xe04a4a, 0x2fae84, 0xf0a63a, 0x8f6cf0, 0x46c6e0][i]))), 3)); long.instanceCount = low ? 4 : N.DRAGONS.length;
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
  const rows = F.tierRows(), storey = (r, i) => [TOWER.x, r.y, TOWER.z, i * .052, [r.r, r.h, r.r], tone.setHex(F.TIER_HUES[Math.min(6, Math.floor(i / 7))]).lerp(new T.Color(F.TIER_HUES[Math.min(6, Math.floor(i / 7) + 1)]), (i % 7) / 7).getHex()], cut = low ? 0 : 14;
  if (cut) many('tiers', smooth(F.tier(fin, 16, !low), null, { shade: .55 }), mat.mani, rows.slice(0, cut).map(storey)); many('tiers-high', smooth(F.tier(fin, low ? 10 : 12, false), null, { shade: .55 }), mat.mani, rows.slice(cut).map((r, i) => storey(r, i + cut)));
  many('tower-lotus', smooth(F.crownPetals(fin, low), null, { shade: .3 }), mat.mani, rows.filter((_, i) => i && i % 7 === 0).map((r, i) => [TOWER.x, r.y, TOWER.z, i * .3, [r.r, Math.max(r.r, 15), r.r], [0xb9a4ff, 0xa9b4ff, 0x9cc4ff, 0xa8dcff, 0xc4ecff, 0xeaf6ff][i]]));
  add('tower-ends', smooth(F.towerEnds(fin, low), null, { shade: .5 }), mat.mani, TOWER.x, 0, TOWER.z);
  many('tower-gates', smooth(F.towerGate(fin), null, { shade: .6 }), mat.gem, [0, 1, 2, 3].map((k) => [TOWER.x, 0, TOWER.z, k * Math.PI / 2]));
  await breathe(); signal?.throwIfAborted();

  // ---------- 三、八色渠、往上涌的水、四门外的花 ----------
  const curb = N.curbs(fin, EIGHT, low), flowerY = TOWER.y - 1.4;
  add('curbs', curb.geometry, mat.gem); many('curb-beads', new F.Form(fin).bead(0, 0, 0, .34, 0xffffff, F.GEM + F.TINT, 1, 6).done(), mat.gem, curb.beads.map(([x, z, y, k]) => [x, y, z, 0, 1, EIGHT[k]]));
  add('basin', N.basinRim(fin, BASIN.r - .6, 0x2f62d6), mat.gem, TOWER.x, 0, TOWER.z); many('fall-rims', N.basinRim(fin, FLOWER_POOL - .8, 0x3f8fe0), mat.gem, FLOWER_AT.map(([x, z]) => [x, 0, z]));
  add('water', N.canals(EIGHT), mat.water); add('fall-ponds', N.ponds(FLOWER_AT, FLOWER_POOL - .7, [0x4fb6ea]), mat.water);
  add('risers', N.risers(EIGHT, low), mat.rise).renderOrder = 3; add('falls', N.falls(FLOWER_AT, flowerY), mat.fall).renderOrder = 3;
  many('gate-flowers', F.gateFlower(fin, low), mat.gem, FLOWER_AT.map(([x, z], i) => [x, flowerY, z, i, 1, [0xffa9c0, 0xffffff, 0xffdf9a, 0xc9b4ff][i]]));
  const lilies = []; seedAt(31);
  for (let k = 0; k < CANAL.n; k++) for (const r of low ? [33, 54, 68, 82] : [31, 50, 58, 66, 74, 84]) { const [x, z] = around(TOWER, canalAngle(k, r) + span(-1, 1) / r, r); lilies.push([x, N.WATER_Y + .02, z, rnd() * TAU, span(.6, .95), [0xffffff, 0xffb9cc, 0xffe2a0, 0xcfe0ff][(k + r) % 4]]); }
  for (let i = 0; i < 18; i++) { const [x, z] = around(TOWER, i * 2.4, 14 + (i % 4) * 2.2); lilies.push([x, N.WATER_Y, z, rnd() * TAU, span(1, 1.6), [0xffffff, 0xffb9cc, 0xffe2a0][i % 3]]); }
  many('lilies', F.smallLotus(fin), mat.gem, lilies);

  // ---------- 四角宝柱 ----------
  many('pillars', smooth(F.pillar(fin, low), 0, { shade: .5 }), mat.gem, PILLAR_AT.map(([x, z], i) => [x, 0, z, i * .7])); many('strings', F.strings(low), mat.gem, PILLAR_AT.map(([x, z], i) => [x, 0, z, i]));
  const kiosks = []; PILLAR_AT.forEach(([x, z], k) => { for (let i = 0; i < 9; i += low ? 3 : 1) for (let j = 0; j < (i % 2 ? 3 : 4); j++) { const n = i % 2 ? 3 : 4, a = j / n * TAU + i * .5 + k, r = 3.3 - i * .1, s = 1.75 - i * .075; kiosks.push([x + Math.cos(a) * r, 9.4 + i * 8.7, z + Math.sin(a) * r, -a, s, [0xf07f98, 0x3f86ea, 0xf3f7ff, 0x3fb99a, 0xf2a93c, 0x9a7cf0, 0xe8604f][(i + j) % 7]]); } });
  many('kiosks', F.kiosk(fin), mat.gem, kiosks);

  // ---------- 四、七宝大师子座、宝帐；六、摩尼殿、师子床座 ----------
  add('throne', smooth(F.throne(fin), 0, { shade: .4 }), mat.gem, THRONE.x, 0, THRONE.z); add('tent', smooth(F.tentFrame(fin), 0, { shade: .5 }), mat.gem, THRONE.x, 0, THRONE.z); add('tent-net', F.tentNet(), mat.net).renderOrder = 2;
  many('bells', F.bell(), mat.gem, F.bells(low).map(([x, y, z, s]) => [x, y, z, 0, s]));
  add('mani-hall', smooth(F.maniHall(fin, low), 0, { shade: .25 }), mat.gem, MANI.x, MANI.y, MANI.z); add('lion-seat', smooth(F.lionSeat(fin), 0, { shade: .4 }), mat.gem, MANI.x, MANI.y, MANI.z);

  // ---------- 远处的宝宫：走不到、飞不到的地方（#718 的远景做好以后可以换） ----------
  seedAt(97); const far = Array.from({ length: low ? 8 : 18 }, (_, i) => { const a = i * 2.39996 + .4, r = FAR_FROM + 90 + 620 * ((i * .618) % 1), s = span(.75, 1.5); return [Math.cos(a) * r, span(-60, 30) + r * .05, Math.sin(a) * r, rnd() * TAU, s, [0xffe9d2, 0xffd9dc, 0xdcebff, 0xfff4dc, 0xe6ddff][i % 5]]; });
  many('far-palaces', F.farPalace(fin), mat.gem, far).frustumCulled = false;

  // ---------- 云、光、花 ----------
  seedAt(61); const puffs = far.flatMap(([x, y, z, , s]) => [[x, y - 26 * s, z, 78 * s], [x + span(-60, 60), y - 34 * s, z + span(-60, 60), 62 * s]]);
  SHORE.forEach(([x, z], i) => { const [u, v] = SHORE[(i + 1) % SHORE.length]; for (const t of low ? [.5] : [0, .5]) { const px = x + (u - x) * t, pz = z + (v - z) * t, k = 1 + 13 / Math.hypot(px, pz), y = elevation(px, pz); puffs.push([px * k, y - span(9, 13), pz * k, span(15, 22)]); if (!low) puffs.push([px * (k + .08), y - span(18, 26), pz * (k + .08), span(24, 34)]); } });
  puffs.sort((a, b) => Math.hypot(b[0], b[2]) - Math.hypot(a[0], a[2])); root.add(clouds(puffs, mat.make));
  const lights = [[TOWER.x, F.PEARL_Y, TOWER.z, 13, 1], [TOWER.x, TOWER.top + 6, TOWER.z, 9, 4], [TOWER.x, 92, TOWER.z - 40, 120, 0], [P.x, P.y + palace.top, P.z, 6, 0], [THRONE.x, THRONE.tent + 3.6, THRONE.z, 4, 0], [MANI.x, MANI.y + 43, MANI.z, 11, 1], ...TENT_POSTS.map(([x, z]) => [x, 19.4, z, 2.6, 0]), ...PILLAR_AT.map(([x, z]) => [x, 91.4, z, 5, 4]), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [THRONE.x + a * 6.1, 12.4, THRONE.z + b * 6.1, 3.2, 2])];
  root.add(glows(lights, mat.make), petals(low ? 80 : 160, mat.make));

  
  return {
    root,
    update(tms, at) { clock.value = (tms / 1000) % 3600; if (at) { peek.value.set(at.x, at.y, at.z, 1); } },
    dispose() {
      root.removeFromParent(); Object.assign(scene, look); delete scene.userData.ground; const done = new Set(), free = (o) => { if (o?.dispose && !done.has(o)) { done.add(o); o.dispose(); } };
      root.traverse((o) => { free(o.geometry); if (o.isInstancedMesh) free(o); if (o.material) { for (const u of Object.values(o.material.uniforms || {})) if (u?.value?.isTexture && u.value !== finishTexture()) free(u.value); free(o.material); } });
    },
  };
}
// 做一大段停一下，不让页面卡住太久
const breathe = () => new Promise((r) => setTimeout(r, 0));
