# 静山寺 3D 方法实测 · 婆罗浮屠石狮

[按任务选用的工作卡](SKILL.md) · [实验文件](../../../experiments/787-lion-trial/) · [前期调研](https://github.com/amzzoo/temple/blob/0d0777790107b54a168d1243784c25dd45b744ee/experiments/787-lighting/skills.md)

**建议保留固定机位白模、四足接触检查和贴图开关。** 这次重塑让蹲姿和胸鬃更连贯，近景法线能读出眉弓和嘴唇，但眼球仍像突出的几何块，鬃毛排列偏整齐。原版卷鬃的装饰性更强。下一版优先雕眼窝、分开上下眼睑，再考虑提高纹理分辨率。仅作为对照样件，尚未用于线上。

![左为原型，右为重塑后带贴图，材质也有差异](../../../experiments/787-lion-trial/oblique.jpg)

## 怎样提取

从 arjun988 的 [任务分派](https://github.com/arjun988/blender-skills/blob/main/.claude/skills/blender-director/SKILL.md)、[参考图匹配](https://github.com/arjun988/blender-skills/blob/main/.claude/skills/references/reference-image-match.md)和[验收](https://github.com/arjun988/blender-skills/blob/main/.claude/skills/qa-review/SKILL.md)提取先定视角、看轮廓、再加细节的顺序。从 EL4CTEO 的[雕刻](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-sculpting/SKILL.md)、[优化](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-game-optimization/SKILL.md)、[烘焙](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-texture-baking/SKILL.md)和[资产检查](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-asset-qa/SKILL.md)提取高低模分工和预算检查。按项目重写工作卡，未安装第三方技能。人物、史料核对和场景走通仍待各自实测。

参照[照片一](https://davidnie.com/assets/images/animals/indo/lion.jpg)、[照片二](https://www.inditales.com/wp-content/uploads/2016/11/borobudur-lions.jpg)、[照片三](https://i0.wp.com/www.boundingoveroursteps.com/wp-content/uploads/2014/03/Temples-Yogyakarta-Borobudur-Lions.jpg)观察前胸、折起的后腿、张口及鬃毛走向。照片只作形态参考。台座、整体高 1.2 个场景单位及鬃毛层数为试验设计，未做实物测绘或经文考证。

## 两轮验收

左为 [733-B4 原型](https://github.com/amzzoo/temple/blob/a99252bdbb52dbf5f94338cdf22e6e97faebafd1/experiments/733-b4/model.js)，右为新模型。固定同一透视相机、光照与台面。先看[正面白模](../../../experiments/787-lion-trial/front.jpg)。[第一轮侧视](../../../experiments/787-lion-trial/before.jpg)发现前爪悬空，第二轮统一切平足底、调整眼部凸起并下移下颌。四个足区距最低点 0.001 以内的不同平面坐标数分别为 4、12、4、11。这个检查能发现整爪悬空，不能保证每一趾都接地。

![修正后的侧面白模](../../../experiments/787-lion-trial/profile.jpg)

下图只切换同一新模型的切线法线。左关右开，鼻翼和唇线更明显，眼部仍有棱角。法线不会改变外轮廓。[近景两版](../../../experiments/787-lion-trial/close.jpg)同时改变造型和材质，不能用来单独评价贴图。

![法线开关](../../../experiments/787-lion-trial/bake.jpg)

|指标|原型|第二轮|
|---|---:|---:|
|含台座三角面|2316|2422（增加 4.6%）|
|主体与台座网格数|1|2|
|外部模型数据|JS 程序构建|231360 字节|
|法线贴图|无|512² PNG，390285 字节|

Blender 4.5.18 将体素合并后的 417216 面雕刻减至 2410 面，另加台座 12 面。首轮 1024² PNG 为 987347 字节，两轮形体和 UV 也有变化，不能把差异全归因于分辨率。第二轮贴图按 RGBA8 含 mip 估算约 1.33 MiB。新模型增加独立台座网格和资源请求，未测移动端帧率。普通距离优先试无贴图版本，近景再启用贴图。

## 复现

仓库根目录执行以下命令。已含二进制和贴图，可跳过首行。生成脚本只在独立 Blender 后台进程运行，会清空该进程的场景。

```sh
blender -b --factory-startup -t 4 --python-exit-code 1 --python experiments/787-lion-trial/sculpt.py
python3 experiments/787-lion-trial/check.py
python3 -m http.server 8080 --bind 127.0.0.1
```

用本机 Chrome 打开 [对照页](http://127.0.0.1:8080/experiments/787-lion-trial/preview.html)，切换五个视图。控制台调用 window.snap('bake') 返回 1440×720 JPEG 的 Base64 数据。check.py 校验面数、有限数值、UV 范围和四足接触。第一轮只保留侧视截图，脚本复现第二轮。
