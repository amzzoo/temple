# 唐式比丘（#785）

什么时候读：改佛光寺、唐招提寺的比丘，或者接下一位生成的人物之前。衣着和动作的依据在 [scene-people.md](../../../docs/sutra/figures/scene-people.md) 第 3、11 节；脸、体型、衣褶、颜色深浅都是【设计】。

底子是 Tripo 生成的 `tang-003`（分支 `experiment/669-tripo-models` 的 `experiments/tripo-models/tang-003/`），付费套餐，可以公开使用。双手换成 `art/figures/bhikkhu/` 那几位的（MakeHuman，CC0）：**原来的手每只六根手指**。

```bash
python art/figures/tang-monk/build.py <tang-near.glb> <工作文件夹> <blender.exe> <白模文件夹>   # 约两分半钟 → public/models/bhikkhu-tang*
python art/figures/tang-monk/pack.py <工作文件夹>      # 只改颜色、袈裟的条、环时，跑这一步就够
```

| 档 | 做什么 |
|---|---|
| `read_glb.py`、`prep.py` | 读模型和贴图；身高改成 1.70 米，对到现有的 33 根骨头上，外八字的鞋转正，衣摆跟腿的权重重算 |
| `build.py`、`lods.py` | 去掉原来的手，磨平袖口，接上新手，四指并拢（`close`）；最远一档的头、鞋换成壳；减成三档（近不到两万面，中不到五千，远不到八百），重新摊贴图 |
| `bake.py` | 从原模型把颜色、衣褶抄到新的贴图上 |
| `robe.py` | 在贴图上修：袈裟画成七条（一长一短相间，有边），左肩原来的金属扣换成木环，红裤改成裙的颜色，手的肤色照脸颊 |
| `face.py` | 不开浏览器看脸：`python face.py 出图.jpg '{"young":1,"width":.7,"long":-1}' '{"old":1,"width":-.5,"long":.7}'`。变形的数字在 `public/scene3d/bhikkhu-face.js`：下巴、颧骨、鼻、眼角、眼袋推拉几毫米，法线跟着转；皱纹、灰白的短发茬在着色器里画 |
| `head.py` | 南亚比丘的头：从同一张脸变形（`bhikkhu-face.js` 的 `SOUTH`、`KIN`），沿颈根切下来，颈口的法线、明暗照 `art/figures/bhikkhu/` 那个身体接上，写成 `public/models/bhikkhu-south*`（远中一档约 30 KB，近档约 75 KB）：`PYTHONUTF8=1 python head.py <blender.exe>` |
| `wool.py`、`pose.mjs` | 桑耶的厚毛料披单：`python wool.py <工作文件夹> <blender.exe>`。合掌的姿势摆好，在上面做布料模拟，再减成三档；档头的 `back` 把每根骨头换回站直的样子 |
| `pack.py` | 写档。远中两档约 200 KB，近档约 460 KB，走近才下载 |

接下一位时先数手指、脚趾，看背后的条数，再看左右两只鞋的贴图是不是叠在一起。肤色、衣色、身高、脸的宽窄在各处的 `*-monks.js` 里调，不用重做模型。
