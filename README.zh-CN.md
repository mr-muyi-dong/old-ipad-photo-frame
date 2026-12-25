[繁體中文](README.md) | [简体中文](README.zh-CN.md) | [English](README.en.md) | [日本語](README.ja.md)

[![下载 docker-compose.yml](https://img.shields.io/badge/下载-docker--compose.yml-2ea44f?style=for-the-badge)](https://github.com/mr-muyi-dong/old-ipad-photo-frame/releases/latest/download/docker-compose.yml)

# Old iPad Photo Frame（老 iPad 电子相框）

把抽屉里的旧 iPad 变成电子相框：照片从 Synology Photos 自动轮播，
在 iPad 上勾选要播的人物（人脸识别）或相册，附时钟、天气、夜间模式。
专为内存很小的老平板设计（iPad mini 1 / iOS 9 也能跑）。

> English summary: a tiny self-hosted photo frame for old iPads. Photos come
> from Synology Photos (people/albums selected on the iPad itself), resized
> server-side so a 512 MB iPad mini 1 survives. Clock, Open-Meteo weather,
> night mode. Python 3.12 + Pillow, one Docker container, LAN only.

## 功能

- **照片来源**：Synology Photos 个人空间，勾选人物或相册；支持多个 NAS 账号（例如夫妻各一个）
- **在 iPad 上设置**：点一下画面，按步骤连接 NAS，再用分页选照片（人物／相册有缩略图卡片，点一下就选好）、播放方式、天气地点
- **每台设备各自设置**：mini 和 Air 可以播不同人物、不同照片宽度
- **老平板友好**：服务器先把照片缩到 1024px 再传，HEIC 自动转 JPG（需 pillow-heif，Docker 内置），前端 ES5、单张图片元素、不定时刷新页面
- **时钟＋天气**：Open-Meteo 免费天气（免密钥），服务器抓取并缓存
- **不重复轮播**：随机播放用 shuffle-bag，一轮播完才重新洗牌，不会重复；播过的缩略图自动清除、接下来 5 张预先补进缓存池，池子大小固定、空间不累积（上限 500MB 仍为保底）
- **夜间模式**：设定时段自动变暗，只留大时钟
- **安全**：管理密码保护设置、NAS 密码只登录一次不存档、容器非 root、只读文件系统。详见 [SECURITY.md](SECURITY.md)

## 需求

- 一台能 24 小时开着的机器跑 Docker：Synology NAS、树莓派、迷你电脑都可以
- Synology Photos，人物已在「人物」相册命名（相册模式见下方限制）
- 旧 iPad（iOS 9 以上）或任何能开网页的平板，和服务器同一个局域网

## 安装

不用懂程序。镜像已预建好，安装只是拉镜像启动，不用现场构建。

镜像：`ghcr.io/mr-muyi-dong/old-ipad-photo-frame`

### 方法 A：Synology NAS（最常见）

1. 下载本项目的 `docker-compose.yml` 一个文件。

   [![下载 docker-compose.yml](https://img.shields.io/badge/%E4%B8%8B%E8%BD%BD-docker--compose.yml-2ea44f?style=for-the-badge)](https://github.com/mr-muyi-dong/old-ipad-photo-frame/releases/latest/download/docker-compose.yml)
2. DSM 开 **File Station**，在 `docker` 文件夹里建一个 `photo-frame` 文件夹，把 `docker-compose.yml` 上传进去，并在里面再建一个空的 `data` 文件夹（少了它会出现 Bind mount failed 错误）。
3. 开 **Container Manager → 项目 → 新增**：
   - 项目名称：`photo-frame`
   - 路径：选刚才的 `docker/photo-frame` 文件夹
   - 来源：选「使用现有的 docker-compose.yml」
4. 一路下一步。「网页入口设置」那页**不要勾** Web Station，直接下一步。
5. 完成后等它拉镜像启动（约一分钟），项目状态变绿色就是成功。
6. 电脑浏览器开 `http://<NAS IP>:18080`，看到相框画面就是装好了。

### 方法 B：一般电脑／树莓派（Docker）

```bash
mkdir photo-frame && cd photo-frame
# 把 docker-compose.yml 放进这个文件夹
docker compose up -d
```

### 第一次设置（在 iPad 上完成）

1. iPad 和 NAS 连同一个 Wi-Fi。Safari 开 `http://<NAS IP>:18080`。
2. 点 Safari 的分享按钮（方框向上箭头）→ **添加到主屏幕** → **添加**，之后从主屏幕的 Muyi 图标开启，就是全屏播放、没有地址栏（不要用 Safari 分页播，地址栏会占画面）。Android Chrome 则是右上角菜单 → **添加到主屏幕**。保存设置后画面也会再提醒这一步。
3. 点一下画面，按画面上的步骤来：第 1 步设置管理密码（自己想一个，之后改设置要输入）。
4. 第 2 步连接 NAS：地址填 `http://<NAS IP>:5000`，输入 DSM 账号密码。密码只用来登录一次，不会存档。家人也有账号的话，之后在「账号」分页再加。
5. 第 3 步进入设置菜单，分四个分页：「播放来源」点缩略图卡片选人物或相册、「播放方式」调间隔和显示方式、「天气地点」选城市、「账号」管理 NAS 账号。选好按下方「储存设置」，开始播放。
6. iPad 设置 → 通用 → 自动锁定 → **永不**，插着电放着。

> 人物要先在 Synology Photos 的「人物」相册命名，设置画面才选得到。
> 开两步验证的账号无法登录，请建专用账号（只给 Synology Photos 权限）。

### 更新

- Synology：项目停止 → 清除 → 建立 → 启动，自动拉新版镜像。设置和照片缓存在 `data/` 文件夹，不会被删。
- 一般 Docker：`docker compose pull && docker compose up -d`

### 常见问题

| 症状 | 解法 |
|---|---|
| Permission denied '/data/cache' | 旧版镜像问题，更新到最新镜像即可（启动时自动修正权限） |
| 开网页连不上 | 确认项目是绿色运行中；iPad 和 NAS 同一个 Wi-Fi；IP 和 18080 有没有打错 |
| 18080 被占用 | 改 `docker-compose.yml` 左边数字，例如 `"18081:8080"`，网址跟着改 |
| 新增账号失败 | 地址要含 `http://` 和 `:5000`；账号不能开两步验证；确认该账号有 Synology Photos 权限 |
| 人物列表是空的 | 先在 Synology Photos「人物」相册把人命名，再回来重新开启设置 |
| 照片播一阵子跳回桌面 | 老 iPad 内存不足：照片宽度设 1024、间隔拉长到 30 秒以上、关闭其他 App、自动锁定设永不 |
| mini 连不上 Wi-Fi | iPad mini 1 不支持 WPA3，路由器开一个 WPA2 的 2.4GHz SSID 给它 |
| 天气没显示 | 确认 NAS 能上网；设置里选好城市后要按储存 |
| 凭证过期提示 | 重新新增该账号即可，设置不会消失 |

AI 助理代装请看 [AI-INSTALL.md](AI-INSTALL.md)，有逐步检查点。

## 设置说明

设置菜单分四个分页，改完按下方「储存设置」：

| 分页 | 内容 |
|---|---|
| 播放来源 | 人物／相册缩略图卡片，点一下选取、再点取消，可跨账号混搭 |
| 播放方式 | 每张停留时间（10 秒／30 秒／1 分钟／5 分钟或自填）、完整显示或填满画面、随机播放、时钟开关、照片大小（mini 建议 1024、Air 可用 1536）、夜间模式时间 |
| 天气地点 | 天气开关、选城市或搜索地名，自动填坐标（预设台北） |
| 账号 | 查看／移除已连接的 NAS 账号，再加家人账号 |

## 数据与备份

所有状态在 `./data/`：`config.json`（设置、管理密码哈希）、`sid-*.txt`
（NAS 登录凭证，权限 600）、`cache/`（缩略图缓存，上限预设 500MB，
可用 `CACHE_MAX_MB` 调整）。备份只要复制 `data/`；删掉 `data/` 等于重置。

## 已知限制（诚实说明）

- **相册 API 未在真实 NAS 验证**：人物模式已实测；相册列表用
  `SYNO.Foto.Browse.Album`，若你的 DSM 版本不支持，相册区会显示空白，
  不影响人物播放。欢迎回报测试结果。
- **HEIC**：Docker 版内置 pillow-heif 转档；某些 CPU 架构若装不上，
  HEIC 照片会被跳过并写入 log，其余照片照常播放。
- **两步验证账号无法登录**：请在 DSM 建一个专用账号（只给 Synology
  Photos 权限、不开两步验证）给相框用。
- **登录凭证会过期**：过期时设置画面会提示，重新新增该账号即可。
- **只支持个人空间**，不支持 Synology Photos 共用空间。
- **不要把 18080 端口转发到互联网**，这是局域网家电，见 SECURITY.md。

## 开发

```bash
pip install Pillow
python3 -m unittest discover -s tests -v
PORT=18080 DATA_DIR=./data python3 run.py   # http://127.0.0.1:18080
```

技术：Python 3.12 标准库 + Pillow（唯一依赖），前端原生 ES5，
无框架、无外部字体与资源，iOS 9 Safari 可跑。

## 授权

MIT，见 [LICENSE](LICENSE)。

## 如何更新

新版发布后，设置页「账号」分页底部的软件版本会显示新版通知。在 Container Manager 对项目按「停止」再按「建立」，会自动拉最新映像。设置和账号都在 volume 里，不会不见。不要按「删除」。
