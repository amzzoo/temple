# 那烂陀贴图来源

贴图取自 Poly Haven，采用 [CC0 1.0](https://polyhaven.com/license)。从官方 1K Diffuse、OpenGL Normal 、ARM 绿色粗糙度和 AO 文件缩成 512 × 512 WebP，随站点提供。石材、砖和木作的色图去色、提亮，以保留现有几何的顶点配色。

| 站内名称 | 来源 | 作者 | 通道 |
| --- | --- | --- | --- |
| brick | [Red Bricks 02](https://polyhaven.com/a/red_bricks_02) | Rob Tuytel | 色图、法线、粗糙度 |
| ground | [Dry Ground 01](https://polyhaven.com/a/dry_ground_01) | Rob Tuytel | 色图、法线、粗糙度 |
| stone | [Old Sandstone 02](https://polyhaven.com/a/old_sandstone_02) | Dimitrios Savva | 色图、法线、粗糙度、环境光遮蔽 |
| paving | [Monastery Stone Floor](https://polyhaven.com/a/monastery_stone_floor) | Amal Kumar | 色图、法线、粗糙度、环境光遮蔽 |
| wood | [Wood Plank Wall](https://polyhaven.com/a/wood_plank_wall) | Dimitrios Savva | 色图、法线、粗糙度 |

`sumeru-rock.webp` 不是照片：须弥山石壁的晶柱，由 `scripts/sumeru-rock.py` 算出来（R、G 法线，B 明暗），只有须弥山用，到了那里才下载。

`borobudur-relief.webp` 不是照片：婆罗浮屠的浮雕高低图（五幅长的、十七幅小景、一个兽面、三条花边），由 `scripts/borobudur-relief.py` 算出来，构图自己设计，没有临摹照片；人都没有五官，没有佛像。法线和凹处的暗到了那里才在显卡上算一次（`borobudur-relief.js`）。只有婆罗浮屠用，约 374 KB。

`gijjhakuta-*.webp` 不是照片：灵鹫山的远山、王舍城的屋墙和屋顶、石和土的细纹，由 `art/vista/gijjhakuta.py` 算出来、画出来，没有用照片；到了那里才下载。
