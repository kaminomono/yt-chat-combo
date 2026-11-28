'use strict';

/**
 * 共用模組（content script 與 options 頁面共用）
 *
 * 資料結構：
 * {
 *   version: 1,
 *   global:   [ Combo, ... ],                         // 陣列順序即顯示順序
 *   channels: { "UCxxxx": { name, combos: [Combo] } },
 *   settings: { panelWidth, panelHeight, defaultOpen }
 * }
 * Combo = { id, name, parts: [Part] }
 * Part  = { type:'text', value }
 *       | { type:'emote', alt, src, emojiId, tooltip }   // 會員貼圖 / 頻道自訂表情
 * （一般 unicode emoji 直接當成 text 存）
 */
const YC = (() => {
  const KEY = 'ytcombo';
  const DEFAULT_SETTINGS = { panelWidth: 280, panelHeight: 240, defaultOpen: false, autoCollapse: true };
  // YouTube 內建通用貼圖的 emojiId 前綴（"擁有者ID/貼圖ID"）；偵測不到頻道時用它判斷
  const GENERAL_EMOJI_OWNERS = ['UCkszU2WH9gy1mb0dV-11UJg'];

  const clamp = (n, lo, hi, d) => {
    n = Number(n);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d;
  };
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const oneLine = (s) => String(s).replace(/[\r\n]+/g, ' ');
  const safeSrc = (s) => (typeof s === 'string' && /^https:\/\//.test(s) ? s : '');
  const isChannelId = (s) => /^UC[\w-]{22}$/.test(s);

  async function load() {
    const r = await chrome.storage.local.get(KEY);
    const d = r[KEY] || {};
    return {
      version: 1,
      global: Array.isArray(d.global) ? d.global : [],
      channels: d.channels && typeof d.channels === 'object' ? d.channels : {},
      channelOrder: Array.isArray(d.channelOrder) ? d.channelOrder : [],
      settings: { ...DEFAULT_SETTINGS, ...(d.settings || {}) },
    };
  }
  const save = (d) => chrome.storage.local.set({ [KEY]: d });

  // ---- 頻道順序：「通用」固定第一個（不在此列），其餘依 channelOrder；沒列到的頻道排在後面 ----
  function orderedChannelIds(d) {
    const ids = [];
    for (const id of d.channelOrder || []) if (d.channels[id] && !ids.includes(id)) ids.push(id);
    for (const id of Object.keys(d.channels)) if (!ids.includes(id)) ids.push(id);
    return ids;
  }

  // ---- 匯出資料格式 ----
  // 完整備份：通用 + 全部頻道 + 頻道順序 + 面板設定；有傳入 emotes 時一併帶上貼圖庫（給 Android 版使用）
  const buildExport = (d, emotes) => ({
    kind: 'all',
    version: 1,
    exportedAt: new Date().toISOString(),
    global: d.global,
    channels: d.channels,
    channelOrder: orderedChannelIds(d),
    settings: d.settings,
    ...(emotes && typeof emotes === 'object' ? { emotes } : {}),
  });
  // 單一頻道（scope = 'global' 或頻道 ID）
  function buildChannelExport(d, scope) {
    const ch = scope === 'global' ? { name: 'General', combos: d.global } : d.channels[scope];
    return { kind: 'channel', version: 1, exportedAt: new Date().toISOString(), channel: { id: scope, name: (ch && ch.name) || '', combos: (ch && ch.combos) || [] } };
  }

  // ---- 定期自動備份設定（獨立存放，不進匯出檔）----
  const BACKUP_KEY = 'ytcombo_backup';
  const BACKUP_DEFAULT = { enabled: false, intervalHours: 24, folder: 'yt-chat-combo-backup', keep: 7, lastAt: 0, lastTryAt: 0, lastStatus: '', lastError: '', files: [] };
  async function loadBackup() {
    const r = await chrome.storage.local.get(BACKUP_KEY);
    const b = r[BACKUP_KEY] || {};
    return { ...BACKUP_DEFAULT, ...b, files: Array.isArray(b.files) ? b.files : [] };
  }
  const saveBackup = (c) => chrome.storage.local.set({ [BACKUP_KEY]: c });
  // 下載 API 只能存到「下載資料夾」底下的相對路徑：去掉絕對路徑、.. 與 Windows 不允許的字元
  function backupFolder(s) {
    const parts = String(s || '')
      .replace(/\\/g, '/')
      .split('/')
      .map((x) => x.trim().replace(/[<>:"|?*\u0000-\u001f]/g, ''))
      .filter((x) => x && x !== '.' && x !== '..');
    return parts.length ? parts.join('/') : BACKUP_DEFAULT.folder;
  }

  // ---- 貼圖庫：{ 頻道ID: [ {alt, src, emojiId, tooltip} ] }，獨立存放；完整備份會以 emotes 帶上（進聊天室也會重新收集）----
  const EMOTE_KEY = 'ytcombo_emotes';
  async function loadEmotes() {
    const r = await chrome.storage.local.get(EMOTE_KEY);
    return r[EMOTE_KEY] && typeof r[EMOTE_KEY] === 'object' ? r[EMOTE_KEY] : {};
  }
  const saveEmotes = (m) => chrome.storage.local.set({ [EMOTE_KEY]: m });
  // 只新增沒有的 emojiId，已存在的不覆蓋（避免無謂寫入）
  // authoritative = true：incoming 的順序就是 YouTube 原生順序，貼圖庫依它重新排序（沒出現在 incoming 的排在後面）
  function mergeEmotes(existing, incoming, authoritative) {
    const ids = new Set(existing.map((e) => e.emojiId));
    let list = existing.slice();
    let changed = false;
    for (const e of incoming) {
      if (!e || !e.emojiId || ids.has(e.emojiId) || !safeSrc(e.src)) continue;
      ids.add(e.emojiId);
      list.push({ alt: String(e.alt || ''), src: e.src, emojiId: String(e.emojiId), tooltip: String(e.tooltip || e.alt || '') });
      changed = true;
    }
    if (authoritative) {
      const rank = new Map();
      incoming.forEach((e, i) => { if (e && e.emojiId && !rank.has(e.emojiId)) rank.set(e.emojiId, i); });
      const r = (e) => (rank.has(e.emojiId) ? rank.get(e.emojiId) : 1e9);
      const sorted = list.slice().sort((a, b) => r(a) - r(b)); // sort 是穩定排序，沒有排名的維持原順序
      if (sorted.some((e, i) => e.emojiId !== list[i].emojiId)) { list = sorted; changed = true; }
    }
    return { list, changed };
  }
  // 匯入備份檔的 emotes：逐頻道合併（只加入沒有的貼圖，不刪除既有的），回傳是否有變動
  function mergeEmoteLibrary(lib, incoming) {
    let changed = false;
    if (!incoming || typeof incoming !== 'object') return changed;
    for (const [id, arr] of Object.entries(incoming)) {
      if (!isChannelId(id) || !Array.isArray(arr)) continue;
      const r = mergeEmotes(lib[id] || [], arr, false);
      if (r.changed) { lib[id] = r.list; changed = true; }
    }
    return changed;
  }

  // 比對用 key：連續文字視為同一段；貼圖以 emojiId（沒有就用名稱）比對；名稱不列入比對
  function partsKey(parts) {
    const out = [];
    for (const p of parts || []) {
      if (p && p.type === 'emote') out.push('e:' + (p.emojiId || p.alt || p.src || ''));
      else {
        const v = p && typeof p.value === 'string' ? p.value : '';
        if (out.length && out[out.length - 1].startsWith('t:')) out[out.length - 1] += v;
        else out.push('t:' + v);
      }
    }
    return out.filter((k) => k !== 't:').join('\u0001');
  }

  const plain = (parts) =>
    parts.map((p) => (p.type === 'emote' ? p.alt || '' : p.value || '')).join('');

  // 極簡 DOM 建構器（不使用 innerHTML，避開 Trusted Types 問題）
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (k === 'hidden' || k === 'disabled' || k === 'checked' || k === 'value') e[k] = k === 'value' ? v : !!v;
      else e.setAttribute(k, v);
    }
    for (const k of kids.flat(Infinity)) {
      if (k === null || k === undefined || k === false) continue;
      e.append(k.nodeType ? k : document.createTextNode(String(k)));
    }
    return e;
  }

  // 組合內容預覽（貼圖顯示為圖片）
  function preview(parts) {
    return parts.map((p) =>
      p.type === 'emote'
        ? safeSrc(p.src)
          ? h('img', { src: p.src, alt: p.alt || '', draggable: 'false' })
          : h('span', null, p.alt || '')
        : h('span', null, p.value || '')
    );
  }

  // ---- 匯入資料清理 ----
  function cleanParts(parts) {
    return (Array.isArray(parts) ? parts : [])
      .map((p) => {
        if (p && p.type === 'emote' && safeSrc(p.src)) {
          return {
            type: 'emote',
            alt: String(p.alt || ''),
            src: p.src,
            emojiId: String(p.emojiId || ''),
            tooltip: String(p.tooltip || p.alt || ''),
            general: !!p.general,
          };
        }
        if (p && p.type === 'text' && typeof p.value === 'string') {
          return { type: 'text', value: oneLine(p.value) };
        }
        return null;
      })
      .filter(Boolean);
  }
  function cleanCombos(arr) {
    return (Array.isArray(arr) ? arr : [])
      .map((c) => ({ id: uid(), name: String((c && c.name) || ''), parts: cleanParts(c && c.parts) }))
      .filter((c) => c.parts.length);
  }
  function sanitize(d) {
    d = d && typeof d === 'object' ? d : {};
    const out = { version: 1, global: cleanCombos(d.global), channels: {}, settings: {} };
    for (const [id, ch] of Object.entries(d.channels || {})) {
      if (isChannelId(id)) out.channels[id] = { name: String((ch && ch.name) || ''), combos: cleanCombos(ch && ch.combos) };
    }
    out.channelOrder = (Array.isArray(d.channelOrder) ? d.channelOrder : []).filter((id, i, a) => out.channels[id] && a.indexOf(id) === i);
    const s = d.settings || {};
    out.settings = {
      panelWidth: clamp(s.panelWidth, 200, 480, DEFAULT_SETTINGS.panelWidth),
      panelHeight: clamp(s.panelHeight, 120, 600, DEFAULT_SETTINGS.panelHeight),
      defaultOpen: !!s.defaultOpen,
      autoCollapse: s.autoCollapse === undefined ? true : !!s.autoCollapse,
    };
    return out;
  }

  return { KEY, DEFAULT_SETTINGS, GENERAL_EMOJI_OWNERS, clamp, uid, oneLine, safeSrc, isChannelId, load, save, loadEmotes, saveEmotes, mergeEmotes, mergeEmoteLibrary, partsKey, orderedChannelIds, buildExport, buildChannelExport, BACKUP_KEY, loadBackup, saveBackup, backupFolder, cleanCombos, plain, h, preview, sanitize };
})();
