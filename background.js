'use strict';

// service worker：開啟管理頁、定期自動備份
// Chrome service worker 需要 importScripts；Firefox event page 已由 manifest 的 scripts 載入 common.js
if (typeof importScripts === 'function') importScripts('common.js');

const ALARM = 'ycombo-backup-check';
const BACKUP_FOLDER = 'yt-chat-combo-backup'; // 固定存到「下載」資料夾底下的這個子資料夾
const CHECK_MINUTES = 15; // 每 15 分鐘檢查一次是否到了備份時間（錯過的會在下次檢查時補做）

// ---- 工具列圖示：直接開啟管理頁 ----
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

// ---- 訊息 ----
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return;
  // content script 無法直接呼叫 openOptionsPage，由 service worker 代為處理
  if (msg.type === 'openOptions') { chrome.runtime.openOptionsPage(); return; }
  if (msg.type === 'backupNow') {
    runBackup().then(sendResponse, (e) => sendResponse({ ok: false, error: String(e && e.message || e) }));
    return true; // 非同步回應
  }
  if (msg.type === 'backupConfigChanged') {
    syncAlarm().then(checkDue).then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
    return true;
  }
});

chrome.runtime.onInstalled.addListener(() => { syncAlarm(); });
chrome.runtime.onStartup.addListener(() => { syncAlarm().then(checkDue); });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === ALARM) checkDue(); });
syncAlarm();

// ---- 排程 ----
async function syncAlarm() {
  const cfg = await YC.loadBackup();
  const cur = await chrome.alarms.get(ALARM);
  if (cfg.enabled && !cur) chrome.alarms.create(ALARM, { delayInMinutes: 1, periodInMinutes: CHECK_MINUTES });
  if (!cfg.enabled && cur) await chrome.alarms.clear(ALARM);
}

async function checkDue() {
  const cfg = await YC.loadBackup();
  if (!cfg.enabled) return;
  const every = Math.max(1, Number(cfg.intervalHours) || 24) * 3600 * 1000;
  if (Date.now() - (cfg.lastAt || 0) >= every - 60 * 1000) await runBackup().catch(() => {});
}

// ---- 備份 ----
const pad = (n) => String(n).padStart(2, '0');
function stamp() {
  const d = new Date();
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
// service worker 沒有 URL.createObjectURL，改用 data URL（base64，避免中文被展開成 %XX 而超過長度上限）
function toDataUrl(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return 'data:application/json;base64,' + btoa(bin);
}
async function removeOld(rec) {
  try { await chrome.downloads.removeFile(rec.id); } catch (e) { /* 檔案已被使用者刪除 */ }
  try { await chrome.downloads.erase({ id: rec.id }); } catch (e) { /* ignore */ }
}

async function runBackup() {
  const cfg = await YC.loadBackup();
  try {
    const data = await YC.load();
    const json = JSON.stringify(YC.buildExport(data, await YC.loadEmotes()), null, 2);
    const filename = `${BACKUP_FOLDER}/yt-chat-combo-${stamp()}.json`;
    const id = await chrome.downloads.download({ url: toDataUrl(json), filename, conflictAction: 'uniquify', saveAs: false });

    // 只更新「執行結果」欄位，避免蓋掉期間在設定頁改的設定
    const cur = await YC.loadBackup();
    cur.files = [...cur.files, { id, name: filename, at: Date.now() }];
    const keep = YC.clamp(cur.keep, 1, 100, 7);
    while (cur.files.length > keep) await removeOld(cur.files.shift());
    cur.lastAt = cur.lastTryAt = Date.now();
    cur.lastStatus = 'ok';
    cur.lastError = '';
    await YC.saveBackup(cur);
    return { ok: true, name: filename };
  } catch (e) {
    const cur = await YC.loadBackup();
    cur.lastTryAt = Date.now();
    cur.lastStatus = 'error';
    cur.lastError = String((e && e.message) || e);
    await YC.saveBackup(cur);
    return { ok: false, error: cur.lastError };
  }
}
