# AI 安裝指南（給 AI 助理看的逐步說明）

你正在幫使用者安裝 Old iPad Photo Frame。照順序做，每步驗證後再下一步。
不要把服務公開到網際網路；不要把使用者的 NAS 密碼寫進任何檔案。

## 前置確認（先問使用者）

1. Docker 跑在哪：Synology NAS（型號？）、樹莓派、還是其他電腦？IP 是多少？
2. Synology Photos 的人物是否已命名？（沒命名就先請使用者去 Photos 的「人物」相簿命名）
3. 舊 iPad 型號與 iOS 版本？（mini 1 用照片寬度 1024；Air 1 可用 1536）
4. iPad 和伺服器是否同一個 Wi-Fi／區網？老 iPad mini 1 連不上 WPA3，
   需要 WPA2 的 2.4GHz SSID。

## 步驟

### 1. 取得程式並啟動

```bash
git clone https://github.com/mr-muyi-dong/old-ipad-photo-frame.git
cd old-ipad-photo-frame
docker compose up -d   # 拉預建映像，免現場建置
```

Synology Container Manager：新增專案 → 貼上本 repo 的 `docker-compose.yml`
→ 建立並啟動（會拉預建映像；Synology 建議先把 repo 上傳到 NAS 再建專案）。

驗證：`curl http://<伺服器IP>:18080/api/health` 應回 `{"ok": true, ...}`。
`heic` 欄位為 false 代表 HEIC 照片會被跳過，先告知使用者。

### 2. iPad 開啟

1. iPad Safari 開 `http://<伺服器IP>:18080`
2. 分享 → 加入主畫面 → 點圖示全螢幕開啟
3. 設定 → 一般 → 自動鎖定 → 永不；插著電放

### 3. 首次設定（使用者自己輸入密碼，你不要代填）

1. 點一下畫面 → 設定管理密碼（至少 8 字）
2. 輸入 NAS 位址（例 `http://192.168.1.10:5000`）、NAS 帳號密碼 → 新增帳號
   - 密碼只用來登入一次，伺服器只存登入憑證（sid）
   - 帳號若開兩步驟驗證會登入失敗：請使用者建專用帳號（只給 Photos 權限）
   - 家裡第二個帳號：再新增一次
3. 勾選要播的人物（或相簿）→ 儲存

驗證：照片開始輪播；左下角顯示時鐘與天氣。

### 4. 調整（依裝置）

- iPad mini 1：照片寬度 1024、間隔 30 秒以上；若仍會跳回桌面，
  寬度改 800、間隔拉長，並關閉 iPad 的通知／定位／背景重新整理
- iPad Air 1：寬度 1536
- 夜間模式：設定開始／結束小時

## 疑難排解

| 症狀 | 處理 |
|---|---|
| iPad 打不開頁面 | 確認同區網；mini 1 改連 WPA2 2.4GHz SSID |
| 新增帳號失敗 | 檢查 NAS 位址（含 :5000）、帳密、兩步驟驗證 |
| 人物清單空白 | Photos 人物未命名，或帳號登入失效（重新新增帳號） |
| 相簿清單空白 | 相簿 API 未在所有 DSM 版本驗證，改用人物模式 |
| 照片播一陣子跳回桌面 | 記憶體不足：寬度降到 800、間隔拉長、關背景功能 |
| 天氣沒顯示 | 伺服器要能連外網抓 Open-Meteo；檢查經緯度設定 |

## 安全紅線

- 不要設定路由器連接埠轉發，不要用 QuickConnect 公開這個服務
- 不要把 NAS 密碼、管理密碼寫進 compose、.env 或任何檔案
- `data/` 資料夾含登入憑證，不要分享或上傳到公開空間
