# 静山寺 · 线上山寺

> 第一次接手：先看 [从这里开始](docs/START-HERE.md)，只有一页。

一座安静的线上小寺。画面随访客当地的时辰变化，大家看得到彼此，但不用说话。

可以做的事：**上香、敲钟、礼拜、点灯祈福、静坐计时，以及互相鞠躬**（点别人就能鞠躬，对方可以回礼）。
界面有 11 种语言：简体中文、繁體中文、English、ไทย、Tiếng Việt、日本語、한국어、မြန်မာ、ខ្មែរ、සිංහල、हिन्दी。网页按访客的浏览器语言自动选择，也可以点右上角的地球图标切换。

从那烂陀寺顶部选择「山水寺院」，可走完七处山水地景，或进入「欲界六天」观览三十三城。详见[山水游线、经论出处和本地版本](docs/sutra/drafts/landscape.md)及[实机画册](art/preview.html)。

> 架构、规则和开发方式见 [CLAUDE.md](CLAUDE.md)。

---

## 一、在自己电脑上试

需要 Node.js 20 以上（https://nodejs.org）。

```bash
cd jingshan
npm install      # 只装一个依赖：ws
npm test         # 跑全部测试
npm start        # 打开 http://localhost:3000
```

再开一个浏览器窗口，就能看到两个人同在寺中。

| 网址参数 | 作用 |
|---|---|
| `?demo` | 演示模式：其他访客是模拟的，画面上会一直显示"演示"横幅 |
| `?hour=6` | 预览某个时辰（0–24），右上角的时钟按钮也能拖动预览 |
| `?lang=th` | 指定语言：zh、zh-Hant、en、th、vi、ja、ko |

---

## 二、上线到 AWS Lightsail（第一次大约 30 分钟）

正式网址：**https://jingshan.org**

### 1. AWS 账号
注册后先开启 root 账号的两步验证（MFA），再到 **Billing → Budgets** 建一个每月 US$15 的预算提醒。

### 2. 开一台 Lightsail 机器
打开 **Lightsail 控制台 → Create instance**：

| 项目 | 选择 |
|---|---|
| 地区 | **Singapore**（ap-southeast-1），可用区用默认的 |
| 系统 | **Linux/Unix → OS Only → Ubuntu 24.04 LTS** |
| SSH 钥匙 | 点 **Change SSH key pair → Create New**，取名 `jingshan-admin`，下载 `.pem`。这是**你自己登录用的**，妥善保存 |
| 网络 | **Dual-stack**（IPv4 + IPv6） |
| 方案 | **US$7/月：1 GB 内存、2 vCPU、40 GB 硬盘、2 TB 流量** |
| 名字 | `jingshan` |

建好以后，进入这台机器的 **Networking** 分页：

1. **固定 IP**：点 **Attach static IP → Create**。绑定在机器上时不收费。以后填的"你的IP"都是这个。
2. **防火墙**（IPv4 和 IPv6 两个表都要设）：
   - **SSH (22)**：任何地方（GitHub 自动部署需要；服务器只允许密钥登录）
   - **HTTP (80)**
   - **HTTPS (443)**：默认没开，要自己加

超出 2 TB 流量额度才会多收费，第 1 步设的预算提醒会在费用超过 US$15 时通知你。

### 3. 域名
到域名商的 DNS 设定加一条 **A 记录**：主机 `@`（也就是 `jingshan.org` 本身）→ 固定 IP。
等几分钟，在自己电脑上执行 `nslookup jingshan.org`，看到固定 IP 了再做第 5 步（申请 HTTPS 证书需要域名已经指过来）。
以后用 Cloudflare 代理的话（橙色云朵），安装时要加 `--cloudflare`。

### 4. 生成一把部署专用的钥匙（在你自己电脑上）

```bash
ssh-keygen -t ed25519 -f jingshan_deploy -N "" -C github-deploy
```

会得到两个文件：`jingshan_deploy`（私钥，等一下放进 GitHub）和 `jingshan_deploy.pub`（公钥，放到服务器）。
这把钥匙登录服务器后**只能执行部署**，不能开终端，也不能做别的事。

### 5. 上传代码并安装

先在 GitHub 仓库页面点 **Code → Download ZIP**，解压成一个叫 `jingshan` 的文件夹（里面直接就是 `package.json`、`server/` 等）。

```bash
# 在放着 .pem 的那台电脑上
scp -i ~/Downloads/jingshan-admin.pem -r jingshan ubuntu@你的IP:~/
ssh -i ~/Downloads/jingshan-admin.pem ubuntu@你的IP

# 在服务器上（部署公钥就是 jingshan_deploy.pub 里那一行文字，整行贴进引号里）
cd ~/jingshan
sudo bash deploy/setup-ec2.sh \
  --domain jingshan.org \
  --email 你的邮箱@example.com \
  --deploy-key "ssh-ed25519 AAAA…… github-deploy"
```

