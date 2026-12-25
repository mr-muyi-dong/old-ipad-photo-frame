# 安全說明與威脅模型

這是一個**區網家電**，設計前提是：伺服器只在家庭區網內可達。
請不要把 18080 連接埠轉發到網際網路，也不要用反向代理公開它。

## 保護了什麼

- **管理操作**（新增 NAS 帳號、改設定）：需要管理密碼（PBKDF2-SHA256
  雜湊儲存，20 萬輪）；登入有失敗次數限制與鎖定；session cookie 為
  HttpOnly + SameSite=Lax，狀態變更請求另需自訂標頭防 CSRF。
- **NAS 密碼**：只在新增帳號時用來登入一次，**永遠不存檔**。
  伺服器只保存 DSM 發的登入憑證（sid），檔案權限 600，放在 data volume。
- **照片連結**：帶 HMAC 簽章的 token，無法猜測或竄改成其他照片。
- **容器**：非 root 執行、唯讀檔案系統、drop 所有 capabilities、
  no-new-privileges；唯一可寫的是 data volume。
- **輸入驗證**：設定值全部夾限範圍；裝置 ID、帳號名做字元過濾，
  無路徑穿越；請求 body 有大小上限。
- **安全標頭**：CSP、X-Content-Type-Options、X-Frame-Options、Referrer-Policy。

## 沒有保護什麼（已知取捨）

- **看照片不用登入**：同區網的任何裝置都能開相框頁面、看播放清單
  裡的照片。這是為了讓老 iPad 免登入全螢幕播放的取捨。
  介意的話，請把相框放在獨立 VLAN／訪客網路，或只勾選不敏感的照片。
- **sid 等同憑證**：拿到 `data/sid-*.txt` 的人可以用該帳號讀 Synology
  Photos。請保護 data 資料夾，備份也要加密；建議用只給 Photos 權限的
  專用 DSM 帳號，洩漏時影響最小。
- **HTTP 明文**：區網內用 HTTP（老 iPad 對新 TLS 支援差）。
  NAS 位址若用 http，登入密碼在區網內是明文傳輸；
  介意請讓 DSM 用 https 並在新增帳號時填 https 位址。
- **天氣查詢**會把經緯度送到 Open-Meteo（免費服務，免金鑰）。

## 回報漏洞

請開 GitHub issue 描述問題（不要附上你的 sid、密碼或 data 資料夾）。
