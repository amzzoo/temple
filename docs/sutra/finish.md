# 天上场景的收工核对表（#712）

维护者（2026-12）看了须弥山、忉利天：「之前积累的优化好像都没有用……圆滑法线，倒角，阴影，贴图一些变化……虽然天界没有脏乱差的贴图，但是他们也不可能是均匀的色块」。每个天上场景发布前照下表核对一遍。共用的做法在 `public/scene3d/finish.js`；光影的经文依据在 `docs/sutra/light.md`。

「那烂陀寺」一栏是已有的做法；四个场景两栏写的是 #712 动手以前 → 以后。有 = 做了，无 = 没有，半 = 只做了一部分，— = 用不着。

| 核对 | 那烂陀寺在哪里 | 须弥山 | 忉利天 | 夜摩天 | 龙宫 |
|---|---|---|---|---|---|
| 1 倒角：直角边留一道亮边 | `bevel.js` | 无 | 无 → 有 | 无 → 有 | 无 → 有 |
| 2 圆滑法线：圆的圆、棱留住 | `materials.js`、`fx_smooth` | 半 | 无 → 有 | 半 → 有 | 半 → 有 |
| 3 凹处、相接处压暗 | `contact.js`、`fx_indoorShade` | 半（有实时影子） | 半（只有地面）→ 有 | 半（只有地面）→ 有 | 半（只有地面）→ 有 |
| 4 颜色有深浅，同样的构件一件和一件不同 | `variation.js`、`brick-tone.js` | 有 | 半 → 有 | 半 → 有 | 半 → 有 |
| 5 近看有纹理：纹脉、层纹、磨砂 | `photo-textures.js`、`normal-map.js` | 有 | 无 → 有 | 无 → 有 | 无 → 有 |
| 6 反光映得出有明有暗的四周 | `environment.js`、`pbr-distance.js` | 有 | 半 → 有 | 有（算式） | 有（算式） |
| 7 薄边透光，边上带另一色 | — | 无 | 无 → 有 | 半 → 有 | 无 → 有 |
| 8 地面有刻痕、有起伏，不是一片色 | `ground-mix.js`、`ground-tiling.js`、`relief.js` | 有 | 半 → 有 | 有 | 有 |
| 9 远近两种精细，远处不闪 | `near-far.js`、`lens.js` | 有 | 有 | 无（面少） | 半 |
| 10 影子：建筑烘进顶点色；天人、天王没有影子 | `shadow-depth.js` | 有 | 无 → 有 | 无 → 有 | 无 → 有 |
| 11 洁净：没有污渍、青苔、风化 | `weathering.js` **不要用** | 有 | 有 | 有 | 有 |
| 12 颜色照经文的宝；没写的标「设计」 | — | 有 | 有 | 有 | 有 |
| 13 一般 ≤ 32 万面，手机 ≤ 20 万面；量过每格毫秒的前后 | `render-test.js` | 看各自的测试 | 同左 | 同左 | 同左 |
| 14 近景、中景、全景各一张前后对比，自己看过 | — | | | | |

## 怎么接

```js
import { createFinish, FIN_GLSL } from './finish.js';
const fin = createFinish({ renderer, lowPower });
for (const q of fin.box(x0, y0, z0, x1, y1, z1)) mould.quad(...q, 颜色);   // 倒角；第四点等于第三点的是三角形，quad 要丢掉没有面积的
const g = fin.polish(mould.done(), { ground: 0 });                         // 圆滑法线 + 压暗；.bin 模型用 { refine: 0 }
const mat = fin.dress(new T.MeshStandardMaterial({ vertexColors: true })); // 纹理、金银、薄边；放在自己的 onBeforeCompile 之后
const env = fin.reflections({ zenith, sky, horizon, ground }); scene.environment = env.texture; // 离开时 env.dispose()
```

- 自己写着色器的（夜摩天、龙宫）：`uniforms.finTex = { value: fin.texture }`，片段着色器加 `FIN_GLSL`，调 `finTone(颜色, 世界坐标)`，再用 `finRough`、`finBend`、`finRim`、`finClear`。
- `polish` 会放掉传进来的几何，回传新的；`ground` 是地面的高，悬空的、挖下去的传 `null`。叶、花这类自己写好法线的不要过 `polish`。
- 远处的粗版本从没有倒角的几何并点：`polish(coarse(…), { shade: 0 })`。先倒角再并点，面数会多几倍。
- 压暗乘在顶点颜色上，颜色超过 1 的（自己发光）不压。金、银照颜色认，所以金银要用偏黄、偏蓝白的那几个色。
- 细的栏杆、铃、珠：给 `{ refine: 0 }`。很大的平地（几百米）不要过 `polish`，在地面着色器里做；`finCarve` 刻线，`finBody` 画访客淡淡的倒影。

## 前后对比（2026-12-30）

每两行一处，上前下后；左近景、中中景、右全景。依次是忉利天、夜摩天、龙宫。

![收工前后对比](finish.jpg)