> 脚本名字里的 `ec2` 是历史原因，Lightsail 的 Ubuntu 一样适用。

看到 **"✅ 静山寺已开门"** 就完成了。脚本最后会打印一行 `EC2_KNOWN_HOSTS`，复制下来。

> 这个脚本可以重复执行。以后不带参数执行 `sudo bash deploy/setup-ec2.sh`，会沿用上次的设定，不会弄丢 HTTPS。

### 6. 接上 GitHub 自动部署

1. 仓库已经有了：**amzzoo/temple**（私有）。
2. 仓库 **Settings → Secrets and variables → Actions → New repository secret**，加 3 个：

| 名字 | 内容 |
|---|---|
| `EC2_HOST` | 固定 IP（名字里的 EC2 是历史原因，不用改） |
| `EC2_DEPLOY_KEY` | `jingshan_deploy` 文件的全部内容（私钥） |
| `EC2_KNOWN_HOSTS` | 第 5 步脚本最后打印的那一行 |

   配好这 3 个 Secret 后，到同一页的 **Variables** 分页（**Settings → Secrets and variables → Actions → Variables**）新增变量 `DEPLOY_ENABLED` = `true`。没设置这个变量时，GitHub 只跑测试，部署显示为"已跳过"。

3. 以后每次推送到 `main`：GitHub 先跑测试，通过了才部署。新版本启动失败会**自动退回上一个版本**。在仓库的 **Actions** 页面可以看到每次的结果。

用 Claude Code 开发时也一样：它改好代码、推送，部署就自动完成，它不需要拿到任何服务器密钥。

---

## 三、日常维护（用你自己的 `.pem` 登录 `ubuntu`）

```bash
ssh -i ~/Downloads/你的.pem ubuntu@你的IP

curl -s http://127.0.0.1:3000/health      # 在线人数、连接数
sudo systemctl status jingshan            # 服务状态
sudo journalctl -u jingshan -f            # 实时日志
top                                       # CPU 和内存负载（按 q 退出）
free -h; df -h                            # 内存、硬盘
ls /opt/jingshan/releases                 # 最近 3 个版本
```

**手动退回某个版本：**

```bash
sudo -u deploy ln -sfn /opt/jingshan/releases/版本号 /opt/jingshan/current
sudo systemctl restart jingshan
```

**位置一览**：代码在 `/opt/jingshan/current`，数据在 `/var/lib/jingshan/state.json`，设定在 `/etc/jingshan.env`。

---

## 四、规则与设定

动作的冷却、寿命、位置数都在 `shared/rules.js`，例如：一炷香燃 10 分钟，一盏灯亮 1 小时，每人同时只能有一炷香、一盏灯；全寺只有一口钟，一个人敲过后要等 8 秒，别人才能再敲。

服务器设定在 `/etc/jingshan.env`，改完执行 `sudo systemctl restart jingshan`：

| 变量 | 默认 | 说明 |
|---|---|---|
| `ALLOWED_ORIGINS` | https://你的域名 | 只允许从这些网址连接，多个用逗号分开 |
| `MAX_PER_IP` | 10 | 同一个 IP（IPv6 按 /64 网段）最多同时占几个蒲团 |
| `DATA_DIR` | /var/lib/jingshan | 存档位置 |

## 五、费用（新加坡区，大约）

Lightsail **US$7/月**，已经包含固定 IP、40 GB 硬盘和每月 2 TB 流量（进出合计）。超出 2 TB 后，出站流量每 GB 约 US$0.12。符合条件的账号前三个月免费。

机器停着也照样收费，不用了要**删掉**才停止收费。

要升级时（例如人多了要 2 GB 内存的 US$12 方案）：拍快照 → 用快照开一台大一号的 → 把固定 IP 改绑过去，大约停机几分钟。

## 六、安全提醒

- 你的 `.pem`、AWS 密码、部署私钥都**不要发给任何人**（包括 AI）。部署私钥只放在 GitHub Secrets 里。
- 心愿文字只留在访客自己的浏览器里，**从不上传**。
- 服务器只保存：在场的人（匿名 id、座位、是否静坐）、正在燃的香、正在亮的灯。不保存任何个人资料。
- 后台的来访统计只存合计：每小时、每天来过几位、在线多久，每天各国家、浏览器、设备几位。国家由 IP 查本机的对照表，查完就丢，不存 IP；为了不把同一位算两次，存一个还原不了身份的代号，离开满 24 小时就删。
