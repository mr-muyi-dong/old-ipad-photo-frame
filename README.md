[繁體中文](README.md) | [简体中文](README.zh-CN.md) | [English](README.en.md) | [日本語](README.ja.md)

[![下載 docker-compose.yml](https://img.shields.io/badge/下載-docker--compose.yml-2ea44f?style=for-the-badge)](https://github.com/mr-muyi-dong/old-ipad-photo-frame/releases/latest/download/docker-compose.yml)

# Old iPad Photo Frame（老 iPad 電子相框）

把抽屜裡的舊 iPad 變成電子相框：照片從 Synology Photos 自動輪播，
在 iPad 上勾選要播的人物（人臉辨識）或相簿，附時鐘、天氣、夜間模式。
專為記憶體很小的老平板設計（iPad mini 1 / iOS 9 也能跑）。

> English summary: a tiny self-hosted photo frame for old iPads. Photos come
> from Synology Photos (people/albums selected on the iPad itself), resized
> server-side so a 512 MB iPad mini 1 survives. Clock, Open-Meteo weather,
> night mode. Python 3.12 + Pillow, one Docker container, LAN only.

## 功能

- **照片來源**：Synology Photos 個人空間，勾選人物或相簿；支援多個 NAS 帳號（例如夫妻各一個）
- **在 iPad 上設定**：點一下畫面，照步驟連接 NAS，再用分頁選照片（人物／相簿有縮圖卡片，點一下就選好）、播放方式、天氣地點
- **每台裝置各自設定**：mini 和 Air 可以播不同人物、不同照片寬度
- **老平板友善**：伺服器先把照片縮到 1024px 再傳，HEIC 自動轉 JPG（需 pillow-heif，Docker 內建），前端 ES5、單張圖片元素、不定時重整頁面
- **時鐘＋天氣**：Open-Meteo 免費天氣（免金鑰），伺服器抓取並快取
- **不重複輪播**：隨機播放用 shuffle-bag，一輪播完才重新洗牌，不會重複；播過的縮圖自動清掉、接下來 5 張預先補進快取池，池子大小固定、空間不累積（上限 500MB 仍為保底）
- **夜間模式**：設定時段自動變暗，只留大時鐘
- **資安**：管理密碼保護設定、NAS 密碼只登入一次不存檔、容器非 root、唯讀檔案系統。詳見 [SECURITY.md](SECURITY.md)

## 需求

- 一台能 24 小時開著的機器跑 Docker：Synology NAS、樹莓派、迷你電腦都可以
- Synology Photos，人物已在「人物」相簿命名（相簿模式見下方限制）
- 舊 iPad（iOS 9 以上）或任何能開網頁的平板，和伺服器同一個區網

## 安裝

不用懂程式。映像已預建好，安裝只是拉映像啟動，不用現場建置。

映像：`ghcr.io/mr-muyi-dong/old-ipad-photo-frame`

### 方法 A：Synology NAS（最常見）

1. 下載本專案的 `docker-compose.yml` 一個檔案。

   [![下載 docker-compose.yml](https://img.shields.io/badge/%E4%B8%8B%E8%BC%89-docker--compose.yml-2ea44f?style=for-the-badge)](https://github.com/mr-muyi-dong/old-ipad-photo-frame/releases/latest/download/docker-compose.yml)
2. DSM 開 **File Station**，在 `docker` 資料夾裡建一個 `photo-frame` 資料夾，把 `docker-compose.yml` 上傳進去。
3. 開 **Container Manager → 專案 → 新增**：
   - 專案名稱：`photo-frame`
   - 路徑：選剛才的 `docker/photo-frame` 資料夾
   - 來源：選「使用現有的 docker-compose.yml」
4. 一路下一步。「網頁入口設定」那頁**不要勾** Web Station，直接下一步。
5. 完成後等它拉映像啟動（約一分鐘），專案狀態變綠色就是成功。
6. 電腦瀏覽器開 `http://<NAS IP>:18080`，看到相框畫面就是裝好了。

### 方法 B：一般電腦／樹莓派（Docker）

```bash
mkdir photo-frame && cd photo-frame
# 把 docker-compose.yml 放進這個資料夾
docker compose up -d
```

### 第一次設定（在 iPad 上完成）

1. iPad 和 NAS 連同一個 Wi-Fi。Safari 開 `http://<NAS IP>:18080`。
2. 點 Safari 的分享按鈕（方框向上箭頭）→ **加入主畫面** → **新增**，之後從主畫面的 Muyi 圖示開啟，就是全螢幕播放、沒有網址列（不要用 Safari 分頁播，網址列會佔畫面）。Android Chrome 則是右上角選單 → **加到主畫面**。儲存設定後畫面也會再提醒這一步。
3. 點一下畫面，照畫面上的步驟來：第 1 步設定管理密碼（自己想一個，之後改設定要輸入）。
4. 第 2 步連接 NAS：位址填 `http://<NAS IP>:5000`，輸入 DSM 帳號密碼。密碼只用來登入一次，不會存檔。家人也有帳號的話，之後在「帳號」分頁再加。
5. 第 3 步進入設定選單，分四個分頁：「播放來源」點縮圖卡片選人物或相簿、「播放方式」調間隔和顯示方式、「天氣地點」選城市、「帳號」管理 NAS 帳號。選好按下方「儲存設定」，開始播放。
6. iPad 設定 → 一般 → 自動鎖定 → **永不**，插著電放著。

> 人物要先在 Synology Photos 的「人物」相簿命名，設定畫面才選得到。
> 開兩步驟驗證的帳號無法登入，請建專用帳號（只給 Synology Photos 權限）。

### 更新

- Synology：專案停止 → 清除 → 建立 → 啟動，自動拉新版映像。設定和照片快取在 volume 裡，不會被刪。
- 一般 Docker：`docker compose pull && docker compose up -d`

### 常見問題

| 症狀 | 解法 |
|---|---|
| Permission denied '/data/cache' | 舊版映像問題，更新到最新映像即可（啟動時自動修正權限） |
| 開網頁連不上 | 確認專案是綠色運行中；iPad 和 NAS 同一個 Wi-Fi；IP 和 18080 有沒有打錯 |
| 18080 被占用 | 改 `docker-compose.yml` 左邊數字，例如 `"18081:8080"`，網址跟著改 |
| 新增帳號失敗 | 位址要含 `http://` 和 `:5000`；帳號不能開兩步驟驗證；確認該帳號有 Synology Photos 權限 |
| 人物清單是空的 | 先在 Synology Photos「人物」相簿把人命名，再回來重新開啟設定 |
| 照片播一陣子跳回桌面 | 老 iPad 記憶體不足：照片寬度設 1024、間隔拉長到 30 秒以上、關閉其他 App、自動鎖定設永不 |
| mini 連不上 Wi-Fi | iPad mini 1 不支援 WPA3，路由器開一個 WPA2 的 2.4GHz SSID 給它 |
| 天氣沒顯示 | 確認 NAS 能上網；設定裡選好城市後要按儲存 |
| 憑證過期提示 | 重新新增該帳號即可，設定不會消失 |

AI 助理代裝請看 [AI-INSTALL.md](AI-INSTALL.md)，有逐步檢查點。

## 設定說明

設定選單分四個分頁，改完按下方「儲存設定」：

| 分頁 | 內容 |
|---|---|
| 播放來源 | 人物／相簿縮圖卡片，點一下選取、再點取消，可跨帳號混搭 |
| 播放方式 | 每張停留時間（10 秒／30 秒／1 分鐘／5 分鐘或自填）、完整顯示或填滿畫面、隨機播放、時鐘開關、照片大小（mini 建議 1024、Air 可用 1536）、夜間模式時間 |
| 天氣地點 | 天氣開關、選城市或搜尋地名，自動填座標（預設台北） |
| 帳號 | 查看／移除已連接的 NAS 帳號，再加家人帳號 |

## 資料與備份

所有狀態在 Docker volume `photo-frame-data`：`config.json`（設定、管理密碼雜湊）、`sid-*.txt`
（NAS 登入憑證，權限 600）、`cache/`（縮圖快取，上限預設 500MB，
可用 `CACHE_MAX_MB` 調整）。備份用 `docker run --rm -v photo-frame-data:/data -v $PWD:/backup alpine tar czf /backup/frame-data.tgz -C /data .`；刪除 volume 等於重置。

## 已知限制（誠實說明）

- **相簿 API 未在真實 NAS 驗證**：人物模式已實測；相簿列表用
  `SYNO.Foto.Browse.Album`，若你的 DSM 版本不支援，相簿區會顯示空白，
  不影響人物播放。歡迎回報測試結果。
- **HEIC**：Docker 版內建 pillow-heif 轉檔；某些 CPU 架構若裝不上，
  HEIC 照片會被跳過並寫入 log，其餘照片照常播放。
- **兩步驟驗證帳號無法登入**：請在 DSM 建一個專用帳號（只給 Synology
  Photos 權限、不開兩步驟）給相框用。
- **登入憑證會過期**：過期時設定畫面會提示，重新新增該帳號即可。
- **只支援個人空間**，不支援 Synology Photos 共用空間。
- **不要把 18080 連接埠轉發到網際網路**，這是區網家電，見 SECURITY.md。

## 開發

```bash
pip install Pillow
python3 -m unittest discover -s tests -v
PORT=18080 DATA_DIR=./data python3 run.py   # http://127.0.0.1:18080
```

技術：Python 3.12 標準函式庫 + Pillow（唯一相依），前端原生 ES5，
無框架、無外部字型與資產，iOS 9 Safari 可跑。

## 授權

MIT，見 [LICENSE](LICENSE)。

## 如何更新

新版釋出後，設定頁「帳號」分頁底部的軟體版本會顯示新版通知。在 Container Manager 對專案按「停止」再按「建立」，會自動拉最新映像。設定和帳號都在 volume 裡，不會不見。不要按「刪除」。
