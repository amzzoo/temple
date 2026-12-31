# 做短片（#701、#771、#784）

两种短片，两套命令：一、每个场景的演示短片（横屏、没有字）；二、竖屏有字幕的短片。

## 一、场景演示短片：`film.mjs`

什么时候读：要把某一处的短片做出来，或写新的镜头单。1920×1080、每秒 30 格、10 到 30 秒、没有字也没有声音、25 MB 以内。

```bash
npm install                                                       # 第一次：只需要 ws
node scripts/video/film.mjs sanchi --wait --out <文件夹>            # 一条命令做完；断了再下同一条，从断掉的那一段接着拍
node scripts/video/film.mjs sanchi --look --wait --out <文件夹>     # 只看走位：每段三格小图，再查镜头有没有穿过东西；几十秒
```

得到 `<文件夹>/<地图>.mp4` 和 `<地图>.jpg`（六宫格，1920 宽），最后印一小段摘要。**看摘要的「异常」和六宫格**：「没有」而且六格都是该有的画面，就可以交。文件夹要在仓库外面，成片不进 git。

**要有**：Node 22 以上、git、Google Chrome（要能编 H.264，Chromium 多半不行）。不需要 Python、FFmpeg、Blender。

| 设定 | 说明 |
|---|---|
| 环境变量 `CHROME` | Chrome 在哪里。没设就用 Windows、macOS 平常的位置 |
| 环境变量 `CHROME_ARGS` | 显卡参数，整个换掉预设。预设：Windows `--use-angle=d3d11`，macOS `--enable-gpu --use-angle=gl` |
| `--repo <工作树>` | 拍哪一个工作树的网站；没写就是这个仓库。地图还在别的分支：`git worktree add ../temple-release origin/release/2027-01`，再 `--repo ../temple-release`，镜头单和脚本仍用这里的 |
| `--wait` | 有别的自动化 Chrome 在跑就每 60 秒看一次，等到为止；没写就马上停（结束码 3） |
| `--scale 1` | 预设画大 1.5 倍再缩小，边缘干净；显存不够或太慢才改小 |
| `--soft` | 显卡的 H.264 编码器出错时，改用软件编码 |
| `--force` | 全部重拍 |
| `--sheet 40` | 另出 `<地图>-sheet.jpg`，40 格，细看用 |

结束码：0 好了；1 出错，没有成片；2 有成片（或走位图），但「异常」里有东西要看；3 Chrome 有人在用。

写好的镜头单（`<release>` 是 `origin/release/2027-01` 的工作树）：

```bash
node scripts/video/film.mjs sanchi --out <文件夹>
node scripts/video/film.mjs ajanta --out <文件夹>
node scripts/video/film.mjs mogao --out <文件夹>
node scripts/video/film.mjs songyue --out <文件夹>
node scripts/video/film.mjs jingshansong --out <文件夹>
node scripts/video/film.mjs samye --out <文件夹>
node scripts/video/film.mjs foguang --out <文件夹>
node scripts/video/film.mjs jeta --out <文件夹>
node scripts/video/film.mjs gijjhakuta --out <文件夹>
node scripts/video/film.mjs toshodaiji --repo <release> --out <文件夹>
node scripts/video/film.mjs borobudur --repo <release> --out <文件夹>
node scripts/video/film.mjs thaiforest --repo <release> --out <文件夹>
```

`--look` 可以一次看几处：`film.mjs ajanta,toshodaiji --look …`（要在同一个工作树里）。走位图的「异常：镜头碰到」是用画面上真的几何算的，写的是碰到什么、在这一段的哪一截（0 到 1）。

- 怎么拍：页面的时间停住，每格固定前进 1/30 秒，画完、缩好、交给编码器才走下一格，所以电脑慢只是等得久，成片不会卡。拍以前等场景的东西全部到齐（最多四分钟）。
- 接着拍：每拍好一段就存进 `<文件夹>/work/<地图>/`。镜头、`shim.js` 或网站的 `public`、`shared` 改了，受影响的段会自己重拍。一次开 Chrome 不超过约 8 分钟（一段本身更久就拍完那一段）；有 `--wait` 时两次之间隔一分多钟，让别人用。
- 自动检查：几乎全黑、一片空白、8 格以上不动、突然跳一下、页面报错、下载失败、贴图没载进来、成片长度和大小。检查看不出构图好不好，六宫格要自己看。
- 镜头单 `scenes/<地图>.mjs`：`map`；`branch`（地图还没进 main 时写）；`hour`；`shots` 每段有 `name`、`secs`、`cam`（几个点：`at` 镜头、`look` 看哪里、`fov`）、`ease`、`exposure`（暗的窟里开大曝光，如 1.5）、`settle`（开拍前先让场景过几秒，预设 8）、`monk`（小和尚：`from`、`to`，或 `path` 一串 [x, z] 加 `speed`；不要他入镜就把他放到镜头外）、`wait`（走近才下载的东西先等几秒）。其他栏位照 `001.mjs` 开头。段与段交叠 0.8 秒，全长＝各段相加减去交叠。
- 写镜头：先大景，再走近看细节，最后落在这一处的看点；3 到 5 段，要慢。不穿墙，不照到地图边界和没画的地方。

## 二、竖屏有字幕的短片

什么时候读：要做一支给抖音、YouTube Shorts 的竖屏短片，或改这里的脚本之前。

```bash
node scripts/video/make.mjs scripts/video/001.mjs <工作文件夹> --draft   # 小样：每个镜头三格，叠上字幕，看 draft.jpg
node scripts/video/make.mjs scripts/video/001.mjs <工作文件夹>           # 正式：帧 → 字幕、封面 → 成片 → 联系表
```

工作文件夹放在仓库外面。做新的一支：复制 `001.mjs`，改镜头和字幕，`id` 换一个号。改了哪个镜头就只重拍哪个；只改字幕不用重拍。改了 `shim.js` 或网站的画面，正式拍要加 `--force`（直接用 `capture.mjs`）或删掉 `frames`。

| 档 | 做什么 |
|---|---|
| `001.mjs` | 镜头表和字幕，栏位的意思写在开头 |
| `make.mjs` | 照次序跑下面几个 |
| `capture.mjs`、`shim.js` | 开本机服务器和一个 Chrome，时间停住，每格固定前进 1/30 秒，电脑慢也不会卡顿；画 1.5 倍再缩小 |
| `captions.py` | 字幕、封面；超出安全范围（上 12%、下 22%、左右 12%）就报错 |
| `compose.py`、`check.py` | Blender 影片剪辑器合成 H.264，另出一个 45 MB 以内的（`-small`，传 GitHub 用）；再从成片抽图，`check/quarter` 是每秒 4 张，发之前整套看一遍 |
| `sheet.py` | 拼联系表（300 KB 以内） |

- 要有：Chrome、Python 加 Pillow、Blender 4.5（路径不同就设环境变量 `BLENDER`）。不用 ffmpeg。
- 同时只能开一个自动化的 Chrome（#683）：有别的在跑就等，最多两小时。每次约 80 秒就关掉，隔一分多钟再接着拍。
- 不改网站的程序。镜头是在 `renderer.render` 前面换的；界面不在画布里，自然拍不到。`capture.mjs` 会检查画面上只有一个小和尚，不是就停。
- 字体：Blender 自带的 Noto Sans CJK，SIL OFL 1.1，可以商用。不用微软雅黑：授权没有查清。
- 没有声音，发布的人自己选音乐。
- 引用经文照 `docs/sutra/passages.md`，一字不差，写出经名；不写「第一」「最」。
