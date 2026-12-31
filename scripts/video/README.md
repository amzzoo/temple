# 做短片（#701）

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
