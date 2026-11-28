'use strict';

(() => {
  if (window.__ycComboLoaded) return;
  window.__ycComboLoaded = true;

  const { h, uid, preview } = YC;
  const t = (key, params) => I18N.t(key, params);

  // ================= 樣式（Shadow DOM 內，用 adoptedStyleSheets 避開頁面 CSP） =================
  const CSS = `
    :host { all: initial; }
    .wrap {
      position: fixed; right: 0; bottom: 70px; display: flex; align-items: flex-end;
      pointer-events: auto; z-index: 2147483000;
      font: 13px/1.4 Roboto, Arial, "Noto Sans TC", "Microsoft JhengHei", "Noto Sans JP", "Yu Gothic UI", Meiryo, sans-serif;
      transition: transform .18s ease, bottom .15s ease;
      --bg:#fff; --fg:#0f0f0f; --sub:#606060; --line:#d0d0d0; --btn:#f2f2f2; --btn-h:#e2e2e2; --acc:#065fd4;
    }
    .wrap.dark { --bg:#212121; --fg:#f1f1f1; --sub:#aaa; --line:#444; --btn:#303030; --btn-h:#3f3f3f; --acc:#3ea6ff; }
    .wrap:not(.open) { transform: translateX(var(--w)); }
    .tab {
      width: 22px; height: 84px; margin-bottom: 8px; padding: 0; cursor: pointer;
      writing-mode: vertical-rl; letter-spacing: 2px; font-size: 12px;
      border: 1px solid var(--line); border-right: none; border-radius: 8px 0 0 8px;
      background: var(--bg); color: var(--fg);
    }
    .tab:hover { background: var(--btn-h); }
    .body {
      position: relative; box-sizing: border-box; width: var(--w); height: var(--h);
      display: flex; flex-direction: column;
      background: var(--bg); color: var(--fg); border: 1px solid var(--line); border-right: none;
      border-radius: 8px 0 0 0; box-shadow: -2px 0 8px rgba(0,0,0,.25);
    }
    .head { display: flex; align-items: center; gap: 4px; padding: 6px 8px; border-bottom: 1px solid var(--line); }
    .title { flex: 1; min-width: 0; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .title small { font-weight: 400; color: var(--sub); margin-left: 6px; }
    .icon { width: 26px; height: 26px; padding: 0; cursor: pointer; border: none; border-radius: 4px;
      background: var(--btn); color: var(--fg); font-size: 14px; }
    .icon:hover { background: var(--btn-h); }
    .auto { flex-shrink: 0; width: 15px; height: 15px; margin: 0 4px; cursor: pointer; accent-color: var(--acc); }
    .list { flex: 1; overflow-y: auto; padding: 6px 8px 10px; }
    .sec { margin: 8px 0 4px; font-size: 11px; color: var(--sub); }
    .sec:first-child { margin-top: 0; }
    .grid { display: flex; flex-wrap: wrap; gap: 4px; }
    .combo { max-width: 100%; box-sizing: border-box; padding: 3px 8px; cursor: pointer; text-align: left;
      border: 1px solid var(--line); border-radius: 14px; background: var(--btn); color: var(--fg);
      font: inherit; white-space: pre-wrap; word-break: break-all; }
    .combo:hover { background: var(--btn-h); border-color: var(--acc); }
    .combo .name { display: block; font-size: 10px; color: var(--sub); line-height: 1.2; }
    .combo img, .pv img { height: 20px; width: auto; vertical-align: middle; }
    .empty { color: var(--sub); padding: 12px 4px; }
    .form { padding: 8px; border-bottom: 1px solid var(--line); display: flex; flex-direction: column; gap: 6px; }
    .form[hidden] { display: none; }
    .form input, .form select { box-sizing: border-box; width: 100%; padding: 4px 6px; font: inherit;
      border: 1px solid var(--line); border-radius: 4px; background: var(--bg); color: var(--fg); }
    .pv { padding: 4px 6px; border: 1px dashed var(--line); border-radius: 4px; white-space: pre-wrap; word-break: break-all; max-height: 56px; overflow: auto; }
    .hint { color: #d93025; font-size: 11px; }
    .hint:empty { display: none; }
    .row { display: flex; gap: 6px; justify-content: flex-end; }
    .row button { padding: 4px 12px; cursor: pointer; border: 1px solid var(--line); border-radius: 4px;
      background: var(--btn); color: var(--fg); font: inherit; }
    .row button.ok { background: var(--acc); color: #fff; border-color: var(--acc); }
    .toast { position: absolute; left: 8px; right: 8px; bottom: 8px; padding: 6px 10px; border-radius: 6px;
      background: rgba(0,0,0,.85); color: #fff; font-size: 12px; opacity: 0; pointer-events: none; transition: opacity .2s; }
    .toast.show { opacity: 1; }
  `;

  // ================= 狀態 =================
  let data = null;
  let channel = { id: null, name: '' };
  let ui = {};
  let isOpen = false;
  let lastVideoId = null;
  let failCount = 0;
  let busy = false;
  let pendingParts = [];
  let autoCollapse = true; // 只屬於這個聊天室視窗；預設值來自設定頁
  let toastTimer;
  let known = new Set(); // 目前頻道貼圖庫已有的 emojiId，避免每次都讀寫 storage
  let emoteQueue = Promise.resolve();

  // 擴充功能重新載入／更新後，已開啟頁面裡的舊腳本會失效（chrome.runtime 變成 undefined）
  const alive = () => {
    try { return !!(chrome.runtime && chrome.runtime.id); } catch (e) { return false; }
  };
  const showStale = () => {
    if (ui.title) ui.title.replaceChildren(t('panel.stale'));
  };

  // ================= 頻道偵測 =================
  function getVideoId() {
    const fromUrl = (u) => {
      try {
        const x = new URL(u);
        return x.searchParams.get('v') || (x.pathname.match(/^\/live\/([\w-]{11})/) || [])[1] || null;
      } catch (e) {
        return null;
      }
    };
    // 內嵌在 watch 頁面的聊天室網址通常沒有 v，要從父頁面取（同源，可讀）
    let id = fromUrl(location.href);
    if (!id) {
      try { id = fromUrl(window.parent.location.href); } catch (e) { /* 跨網域嵌入 */ }
    }
    return id;
  }

  async function detectChannel(videoId) {
    // 方法 1：抓該影片的 watch 頁面，解析 videoDetails（以 videoId 為準，不受 SPA 切換殘留影響）
    try {
      const res = await fetch('/watch?v=' + encodeURIComponent(videoId), { credentials: 'same-origin' });
      const html = await res.text();
      const m =
        html.match(/"videoDetails":\{[^}]*?"channelId":"(UC[\w-]{22})"/) ||
        html.match(/"channelId":"(UC[\w-]{22})"/);
      if (m) {
        let name = '';
        const n = html.match(/"videoDetails":\{[\s\S]*?"author":"((?:[^"\\]|\\.)*)"/);
        if (n) { try { name = JSON.parse('"' + n[1] + '"'); } catch (e) { /* ignore */ } }
        return { id: m[1], name };
      }
    } catch (e) { /* 往下試備援 */ }
    // 方法 2（備援）：父頁面的 meta
    try {
      const meta = window.parent.document.querySelector('meta[itemprop="channelId"]');
      if (meta && YC.isChannelId(meta.content)) return { id: meta.content, name: '' };
    } catch (e) { /* ignore */ }
    return null;
  }

  async function refreshChannel() {
    if (busy) return;
    const vid = getVideoId();
    if (!vid) return;
    if (vid === lastVideoId && (channel.id || failCount >= 3)) return;
    busy = true;
    try {
      if (vid !== lastVideoId) { lastVideoId = vid; failCount = 0; channel = { id: null, name: '' }; known = new Set(); }
      const c = await detectChannel(vid);
      if (c) channel = c; else failCount++;
      render();
      await primeHarvest();
    } finally {
      busy = false;
    }
  }

  // ================= 輸入框：讀取 / 插入 =================
  function getInput() { return ycQuery(YC_SEL.input); }

  // 把輸入框目前內容解析成 parts（會員貼圖是 data-emoji-id 含 "/" 的 <img>）
  function readInputParts() {
    const input = getInput();
    const parts = [];
    if (!input) return parts;
    const pushText = (t) => {
      t = YC.oneLine(t);
      if (!t) return;
      const last = parts[parts.length - 1];
      if (last && last.type === 'text') last.value += t; else parts.push({ type: 'text', value: t });
    };
    const walk = (node) => {
      for (const n of node.childNodes) {
        if (n.nodeType === 3) pushText(n.nodeValue);
        else if (n.nodeName === 'IMG') {
          const emojiId = n.getAttribute('data-emoji-id') || '';
          const alt = n.getAttribute('alt') || '';
          const src = YC.safeSrc(n.src);
          if (emojiId.includes('/') && src) {
            // emojiId = "擁有者頻道ID/貼圖ID"：擁有者不是目前頻道 → 通用貼圖（YouTube 內建）
            const owner = emojiId.split('/')[0];
            const general = channel.id ? owner !== channel.id : YC.GENERAL_EMOJI_OWNERS.includes(owner);
            parts.push({ type: 'emote', alt, src, emojiId, tooltip: n.getAttribute('shared-tooltip-text') || alt, general });
          } else pushText(alt); // 一般 emoji：alt 就是字元
        } else if (n.nodeName === 'BR') {
          /* 單行限制，忽略換行 */
        } else walk(n);
      }
    };
    walk(input);
    return parts;
  }

  function buildNodes(parts) {
    const frag = document.createDocumentFragment();
    for (const p of parts) {
      if (p.type === 'emote' && YC.safeSrc(p.src)) {
        const img = document.createElement('img');
        img.className = 'emoji yt-formatted-string style-scope yt-live-chat-text-input-field-renderer';
        img.src = p.src;
        img.alt = p.alt || '';
        if (p.emojiId) img.setAttribute('data-emoji-id', p.emojiId);
        img.setAttribute('shared-tooltip-text', p.tooltip || p.alt || '');
        img.setAttribute('aria-label', p.tooltip || p.alt || '');
        frag.append(img);
      } else {
        frag.append(document.createTextNode(p.type === 'emote' ? p.alt || '' : p.value || ''));
      }
    }
    return frag;
  }

  function insertParts(parts) {
    const input = getInput();
    if (!input) { toast(t('panel.noInput')); return false; }
    input.focus();
    const sel = window.getSelection();
    let range;
    if (sel.rangeCount && input.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      range = sel.getRangeAt(0);
    } else {
      range = document.createRange();
      range.selectNodeContents(input);
      range.collapse(false); // 游標放到最後
    }
    range.deleteContents();
    const frag = buildNodes(parts);
    const last = frag.lastChild;
    range.insertNode(frag);
    if (last) {
      range.setStartAfter(last);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    // 通知 YouTube 的元件「內容變了」（啟用送出按鈕等）
    input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText' }));
    return true;
  }

  // ================= 貼圖庫：收集「已新增頻道」的頻道專屬貼圖 =================
  // 來源 1：頁面 ytInitialData（由 harvest-main.js 掃描）；來源 2：目前 DOM 中出現的貼圖（選擇器、聊天訊息）
  // 只收集擁有者 = 目前頻道的貼圖；頻道尚未新增（沒有組合 / 沒手動新增）就完全不收集。
  function addEmotes(found, authoritative) {
    const cid = channel.id;
    if (!cid || !data.channels[cid]) return;
    const mine = found.filter((e) => e && typeof e.emojiId === 'string' && e.emojiId.split('/')[0] === cid);
    // authoritative（ytInitialData 的清單，順序 = 原生順序）即使都已收集過也要比對順序
    const fresh = authoritative ? mine : mine.filter((e) => !known.has(e.emojiId));
    if (!fresh.length) return;
    for (const e of fresh) known.add(e.emojiId);
    emoteQueue = emoteQueue
      .then(async () => {
        const lib = await YC.loadEmotes();
        const { list, changed } = YC.mergeEmotes(lib[cid] || [], fresh, authoritative);
        if (changed) {
          lib[cid] = list;
          await YC.saveEmotes(lib);
        }
      })
      .catch(() => {});
  }

  function scanDomEmotes() {
    const found = [];
    for (const img of document.querySelectorAll('img[data-emoji-id*="/"]')) {
      const alt = img.getAttribute('alt') || '';
      found.push({
        alt,
        src: img.currentSrc || img.src,
        emojiId: img.getAttribute('data-emoji-id'),
        tooltip: img.getAttribute('shared-tooltip-text') || alt,
      });
    }
    return found;
  }

  function harvest(full) {
    if (!channel.id || !data.channels[channel.id]) return;
    if (full) document.dispatchEvent(new Event('yc-request')); // 請 MAIN world 腳本回報 ytInitialData 裡的貼圖
    addEmotes(scanDomEmotes());
  }

  async function primeHarvest() {
    if (!channel.id) return;
    const lib = await YC.loadEmotes();
    known = new Set((lib[channel.id] || []).map((e) => e.emojiId));
    harvest(true);
  }

  // ================= UI =================
  function toast(msg, ms = 2400) {
    ui.toast.textContent = msg;
    ui.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove('show'), ms);
  }

  function setOpen(v) {
    isOpen = v;
    ui.wrap.classList.toggle('open', v);
    if (v) reposition();
    else ui.form.hidden = true;
  }

  function reposition() {
    const ip = ycQuery(YC_SEL.inputPanel);
    let bottom = 70;
    let height = data.settings.panelHeight;
    if (ip) {
      bottom = Math.max(0, window.innerHeight - ip.getBoundingClientRect().top);
      // 表情選擇器展開（輸入框下方出現大片空間）：固定在右下角，蓋在選擇器上，不遮到輸入列
      const input = getInput();
      const picker = ycQuery(YC_SEL.picker);
      if (input) {
        const below = window.innerHeight - input.getBoundingClientRect().bottom;
        const pickerOpen = below > 100 || (picker && picker.getBoundingClientRect().height > 60);
        if (pickerOpen && below - 8 >= 120) {
          bottom = 0;
          height = Math.min(height, below - 8);
        }
      }
    }
    height = Math.max(100, Math.min(height, window.innerHeight - bottom - 40)); // 不超出聊天室上緣
    // 寬度不超出聊天室實際寬度（扣掉左側 22px 的把手與一點邊距）；直向螢幕時聊天室很窄
    const width = Math.max(100, Math.min(data.settings.panelWidth, window.innerWidth - 22 - 4));
    ui.wrap.style.setProperty('--w', width + 'px');
    ui.wrap.style.bottom = bottom + 'px';
    ui.wrap.style.setProperty('--h', height + 'px');
  }

  function applySettings() {
    reposition(); // --w / --h 由 reposition 依目前版面決定
  }

  function renderCombo(c) {
    return h(
      'button',
      { class: 'combo', title: c.name ? t('panel.comboTitle', { name: c.name, text: YC.plain(c.parts) }) : YC.plain(c.parts), onclick: () => { if (insertParts(c.parts) && autoCollapse) setOpen(false); } },
      c.name ? h('span', { class: 'name' }, c.name) : null,
      preview(c.parts)
    );
  }

  function render() {
    if (!ui.wrap) return;
    ui.wrap.classList.toggle('dark', document.documentElement.hasAttribute('dark'));
    ui.title.replaceChildren(t('panel.title'), h('small', null, channel.id ? channel.name || channel.id : t('panel.noChannel')));
    ui.list.replaceChildren();

    const local = channel.id && data.channels[channel.id] ? data.channels[channel.id].combos || [] : [];
    const sections = [];
    if (local.length) sections.push([channel.name ? t('panel.sectionChannelNamed', { name: channel.name }) : t('thisChannel'), local]);
    if (data.global.length) sections.push([t('general'), data.global]);

    if (!sections.length) {
      ui.list.append(h('div', { class: 'empty' }, t('panel.empty')));
    }
    for (const [label, combos] of sections) {
      ui.list.append(h('div', { class: 'sec' }, label), h('div', { class: 'grid' }, combos.map(renderCombo)));
    }
  }

  // ---- 「＋」：把目前輸入框內容存成組合 ----
  function updateHint() {
    const hasEmote = pendingParts.some((p) => p.type === 'emote' && !p.general);
    ui.fHint.textContent =
      hasEmote && ui.fScope.value === 'global' ? t('panel.hintChannelEmote') : '';
  }

  // 找出內容完全相同的組合（只比對內容，不比對名稱）：目前頻道與通用兩個清單都檢查
  function findDuplicate(d, parts) {
    const key = YC.partsKey(parts);
    const local = channel.id && d.channels[channel.id] ? d.channels[channel.id].combos || [] : [];
    for (const [where, list] of [['channel', local], ['global', d.global]]) {
      const hit = list.find((c) => YC.partsKey(c.parts) === key);
      if (hit) return { where, name: hit.name };
    }
    return null;
  }
  const dupMessage = (dup) =>
    t(dup.name ? 'panel.dupNamed' : 'panel.dup', { where: t(dup.where === 'channel' ? 'thisChannel' : 'general'), name: dup.name });

  function openSaveForm() {
    const parts = readInputParts();
    if (!parts.length) { toast(t('panel.emptyInput')); return; }
    const dup = findDuplicate(data, parts);
    if (dup) { toast(dupMessage(dup), 3600); return; }
    pendingParts = parts;
    ui.fName.value = '';
    ui.fScope.replaceChildren();
    if (channel.id) ui.fScope.append(h('option', { value: 'channel' }, channel.name ? t('panel.scopeChannelNamed', { name: channel.name }) : t('thisChannel')));
    ui.fScope.append(h('option', { value: 'global' }, t('general')));
    ui.fScope.value = channel.id ? 'channel' : 'global';
    ui.fPv.replaceChildren(...preview(parts));
    updateHint();
    ui.form.hidden = false;
    ui.fName.focus();
  }

  function openOptions() {
    if (!alive()) { showStale(); return; }
    chrome.runtime.sendMessage({ type: 'openOptions' });
  }

  async function confirmSave() {
    if (!alive()) { showStale(); return; }
    const d = await YC.load();
    const dup = findDuplicate(d, pendingParts); // 其他視窗剛存過同樣內容的情況
    if (dup) { ui.form.hidden = true; toast(dupMessage(dup), 3600); return; }
    const combo = { id: uid(), name: ui.fName.value.trim(), parts: pendingParts };
    if (ui.fScope.value === 'channel' && channel.id) {
      const ch = (d.channels[channel.id] = d.channels[channel.id] || { name: channel.name, combos: [] });
      if (!ch.name && channel.name) ch.name = channel.name;
      ch.combos.push(combo);
    } else {
      d.global.push(combo);
    }
    await YC.save(d);
    data = d;
    ui.form.hidden = true;
    render();
    toast(t('panel.saved'));
    harvest(true); // 頻道若是剛被新增，立刻收集它的貼圖
  }

  // 語言切換後整個面板重建（文字都在建立時寫入）；保留展開狀態
  function rebuildUI() {
    const wasOpen = isOpen;
    const host = document.getElementById('yt-combo-host');
    if (host) host.remove();
    ui = {};
    buildUI();
    applySettings();
    render();
    setOpen(wasOpen);
  }

  function buildUI() {
    const host = document.createElement('div');
    host.id = 'yt-combo-host';
    host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483000;';
    const root = host.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    root.adoptedStyleSheets = [sheet];

    ui.title = h('div', { class: 'title' });
    ui.auto = h('input', {
      type: 'checkbox', class: 'auto', checked: autoCollapse,
      title: t('panel.autoCollapseTip'),
      onchange: (e) => { autoCollapse = e.target.checked; },
    });
    ui.fName = h('input', { type: 'text', placeholder: t('panel.namePh'), onkeydown: (e) => { if (e.key === 'Enter') confirmSave(); } });
    ui.fScope = h('select', { onchange: updateHint });
    ui.fPv = h('div', { class: 'pv' });
    ui.fHint = h('div', { class: 'hint' });
    ui.form = h(
      'div',
      { class: 'form', hidden: true },
      ui.fPv, ui.fName, ui.fScope, ui.fHint,
      h('div', { class: 'row' },
        h('button', { onclick: () => (ui.form.hidden = true) }, t('common.cancel')),
        h('button', { class: 'ok', onclick: confirmSave }, t('common.save')))
    );
    ui.list = h('div', { class: 'list' });
    ui.toast = h('div', { class: 'toast' });

    ui.wrap = h(
      'div',
      { class: 'wrap' },
      h('button', { class: 'tab', title: t('panel.toggleTip'), onclick: () => setOpen(!isOpen) }, t('panel.title')),
      h(
        'div',
        { class: 'body' },
        h('div', { class: 'head' },
          ui.title,
          ui.auto,
          h('button', { class: 'icon', title: t('panel.addTip'), onclick: openSaveForm }, '＋'),
          h('button', { class: 'icon', title: t('panel.optionsTip'), onclick: openOptions }, '⚙'),
          h('button', { class: 'icon', title: t('panel.collapseTip'), onclick: () => setOpen(false) }, '›')),
        ui.form, ui.list, ui.toast
      )
    );
    // 點面板按鈕時不要搶走聊天輸入框的焦點 / 游標位置
    ui.wrap.addEventListener('mousedown', (e) => {
      if (!e.target.closest('input:not([type=checkbox]),select')) e.preventDefault();
    });
    root.append(ui.wrap);
    document.body.append(host);
  }

  // ================= 啟動 =================
  async function init() {
    data = await YC.load();
    await I18N.init();
    autoCollapse = data.settings.autoCollapse !== false;
    buildUI();
    applySettings();
    render();
    setOpen(!!data.settings.defaultOpen);
    refreshChannel();

    // 設定頁修改資料後即時更新
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes[I18N.KEY]) {
        I18N.apply(changes[I18N.KEY].newValue);
        rebuildUI();
      }
      if (area === 'local' && changes[YC.KEY]) {
        YC.load().then((d) => {
          const prev = data.settings.autoCollapse;
          data = d;
          if (d.settings.autoCollapse !== prev) { autoCollapse = d.settings.autoCollapse !== false; ui.auto.checked = autoCollapse; }
          applySettings();
          render();
        });
      }
    });
    // MAIN world 腳本回報 ytInitialData 裡的貼圖
    document.addEventListener('yc-emotes', (e) => {
      try { addEmotes(JSON.parse(e.detail), true); } catch (err) { /* ignore */ }
    });
    // 定期：貼齊輸入區上緣、偵測切換影片、同步深色模式、收集 DOM 裡新出現的貼圖
    const ro = new ResizeObserver(() => reposition());
    const watched = new WeakSet();
    const watch = () => {
      for (const list of [YC_SEL.inputPanel, YC_SEL.picker]) {
        const el = ycQuery(list);
        if (el && !watched.has(el)) { watched.add(el); ro.observe(el); }
      }
    };
    const timer = setInterval(() => {
      if (!alive()) { clearInterval(timer); showStale(); return; }
      watch();
      reposition();
      refreshChannel();
      harvest(false);
      ui.wrap.classList.toggle('dark', document.documentElement.hasAttribute('dark'));
    }, 1500);
    window.addEventListener('resize', reposition);
  }

  if (document.body) init(); else window.addEventListener('DOMContentLoaded', init);
})();
