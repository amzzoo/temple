# Claude 的 Vast.ai 使用说明

Mac 日常开发继续用本机。只有需要远端 Linux / NVIDIA 验证时才用 Vast。优先复用已有机器，账户同时只运行一台。现有主机 69343459 只允许 Stop 和 Start。

工具只管理资源，不改变项目视频出片方式。

本机需要 Python 3.10+、OpenSSH 和私有的 ~/.config/vastai/api_key（权限 600）。在已配置的 Mac 本地 tools/vast 下执行，仓库此分支只交接文档。不要把凭据、SSH 私钥或本地数据库交给模型或提交仓库。

**这次实测的建议**　常用机当天还要用就 Stop。临时机确认不再需要，取回成果后可立即清理。如果两次任务间隔超过一天，按本次费率重新部署通常更便宜。[查看实测时间和账单](acceptance.md)。

### 1　先查，默认不付费

```sh
python3 fleet.py plan --dry-run
python3 fleet.py search --dry-run
```

plan 会验证已有机器的 SSH。search 按每小时 0.10 美元优先、0.15 美元封顶排序，价格包括 32 GB 磁盘。最低显存 12000 MB、RAM 32000 MB、12 有效线程、99.5% 可靠性、认证、双向 200 Mbps、磁盘 400 MB/s。附加条件为直连端口和 CUDA 12.9 模板兼容。需要更大内存可加 --min cpu_ram=64000。报价随时会变，示例快照仅供离线测试。

### 2　复用与运行

仅在获准后执行写操作。已停止时先 start，等平台就绪。首次部署执行 arm，之后直接运行任务。arm 会安装远端守护、配置 Playwright 并验证 NVIDIA WebGL2，适用于带 Supervisor 和 X11 的 Vast Linux Desktop 容器。旧版 /workspace/.temple-vast 环境与本工具独立。

```sh
ID=69343459
python3 fleet.py start --id "$ID" --apply
python3 fleet.py arm --id "$ID" --apply
python3 fleet.py gpu --id "$ID" --apply
python3 fleet.py status --id "$ID"
```

每个代理用独立名称和工作目录，保持前台运行。例如检查远端已有项目。run 不会自动同步本地仓库。

```sh
python3 fleet.py run --id "$ID" --agent claude --task smoke --apply -- nvidia-smi
python3 fleet.py hold --id "$ID" --hold 1 --apply
```

hold 可选 1、2、4、8 小时，0 取消。登记任务、桌面输入与终端活动会延缓停机。普通空闲 SSH、常驻 Chrome、待机 Runner 不单独续期。后台任务请显式使用 run 或 hold，守护不能推断所有脱离会话的工作。

### 3　临时机专用

没有合适机器且有当次租用授权才用 acquire --allow-rent。会先检查现有实例、账单和本机 SQLite 登记。若正在运行的机器无法使用，只显示替代候选，先排查，禁止重复租用。遇到超时、状态不明或 SSH 失败，查平台确认原订单，不要再次下单。

运行任务成功后，把所有成果归成一个远端文件。将 ID 换成此次临时实例，fetch 后检查本地文件。watch 每分钟运行一次，确认空闲 30 分钟且本地成果校验通过才清理临时实例。单次验收获明确授权立即清理时，可用 finish 代替等待。

```sh
python3 fleet.py fetch --id "$ID" --apply -- /workspace/result.tar.gz ./result.tar.gz
python3 fleet.py watch --apply
```

经授权立即清理的命令为 `python3 fleet.py finish --id "$ID" --apply`。它仅跳过等待，仍核对机器、出租方、随机标签、最新任务、活动状态和下载摘要。Mac 不在线时远端仅可 Stop，存储仍计费。watch 需保持运行才能在本地自动清理和收到 6、12 小时通知。不要同时使用旧版自动停机脚本。

### 预算与排查

滚动 24 小时预算 2 美元，预留 0.20 美元。默认估算 1 小时、双向各 1 GB 和额外 45 分钟，可指定 --hours 和 --gb。平台延迟、流量突增、任务仍活跃或监控中断都可能超支。history 显示本机记录，charge24_snapshot 是滚动快照，不可累加。SQLite 在 ~/.local/state/vast-pool 下，代理要共用同一 Mac 用户。离线测试运行 python3 -B test_pool.py。
