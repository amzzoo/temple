# 静山寺 · 还没做的事

什么时候读：挑下一件事、上线前核对的时候。最后两条（备份、同 IP 上限）在 `CLAUDE.md` 也有一份，勾掉或改了两边一起改。阶段计划在 `docs/ARCHITECTURE.md` 第 12 节。

<!-- 原样搬自 CLAUDE.md「## 还没做的事（按优先级）」（2026-12-02，#457，基线 3726b05）；文字没改 -->

## 还没做的事（按优先级）

- [x] 在本地执行 `npm install` 生成 `package-lock.json` 并提交，然后把 CI 的 `npm install` 改成 `npm ci`
- [x] 把 workflow 里的 actions 固定到提交 SHA（checkout v7.0.1、setup-node v7.1.0）
- [ ] 请母语人士审校泰文、越南文、日文、韩文，以及缅甸文、高棉文、僧伽罗文、印地文（这四种是机器翻译，temple-front#92）
- [x] 无障碍：键盘可以向别人鞠躬（Tab / Shift+Tab 按远近选人，读屏会念出名字和距离，Enter 鞠躬，Esc 取消）
- [x] 更多语言：缅甸文、高棉文、僧伽罗文、印地文（temple-front#92，2026-12-02）
- [ ] 从右到左的语言（阿拉伯文、希伯来文等）需要另外调整布局
- [ ] 背景分页断线以后多久才重连、会不会超过宽限期（`GRACE_MS` 60 秒）丢座位：还没在普通机器上量过（#330 7414562780：devbox CPU 满载的 headless Chrome 上要好几分钟，回来成了新人物；Chrome 隐藏分页的计时器节流、省电模式冻结分页都可能拖慢，未验证）。丢了座位现在会照实结束本地静坐（temple-front#133）。要量时：普通 Chrome 分页放背景 10 分钟以上，网站机 `ss -K` 切连线，记重连花几秒、人物 id 变没变
- [ ] `seats` 改成后台存了马上生效、不重启（CLAUDE.md「能即时生效就不重启」；#588 评估，2026-12-04，#498 期间不做）：蒲团和 seats 无关（`shared/cushions.js`），seats 只是 `room.seats` 容量；改小时 `Room.freeSeat` 已经留着在寺的人、满了如实说满；候补每轮用 `freeSeats()` 读 `room.seats`，改大自然发空位；seats 本来就 `browser: true`，马上生效的路径会推 cfg 给浏览器。要做的：`shared/settings.js` 标 `live`、`applySettings` 里 `room.seats = cfg.seats`（压测模式照旧用 `LOADTEST_SEATS`）、`server/main.js` 的 `/health`、`meta`、`load` 改读 `room.seats`，测试改大发候补、改小不踢人；设定名「（蒲团数）」顺手改掉。`courts`、`lecture.*` 要重建地图或排播，`listen.backlog`、`node.semiSpaceMB` 是进程启动参数，照旧重启
- [ ] 正式运营换新服务器：Lightsail 的 IPv6 防火墙也要开 443（和 IPv4 那张分开设），DNS 有 AAAA 就跑 `node scripts/check-ipv6.mjs`，要结束码 0（temple-front#169：v6 的 443 没开，新连线卡十几秒）
- [ ] 正式运营前：备份和恢复演练。备份不放在同一个云账号里、要加密（存哪里、钥匙由维护者定）；正式运营换新服务器那次就当恢复演练，记下中断多久、恢复到哪一刻（#83）
- [ ] 同 IP 上限挡不住大量代理 IP 占座（没有账号体系就无法彻底解决），必要时在 Nginx 层加更严格的限制
