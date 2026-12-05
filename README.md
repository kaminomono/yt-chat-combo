# 直播聊天室快速組合（v0.4.1 PoC）

在 YouTube 直播聊天室旁加上「快速組合」面板：把常用的文字 + 會員貼圖／emoji 存成組合，一鍵插入輸入框。支援 Chrome / Edge / Brave 等 Chromium 瀏覽器與 Firefox。

## 效果圖
<img src="docs/screenshot.png" alt="快速組合面板展開於直播聊天室右下方" width="520">

> 註：效果圖中的聊天室畫面擷取自頻道 [白玖ウタノ（UTANO ch.）](https://www.youtube.com/channel/UCNskpCCH661BeRJkN8n8d-A)，畫面中的貼圖與頻道內容版權皆屬原頻道所有。

## 專案結構
```
├─ manifest.json        Chromium 版 manifest（主要版本）
├─ background.js        service worker：開啟管理頁、定期自動備份
├─ common.js            共用資料存取與匯出入邏輯
├─ content-chat.js      聊天室面板
├─ harvest-main.js      於頁面 MAIN world 收集頻道貼圖
├─ selectors.js         YouTube DOM 選擇器（改版時只需改這裡）
├─ i18n.js / _locales/  多語系（繁中／English／日本語）
├─ options.html/.js     管理頁
├─ docs/              README 用的效果圖
├─ build-firefox.bat    雙擊即可產生 Firefox 版（呼叫 firefox/build.ps1）
└─ firefox/
   ├─ manifest.json     Firefox 版 manifest（其餘程式碼與 Chromium 版共用）
   └─ build.ps1         產生 Firefox 版到 dist/firefox
```

## 安裝：Chrome / Edge / Brave（載入未封裝項目）
1. 下載本專案（`git clone` 或 GitHub 上的 Code → Download ZIP 後解壓縮）
2. 開啟擴充功能頁：Chrome `chrome://extensions`／Edge `edge://extensions`／Brave `brave://extensions`
3. 開啟「開發人員模式」→「載入未封裝項目」→ 選擇 `yt-chat-combo` 資料夾 （擴充功能載入後，**資料夾就不能移動了**）
4. 重新整理 YouTube 直播頁面（改過程式碼後，擴充功能要按重新載入，**頁面也要重新整理**）

## 安裝：Firefox（128 以上）
Firefox 版與 Chromium 版共用同一份程式碼，只有 manifest 不同（`firefox/manifest.json`）。
1. 雙擊專案根目錄的 `build-firefox.bat`（或在根目錄執行 `powershell -ExecutionPolicy Bypass -File firefox/build.ps1`），會輸出到 `dist/firefox`
2. 測試：Firefox 開啟 `about:debugging` →「此 Firefox」→「載入暫用附加元件」→ 選 `dist/firefox/manifest.json`
3. 打包上架：`cd dist/firefox` 後執行 `web-ext build`（或 `web-ext sign`；AMO 的 JWT 金鑰請勿提交到 repo）
4. 修改版本號時，`manifest.json` 與 `firefox/manifest.json` 兩邊都要改

## 使用
- 聊天室最右側會出現「快速組合」把手，點擊展開／收合
- 新增組合：在聊天輸入框輸入文字，或用 **YouTube 原生表情選擇器**點選會員貼圖／emoji → 按面板上的「＋」→ 選擇存到「本頻道」或「通用」
- 點組合 = 插入輸入框游標處（不會自動送出），預設會自動摺疊面板（可在設定關閉）
- 面板標題列的核取方塊：暫時開關「選取後自動摺疊」，只影響目前這個聊天室視窗（預設值在管理頁）
- 存組合時，若本頻道或通用已有內容完全相同的組合，會提示並不重複儲存
- 展開原生表情選擇器時，面板會固定在右下角蓋在選擇器上，不會被推上去
- 貼圖庫：**已加入清單的頻道**（存過組合或在管理頁手動新增）在你進入其聊天室時，會自動收集該頻道的專屬貼圖；管理頁編輯組合時，歸屬選該頻道就能直接點選貼圖加入。尚未加入清單的頻道不會收集
- 管理頁組合列表：左側 ⠿ 把手可拖曳排序（也可用 ↑↓）
- 編輯組合：支援「上一步」復原、左側 ⠿ 把手拖曳排序（也可用 ↑↓）
- 面板 ⚙ 進入管理頁：改名、改文字、排序、搬移歸屬、匯出入
- 語言：預設「自動」（依瀏覽器介面語言），目前有繁體中文／English／日本語；可在管理頁右上角的「語言」下拉選單手動切換，切換後管理頁與已開啟的聊天室面板會立即更新。新增語言：在 `i18n.js` 的 `LANGS` 加一行並複製一份字典翻譯，再到 `_locales/<語言代碼>/messages.json` 加上擴充功能名稱與說明（新增 `_locales` 後，更新要在擴充功能頁按「重新載入」）
- 點瀏覽器工具列的擴充功能圖示，也會直接開啟管理頁（首次更新到 0.3.0 需在擴充功能頁按「重新載入」，並接受新增的「下載」「鬧鐘」權限；若圖示被收進拼圖選單，可以把它釘選到工具列）
- 管理頁分成四個分頁：組合管理／調整頻道順序／面板設定／匯出 / 匯入；組合管理分頁頂端的「範圍、頻道名稱」列會凍結，往下捲動時不會消失
- 調整頻道順序：「通用」固定第一個，其餘頻道可拖曳或按 ↑↓；順序會用在範圍與歸屬選單，並包含在完整備份裡
- 匯出 / 匯入：完整備份（含頻道順序與貼圖庫）與單一頻道（或通用）各自匯出入；匯入完整備份時，檔案裡的貼圖庫會合併進來（不會刪除既有貼圖）。貼圖庫也給 Android 版使用
- 定期自動備份：可選間隔與保留份數；備份檔固定存到瀏覽器下載資料夾底下的 yt-chat-combo-backup 子資料夾；超過份數自動刪除最舊的備份檔

## P0 驗證清單（請依序測）
1. 面板把手有出現在聊天室右側？（沒有 → 見下方除錯）
2. 面板標題旁顯示的是**正確的頻道名稱**？
3. 輸入文字 + 點一個會員貼圖 → 按「＋」存成組合，面板上該組合有顯示貼圖圖片？
4. 清空輸入框後，點該組合：貼圖有插入輸入框？**送出按鈕是否亮起、能正常送出且聊天室顯示為貼圖**（不是 `:_xxx:` 文字）？
5. 切到另一個頻道的直播：只顯示該頻道的組合 + 通用？
6. 深色模式、彈出式聊天室（popout）是否正常？

## 貼圖庫驗證
1. 先在某頻道聊天室存一個組合（讓頻道加入清單），重新整理聊天室
2. 管理頁 → 編輯組合 → 歸屬選該頻道 → 看「此頻道貼圖庫」有沒有出現、數量對不對
3. 沒出現時：先在聊天室開一次原生表情選擇器（會從畫面上補收集），再重開編輯視窗

## 除錯
- 開 DevTools（F12）→ Console 左上「JavaScript 內容」下拉選單 → 選 `live_chat` 那個 frame，才看得到本擴充功能的訊息／錯誤
- YouTube 改版造成找不到輸入框時，只需修改 `selectors.js`
- 回報問題時請附：Console 錯誤、第 2～4 項的結果

## 授權
[MIT](LICENSE)
