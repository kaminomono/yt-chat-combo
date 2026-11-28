'use strict';

(async () => {
  const { h, uid } = YC;
  const t = (key, params) => I18N.t(key, params);
  const $ = (id) => document.getElementById(id);
  await I18N.init();
  let data = await YC.load();
  let scope = 'global'; // 'global' 或頻道 ID
  let importMode = 'merge';
  let importKind = 'all'; // 'all' 完整備份 | 'one' 單一頻道
  let oneScope = 'global'; // 單一頻道匯出：目前選的範圍
  let chanDragFrom = null; // 調整頻道順序：被拖曳的頻道索引
  let bk = await YC.loadBackup(); // 自動備份設定與狀態
  const TABS = ['combos', 'order', 'settings', 'backup'];
  let tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'combos';
  let rowDragFrom = null; // 組合列表拖曳排序：被拖曳的組合索引

  const getList = (s) => (s === 'global' ? data.global : (data.channels[s] || {}).combos || []);
  const persist = async () => { await YC.save(data); render(); };
  const btn = (label, fn, title) => h('button', { title: title || '', onclick: fn }, label);

  // ================= 主畫面 =================
  function render() {
    applyStatic();
    const sel = $('scope');
    sel.replaceChildren(h('option', { value: 'global' }, t('general')));
    for (const id of YC.orderedChannelIds(data)) {
      sel.append(h('option', { value: id }, (data.channels[id].name || t('unnamed')) + '　' + id));
    }
    if (scope !== 'global' && !data.channels[scope]) scope = 'global';
    sel.value = scope;

    $('chanbar').hidden = scope === 'global';
    if (scope !== 'global') $('chname').value = data.channels[scope].name || '';

    $('pw').value = data.settings.panelWidth;
    $('ph').value = data.settings.panelHeight;
    $('po').checked = !!data.settings.defaultOpen;
    $('pc').checked = data.settings.autoCollapse !== false;

    renderOrder();
    renderBackup();
    showTab();

    const list = getList(scope);
    const box = $('list');
    box.replaceChildren();
    if (!list.length) box.append(h('p', { class: 'muted' }, t('opt.noCombos')));
    list.forEach((c, i) => {
      const row = h('div', {
        class: 'row',
        ondragover: (e) => {
          if (rowDragFrom === null) return;
          e.preventDefault();
          const r = row.getBoundingClientRect();
          const after = e.clientY > r.top + r.height / 2;
          row.classList.toggle('over-bottom', after);
          row.classList.toggle('over-top', !after);
        },
        ondragleave: () => row.classList.remove('over-top', 'over-bottom'),
        ondrop: async (e) => {
          if (rowDragFrom === null) return;
          e.preventDefault();
          const r = row.getBoundingClientRect();
          const from = rowDragFrom;
          let to = i + (e.clientY > r.top + r.height / 2 ? 1 : 0);
          if (from < to) to--;
          rowDragFrom = null;
          if (to === from) { render(); return; }
          list.splice(to, 0, list.splice(from, 1)[0]);
          await persist();
        },
      },
        h('span', {
          class: 'grip',
          title: t('opt.dragTip'),
          draggable: 'true',
          ondragstart: (e) => {
            rowDragFrom = i;
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(i));
            e.dataTransfer.setDragImage(row, 10, 10);
            row.classList.add('dragging');
          },
          ondragend: () => {
            rowDragFrom = null;
            box.querySelectorAll('.dragging, .over-top, .over-bottom').forEach((x) => x.classList.remove('dragging', 'over-top', 'over-bottom'));
          },
        }, '⠿'),
        h('div', { class: 'meta' },
          h('b', null, c.name || t('noName')),
          h('div', { class: 'combo' }, YC.preview(c.parts))),
        h('div', { class: 'ops' },
          btn('↑', () => move(i, -1), t('opt.up')),
          btn('↓', () => move(i, 1), t('opt.down')),
          btn(t('opt.edit'), () => openEditor(i)),
          btn(t('opt.delete'), () => del(i))));
      box.append(row);
    });
  }

  async function move(i, dir) {
    const list = getList(scope);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    await persist();
  }

  async function del(i) {
    if (!confirm(t('opt.confirmDelCombo'))) return;
    getList(scope).splice(i, 1);
    await persist();
  }

  // ================= 編輯 / 新增對話框 =================
  async function openEditor(index) {
    const list = getList(scope);
    const orig = index == null ? null : list[index];
    const st = {
      name: orig ? orig.name || '' : '',
      scope,
      parts: orig ? JSON.parse(JSON.stringify(orig.parts)) : [{ type: 'text', value: '' }],
    };
    const lib = await YC.loadEmotes(); // 各頻道已收集的貼圖
    const dlg = $('dlg');

    // ---- 「上一步」：每次修改前先存一份快照 ----
    const history = [];
    let undoBtn = null;
    let typing = false; // 同一段連續輸入只記一次快照
    const snap = () => {
      history.push(JSON.parse(JSON.stringify(st)));
      if (history.length > 50) history.shift();
      if (undoBtn) undoBtn.disabled = false;
    };
    const typed = () => { if (!typing) { snap(); typing = true; } };
    const typedDone = () => { typing = false; };
    const undo = () => {
      const prev = history.pop();
      if (!prev) return;
      st.name = prev.name;
      st.scope = prev.scope;
      st.parts = prev.parts;
      typing = false;
      draw();
    };

    const swap = (k, dir) => {
      const j = k + dir;
      if (j < 0 || j >= st.parts.length) return;
      snap();
      [st.parts[k], st.parts[j]] = [st.parts[j], st.parts[k]];
      draw();
    };

    // ---- 拖曳排序（只有左側的 ⠿ 把手可拖，避免和文字輸入框衝突）----
    let dragFrom = null;
    const clearDrag = () => {
      dragFrom = null;
      dlg.querySelectorAll('.dragging, .over-top, .over-bottom').forEach((x) => x.classList.remove('dragging', 'over-top', 'over-bottom'));
    };

    const draw = () => {
      // 重繪前記住捲動位置（連續點貼圖時不要跳回頂端）
      const prevLib = dlg.querySelector('.lib');
      const libTop = prevLib ? prevLib.scrollTop : 0;
      const dlgTop = dlg.scrollTop;

      const scopeSel = h('select', { onchange: (e) => { snap(); st.scope = e.target.value; draw(); } },
        h('option', { value: 'global' }, t('general')),
        YC.orderedChannelIds(data).map((id) => h('option', { value: id }, (data.channels[id].name || t('unnamed')) + '　' + id)));
      scopeSel.value = st.scope;

      // 貼圖庫：點一下加到內容最後面
      const emotes = st.scope === 'global' ? null : lib[st.scope] || [];
      let libBox;
      if (emotes === null) {
        libBox = h('p', { class: 'muted' }, t('opt.libEmptyGlobal'));
      } else if (!emotes.length) {
        libBox = h('p', { class: 'muted' }, t('opt.libEmpty'));
      } else {
        libBox = h('div', null,
          h('div', { class: 'muted' }, t('opt.libTitle', { n: emotes.length })),
          h('div', { class: 'lib' },
            emotes.map((em) =>
              h('button', {
                title: em.alt || '',
                onclick: () => {
                  snap();
                  st.parts.push({ type: 'emote', alt: em.alt, src: em.src, emojiId: em.emojiId, tooltip: em.tooltip || em.alt, general: false });
                  draw();
                },
              }, h('img', { src: YC.safeSrc(em.src), alt: em.alt || '' })))));
      }

      undoBtn = h('button', { class: 'undo', title: t('opt.undoTip'), disabled: !history.length, onclick: undo }, t('opt.undo'));

      dlg.replaceChildren(
        h('h3', null, index == null ? t('opt.dlgNew') : t('opt.dlgEdit')),
        h('label', null, t('opt.nameLabel'),
          h('input', { type: 'text', value: st.name, oninput: (e) => { typed(); st.name = e.target.value; }, onchange: typedDone })),
        h('label', null, t('opt.belongs'), scopeSel),
        h('div', null, t('opt.contentLabel')),
        ...st.parts.map((p, k) => {
          const row = h('div', {
            class: 'prow',
            ondragover: (e) => {
              if (dragFrom === null) return;
              e.preventDefault();
              const r = row.getBoundingClientRect();
              const after = e.clientY > r.top + r.height / 2;
              row.classList.toggle('over-bottom', after);
              row.classList.toggle('over-top', !after);
            },
            ondragleave: () => row.classList.remove('over-top', 'over-bottom'),
            ondrop: (e) => {
              if (dragFrom === null) return;
              e.preventDefault();
              const r = row.getBoundingClientRect();
              const from = dragFrom;
              let to = k + (e.clientY > r.top + r.height / 2 ? 1 : 0);
              if (from < to) to--;
              if (to === from) { clearDrag(); return; }
              snap();
              st.parts.splice(to, 0, st.parts.splice(from, 1)[0]);
              draw();
            },
          },
            h('span', {
              class: 'grip',
              title: t('opt.dragTip'),
              draggable: 'true',
              ondragstart: (e) => {
                dragFrom = k;
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(k));
                e.dataTransfer.setDragImage(row, 10, 10);
                row.classList.add('dragging');
              },
              ondragend: clearDrag,
            }, '⠿'),
            p.type === 'emote'
              ? [h('img', { src: YC.safeSrc(p.src), alt: p.alt || '' }), h('code', null, p.alt || t('opt.emoteFallback'))]
              : h('input', { type: 'text', value: p.value, oninput: (e) => { typed(); p.value = YC.oneLine(e.target.value); }, onchange: typedDone }),
            btn('↑', () => swap(k, -1)),
            btn('↓', () => swap(k, 1)),
            btn('✕', () => { snap(); st.parts.splice(k, 1); draw(); }));
          return row;
        }),
        h('div', null, btn(t('opt.addText'), () => {
          snap();
          st.parts.push({ type: 'text', value: '' });
          draw();
          const ins = dlg.querySelectorAll('.prow input');
          if (ins.length) ins[ins.length - 1].focus();
        })),
        libBox,
        h('div', { class: 'actions' },
          undoBtn,
          btn(t('common.cancel'), () => dlg.close()),
          btn(t('common.save'), async () => {
            const parts = st.parts.filter((p) => p.type === 'emote' || (p.value || '') !== '');
            if (!parts.length) { alert(t('opt.emptyContent')); return; }
            // 新增，或搬到別的範圍時：該範圍已有內容完全相同的組合就不重複
            if (index == null || st.scope !== scope) {
              const key = YC.partsKey(parts);
              const dup = getList(st.scope).find((c) => YC.partsKey(c.parts) === key);
              if (dup) { alert(t(dup.name ? 'opt.dupNamed' : 'opt.dup', { name: dup.name })); return; }
            }
            const combo = { id: orig ? orig.id : uid(), name: st.name.trim(), parts };
            if (index != null && st.scope === scope) {
              list[index] = combo;
            } else {
              if (index != null) list.splice(index, 1);
              getList(st.scope).push(combo);
              scope = st.scope;
            }
            dlg.close();
            await persist();
          }))
      );

      const newLib = dlg.querySelector('.lib');
      if (newLib) newLib.scrollTop = libTop;
      dlg.scrollTop = dlgTop;
    };
    draw();
    dlg.showModal();
  }

  // ================= 語言 =================
  // 把 HTML 裡 data-i18n 標記的文字換成目前語言，並重建語言下拉選單
  function applyStatic() {
    document.documentElement.lang = I18N.htmlLang();
    document.title = t('opt.pageTitle');
    for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of document.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
    const sel = $('lang');
    sel.replaceChildren(h('option', { value: 'auto' }, t('lang.auto')), ...I18N.LANGS.map(([code, name]) => h('option', { value: code }, name)));
    sel.value = I18N.setting;
  }
  $('lang').addEventListener('change', async (e) => {
    I18N.apply(e.target.value);
    await I18N.save(e.target.value);
    render();
  });

  // ================= 分頁 =================
  function showTab() {
    for (const t of TABS) {
      $('tab-' + t).hidden = t !== tab;
      document.querySelector('#tabs [data-tab="' + t + '"]').classList.toggle('active', t === tab);
    }
    $('toolbar').hidden = tab !== 'combos'; // 「範圍／頻道名稱」列只在組合管理分頁顯示
  }
  $('tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    tab = b.dataset.tab;
    history.replaceState(null, '', '#' + tab);
    showTab();
  });

  // ================= 調整頻道順序 =================
  function renderOrder() {
    const box = $('orderlist');
    box.replaceChildren();
    box.append(h('div', { class: 'row fixed' },
      h('span', { class: 'grip off', title: t('opt.orderFixedTip') }, '📌'),
      h('div', { class: 'meta' },
        h('b', null, t('general')),
        h('div', { class: 'muted' }, t('opt.orderFixed', { n: data.global.length })))));
    const ids = YC.orderedChannelIds(data);
    if (!ids.length) box.append(h('p', { class: 'muted' }, t('order.none')));
    ids.forEach((id, i) => {
      const ch = data.channels[id];
      const row = h('div', {
        class: 'row',
        ondragover: (e) => {
          if (chanDragFrom === null) return;
          e.preventDefault();
          const r = row.getBoundingClientRect();
          const after = e.clientY > r.top + r.height / 2;
          row.classList.toggle('over-bottom', after);
          row.classList.toggle('over-top', !after);
        },
        ondragleave: () => row.classList.remove('over-top', 'over-bottom'),
        ondrop: async (e) => {
          if (chanDragFrom === null) return;
          e.preventDefault();
          const r = row.getBoundingClientRect();
          const from = chanDragFrom;
          let to = i + (e.clientY > r.top + r.height / 2 ? 1 : 0);
          if (from < to) to--;
          chanDragFrom = null;
          if (to === from) { renderOrder(); return; }
          await moveChannel(from, to);
        },
      },
        h('span', {
          class: 'grip',
          title: t('opt.dragTip'),
          draggable: 'true',
          ondragstart: (e) => {
            chanDragFrom = i;
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(i));
            e.dataTransfer.setDragImage(row, 10, 10);
            row.classList.add('dragging');
          },
          ondragend: () => {
            chanDragFrom = null;
            box.querySelectorAll('.dragging, .over-top, .over-bottom').forEach((x) => x.classList.remove('dragging', 'over-top', 'over-bottom'));
          },
        }, '⠿'),
        h('div', { class: 'meta' },
          h('b', null, ch.name || t('unnamed')),
          h('div', { class: 'muted' }, id + '・' + t('opt.nCombos', { n: (ch.combos || []).length }))),
        h('div', { class: 'ops' },
          btn('↑', () => moveChannel(i, i - 1), t('opt.up')),
          btn('↓', () => moveChannel(i, i + 1), t('opt.down'))));
      box.append(row);
    });
  }

  async function moveChannel(from, to) {
    const ids = YC.orderedChannelIds(data);
    if (to < 0 || to >= ids.length || from === to) return;
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    data.channelOrder = ids;
    await persist();
  }

  // ================= 組合管理的按鈕 =================
  $('scope').addEventListener('change', (e) => { scope = e.target.value; render(); });
  $('add').addEventListener('click', () => openEditor(null));

  $('addchan').addEventListener('click', async () => {
    const id = (prompt(t('opt.promptId')) || '').trim();
    if (!id) return;
    if (!YC.isChannelId(id)) { alert(t('opt.badId')); return; }
    if (!data.channels[id]) {
      const name = (prompt(t('opt.promptName')) || '').trim();
      data.channels[id] = { name, combos: [] };
    }
    scope = id;
    await persist();
  });

  $('chname').addEventListener('change', async (e) => {
    if (scope === 'global') return;
    data.channels[scope].name = e.target.value.trim();
    await persist();
  });

  $('delchan').addEventListener('click', async () => {
    if (scope === 'global') return;
    if (!confirm(t('opt.confirmDelChannel'))) return;
    const lib = await YC.loadEmotes();
    delete lib[scope];
    await YC.saveEmotes(lib);
    delete data.channels[scope];
    data.channelOrder = (data.channelOrder || []).filter((x) => x !== scope);
    scope = 'global';
    await persist();
  });

  // ================= 面板設定 =================
  const saveSettings = async () => {
    data.settings = {
      panelWidth: YC.clamp($('pw').value, 200, 480, 280),
      panelHeight: YC.clamp($('ph').value, 120, 600, 240),
      defaultOpen: $('po').checked,
      autoCollapse: $('pc').checked,
    };
    await persist();
  };
  for (const id of ['pw', 'ph', 'po', 'pc']) $(id).addEventListener('change', saveSettings);
  $('resetsize').addEventListener('click', async () => {
    data.settings.panelWidth = YC.DEFAULT_SETTINGS.panelWidth;
    data.settings.panelHeight = YC.DEFAULT_SETTINGS.panelHeight;
    await persist();
  });

  // ================= 匯出 / 匯入 =================
  const today = () => new Date().toISOString().slice(0, 10);
  const download = (obj, filename) => {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };

  // ---- 匯出 ----
  $('exp-all').addEventListener('click', async () => download(YC.buildExport(data, await YC.loadEmotes()), 'yt-chat-combo-all-' + today() + '.json'));
  $('exp-one-scope').addEventListener('change', (e) => { oneScope = e.target.value; });
  $('exp-one').addEventListener('click', () => {
    const name = oneScope === 'global' ? t('general') : data.channels[oneScope].name || oneScope;
    download(YC.buildChannelExport(data, oneScope), 'yt-chat-combo-' + name.replace(/[\\/:*?"<>|]/g, '_') + '-' + today() + '.json');
  });

  // ---- 匯入（完整備份 / 單一頻道共用同一個檔案選擇器）----
  const pickFile = (kind, mode) => { importKind = kind; importMode = mode; $('file').click(); };
  $('imp-merge').addEventListener('click', () => pickFile('all', 'merge'));
  $('imp-over').addEventListener('click', () => {
    if (!confirm(t('opt.confirmOverAll'))) return;
    pickFile('all', 'overwrite');
  });
  $('imp1-merge').addEventListener('click', () => pickFile('one', 'merge'));
  $('imp1-over').addEventListener('click', () => pickFile('one', 'overwrite'));

  // 把 src 裡內容不重複的組合加進 target，回傳新增數量
  const mergeInto = (target, src) => {
    const seen = new Set(target.map((c) => YC.partsKey(c.parts)));
    let n = 0;
    for (const c of src) {
      const k = YC.partsKey(c.parts);
      if (!seen.has(k)) { target.push(c); seen.add(k); n++; }
    }
    return n;
  };

  $('file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let raw;
    try { raw = JSON.parse(await f.text()); } catch (err) { alert(t('opt.badJson')); return; }
    const isChannelFile = !!(raw && raw.kind === 'channel' && raw.channel);
    if (importKind === 'one') {
      if (!isChannelFile) { alert(t('opt.notChannelFile')); return; }
      await importOne(raw.channel);
    } else {
      if (isChannelFile) { alert(t('opt.isChannelFile')); return; }
      await importAll(raw);
    }
  });

  async function importAll(raw) {
    const inc = YC.sanitize(raw);
    let added = 0;
    if (importMode === 'overwrite') {
      data = inc;
      added = inc.global.length + Object.values(inc.channels).reduce((n, c) => n + c.combos.length, 0);
    } else {
      added += mergeInto(data.global, inc.global);
      for (const id of YC.orderedChannelIds(inc)) { // 依備份檔的頻道順序加入，新頻道排在現有頻道後面
        const ch = inc.channels[id];
        const cur = (data.channels[id] = data.channels[id] || { name: ch.name, combos: [] });
        if (!cur.name && ch.name) cur.name = ch.name;
        added += mergeInto(cur.combos, ch.combos);
      }
    }
    data.channelOrder = YC.orderedChannelIds(data);
    await persist();
    // 備份檔帶有貼圖庫時一併合併（覆蓋模式也只做合併，不刪除既有貼圖）
    if (raw && raw.emotes) {
      const lib = await YC.loadEmotes();
      if (YC.mergeEmoteLibrary(lib, raw.emotes)) await YC.saveEmotes(lib);
    }
    alert(t(importMode === 'overwrite' ? 'opt.importedAllOver' : 'opt.importedAllMerge', { n: added }));
  }

  async function importOne(ch) {
    const id = ch.id;
    if (id !== 'global' && !YC.isChannelId(id)) { alert(t('opt.badChannelId')); return; }
    const combos = YC.cleanCombos(ch.combos);
    const name = String(ch.name || '');
    const label = id === 'global' ? t('general') : name || id;
    let added = 0;
    if (importMode === 'overwrite') {
      if (!confirm(t('opt.confirmOverOne', { label }))) return;
      if (id === 'global') data.global = combos;
      else {
        const cur = (data.channels[id] = data.channels[id] || { name, combos: [] });
        if (!cur.name && name) cur.name = name;
        cur.combos = combos;
      }
      added = combos.length;
    } else if (id === 'global') {
      added = mergeInto(data.global, combos);
    } else {
      const cur = (data.channels[id] = data.channels[id] || { name, combos: [] });
      if (!cur.name && name) cur.name = name;
      added = mergeInto(cur.combos, combos);
    }
    data.channelOrder = YC.orderedChannelIds(data);
    await persist();
    alert(t(importMode === 'overwrite' ? 'opt.importedOneOver' : 'opt.importedOneMerge', { label, n: added }));
  }

  // ================= 定期自動備份 =================
  function renderBackup() {
    // 單一頻道匯出的下拉選單（通用固定第一個）
    const sel = $('exp-one-scope');
    sel.replaceChildren(h('option', { value: 'global' }, t('general')));
    for (const id of YC.orderedChannelIds(data)) sel.append(h('option', { value: id }, (data.channels[id].name || t('unnamed')) + '　' + id));
    if (oneScope !== 'global' && !data.channels[oneScope]) oneScope = 'global';
    sel.value = oneScope;

    $('bk-enabled').checked = !!bk.enabled;
    $('bk-interval').value = String(bk.intervalHours);
    $('bk-keep').value = bk.keep;
    const lines = [];
    if (bk.lastAt) lines.push(t('bk.lastOk', { time: new Date(bk.lastAt).toLocaleString(I18N.lang) }));
    if (bk.lastStatus === 'error') lines.push(t('bk.lastFail', { time: new Date(bk.lastTryAt).toLocaleString(I18N.lang), error: bk.lastError }));
    $('bk-status').textContent = lines.join('　') || t(bk.enabled ? 'bk.enabledNone' : 'bk.disabled');
    $('bk-files').replaceChildren(...[...bk.files].reverse().map((f) => h('li', null, new Date(f.at).toLocaleString(I18N.lang) + '　' + f.name)));
  }

  const saveBackupCfg = async () => {
    const cur = await YC.loadBackup(); // 只改設定欄位，保留執行結果欄位
    cur.enabled = $('bk-enabled').checked;
    cur.intervalHours = Number($('bk-interval').value) || 24;
    cur.keep = YC.clamp($('bk-keep').value, 1, 100, 7);
    await YC.saveBackup(cur);
    bk = cur;
    renderBackup();
    chrome.runtime.sendMessage({ type: 'backupConfigChanged' }).catch(() => {}); // 通知背景程式重設排程；剛啟用時會立刻備份一次
  };
  for (const id of ['bk-enabled', 'bk-interval', 'bk-keep']) $(id).addEventListener('change', saveBackupCfg);

  $('bk-now').addEventListener('click', async () => {
    $('bk-now').disabled = true;
    try {
      const r = await chrome.runtime.sendMessage({ type: 'backupNow' });
      if (!r || !r.ok) alert(t('bk.failed', { error: (r && r.error) || t('bk.unknownError') }));
    } catch (err) {
      alert(t('bk.failed', { error: err }));
    }
    bk = await YC.loadBackup();
    renderBackup();
    $('bk-now').disabled = false;
  });
  $('bk-show').addEventListener('click', () => {
    const last = bk.files[bk.files.length - 1];
    if (!last) { alert(t('bk.noFiles')); return; }
    try { chrome.downloads.show(last.id); } catch (err) { alert(t('bk.openFail', { error: err })); }
  });

  // 其他分頁（例如聊天室裡按「＋」）或背景備份改了資料時同步
  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== 'local') return;
    if (changes[I18N.KEY]) { I18N.apply(changes[I18N.KEY].newValue); render(); }
    if (changes[YC.KEY] && !$('dlg').open) { data = await YC.load(); render(); }
    if (changes[YC.BACKUP_KEY]) { bk = await YC.loadBackup(); renderBackup(); }
  });

  render();
})();
