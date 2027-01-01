# RTX 3060 并发上限试验

主站 f7cd8dd，脚本 4a242bf，每实例独立 Chrome 159，取每个场景的首个镜头做 1080p H.264 编码和回放。保留镜头时长，场景不同。容器 CPU 配额 17.28 核，线程与进程总上限 4352。默认直接并发时，15 路在 4298 触发预留保护，20 路触发系统拒绝 35 次，主动中断。

调优仅用于试验副本。每实例轮换绑定 4 个逻辑 CPU，Node UV_THREADPOOL_SIZE=1、--v8-pool-size=2。Chrome 另加 --renderer-process-limit=2 --num-raster-threads=2 --disable-extensions --disable-background-networking。15 路每隔 0.65 秒启动一个，20 路间隔 1.05 秒。限制和错峰同时变化，不能把改善单独归因于任一项。

|路数|检查通过|耗时|全路同时存活采样跨度|进程线程峰值|显存峰值 MiB|限流周期数|
|---|---|---|---|---|---|---|
|15|15|67.92s|31.33s|3412|5584|336|
|20|20|110.02s|26.38s|4231|7244|534|

20 路远程外层 SSH 返回 255，重连后核对每个子进程退出码为 0，35 个短片均通过脚本检查。manifest.txt 含 47 个远端校验值。20 路只剩约 3% 的线程配额余量，建议最多 15 路短检查。没有验证 20 路全长。已确认两个实例均销毁。

## 独立 Chrome 对照组复现

环境见[上下文对比](../contexts/README.md)。每轮单独使用一次性项目副本，脚本会改写 scripts/video/stage.mjs。bench.env 关闭浏览器沙箱，只用于可信本地页面。以下为 20 路默认页对照组。测 15 路时改用 tuned.py 15 c15a 并重定向到 c15a.txt。stress.py 保留原始对照逻辑，直接并发可能耗尽线程配额。

```bash
bench=experiments/784-vast-check/load
source "$bench/bench.env"
export CHROME_ARGS="$CHROME_ARGS --renderer-process-limit=2 --num-raster-threads=2 --disable-extensions --disable-background-networking"
export UV_THREADPOOL_SIZE=1
python3 -u "$bench/tuned20.py" 20 plain > plain.txt
python3 experiments/784-vast-check/contexts/summary.py
```
