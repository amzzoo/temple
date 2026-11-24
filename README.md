# 静山寺 · 线上山寺

一座安静的线上小寺。画面随访客当地的时辰变化，大家看得到彼此，但不用说话。

可以做的事：**上香、敲钟、礼拜、拨念珠、点灯祈福、静坐计时，以及互相鞠躬**（点别人就能鞠躬，对方可以回礼）。
界面有 7 种语言：简体中文、繁體中文、English、ไทย、Tiếng Việt、日本語、한국어。网页按访客的浏览器语言自动选择，也可以点右上角的地球图标切换。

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

## 二、上线到 AWS EC2（第一次大约 30 分钟）

### 1. AWS 账号
注册后先开启 root 账号的两步验证（MFA），再到 **Billing → Budgets** 建一个每月 US$15 的预算提醒。

### 2. 开一台 EC2
地区选 **Asia Pacific (Singapore)**，点 **Launch instance**：

| 项目 | 选择 |
|---|---|
| 系统 | **Ubuntu Server 24.04 LTS**，架构 **64-bit (Arm)** |
| 机型 | **t4g.micro** |
| Key pair | 新建一个，下载 `.pem`。这是**你自己登录用的**，妥善保存 |
| 硬盘 | 10 GB gp3 |
| 安全组 | **SSH (22)：Anywhere**（GitHub 自动部署需要；服务器只允许密钥登录）、**HTTP (80)**、**HTTPS (443)** |

然后在 **Elastic IPs** 申请一个固定 IP，绑定到这台机器。

### 3. 域名
在域名商那里加一条 **A 记录**：`jingshan.你的域名.com → Elastic IP`。
用 Cloudflare 的话：灰色云朵（只做 DNS）最简单；如果开橙色云朵（代理），安装时要加 `--cloudflare`。

### 4. 生成一把部署专用的钥匙（在你自己电脑上）

```bash
ssh-keygen -t ed25519 -f jingshan_deploy -N "" -C github-deploy
```

会得到两个文件：`jingshan_deploy`（私钥，等一下放进 GitHub）和 `jingshan_deploy.pub`（公钥，放到服务器）。
这把钥匙登录服务器后**只能执行部署**，不能开终端，也不能做别的事。

### 5. 上传代码并安装

```bash
# 在你电脑上
scp -i ~/Downloads/你的.pem -r jingshan jingshan_deploy.pub ubuntu@你的IP:~/
ssh -i ~/Downloads/你的.pem ubuntu@你的IP

# 在 EC2 上
cd ~/jingshan
sudo bash deploy/setup-ec2.sh \
  --domain jingshan.你的域名.com \
  --email 你的邮箱@example.com \
  --deploy-key "$(cat ~/jingshan_deploy.pub)"
```

看到 **"✅ 静山寺已开门"** 就完成了。脚本最后会打印一行 `EC2_KNOWN_HOSTS`，复制下来。

> 这个脚本可以重复执行。以后不带参数执行 `sudo bash deploy/setup-ec2.sh`，会沿用上次的设定，不会弄丢 HTTPS。

### 6. 接上 GitHub 自动部署

1. 在 GitHub 建一个**私有**仓库，把 `jingshan` 文件夹推上去。
2. 仓库 **Settings → Secrets and variables → Actions → New repository secret**，加 3 个：

| 名字 | 内容 |
|---|---|
| `EC2_HOST` | Elastic IP |
| `EC2_DEPLOY_KEY` | `jingshan_deploy` 文件的全部内容（私钥） |
| `EC2_KNOWN_HOSTS` | 第 5 步脚本最后打印的那一行 |

   配好这 3 个 Secret 后，到同一页的 **Variables** 分页（**Settings → Secrets and variables → Actions → Variables**）新增变量 `DEPLOY_ENABLED` = `true`。没设置这个变量时，GitHub 只跑测试，部署显示为"已跳过"。

3. 以后每次推送到 `main`：GitHub 先跑测试，通过了才部署。新版本启动失败会**自动退回上一个版本**。在仓库的 **Actions** 页面可以看到每次的结果。

用 Claude Code 开发时也一样：它改好代码、推送，部署就自动完成，它不需要拿到任何服务器密钥。

---

## 三、日常维护（用你自己的 `.pem` 登录 `ubuntu`）

```bash
ssh -i ~/Downloads/你的.pem ubuntu@你的IP

curl -s http://127.0.0.1:3000/health      # 在线人数、念珠数、连接数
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

"今日念珠"按 **UTC** 时间每天归零（新加坡时间早上 8 点）。

## 五、费用（新加坡区，大约）

t4g.micro 约 US$8/月，加上公网 IP 约 US$3.6/月、硬盘约 US$1/月，**合计约 US$12–13/月**。新账号的免费额度可以抵一段时间。

## 六、安全提醒

- 你的 `.pem`、AWS 密码、部署私钥都**不要发给任何人**（包括 AI）。部署私钥只放在 GitHub Secrets 里。
- 心愿文字只留在访客自己的浏览器里，**从不上传**。
- 服务器只保存：在场的人（匿名 id、座位、是否静坐）、正在燃的香、正在亮的灯、今日念珠数。不保存任何个人资料。
