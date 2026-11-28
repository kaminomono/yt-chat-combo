'use strict';

// 在頁面本身的 JS 環境（MAIN world）執行，才讀得到 window.ytInitialData。
// 不依賴固定路徑：遞迴掃描所有「有 emojiId（含 "/"）且有 image.thumbnails」的物件，
// 這樣聊天室的貼圖清單與近期訊息裡出現過的貼圖都會被收到。
// 與 content script 以 DOM 事件溝通（detail 用 JSON 字串，避免跨 world 物件傳遞問題）。
(() => {
  function scan() {
    const root = window.ytInitialData;
    if (!root) return [];
    // picker：位於 "emojis" 清單底下的貼圖（= 原生選擇器的順序）；others：其他地方（例如近期訊息）出現的貼圖
    const picker = [];
    const others = [];
    const seenP = new Set();
    const seenO = new Set();
    const stack = [[root, false]];
    let guard = 0;
    while (stack.length && guard++ < 500000) {
      const [o, inPicker] = stack.pop();
      if (!o || typeof o !== 'object') continue;
      if (Array.isArray(o)) {
        // 堆疊是後進先出，所以倒著放入，才能維持原本的順序
        for (let i = o.length - 1; i >= 0; i--) stack.push([o[i], inPicker]);
        continue;
      }
      if (typeof o.emojiId === 'string' && o.emojiId.includes('/') && o.image && Array.isArray(o.image.thumbnails) && o.image.thumbnails.length) {
        const seen = inPicker ? seenP : seenO;
        if (!seen.has(o.emojiId)) {
          seen.add(o.emojiId);
          // 取最大張的縮圖
          const best = o.image.thumbnails.reduce((a, b) => ((b.width || 0) >= (a.width || 0) ? b : a));
          const acc = o.image.accessibility && o.image.accessibility.accessibilityData;
          const alt = (Array.isArray(o.shortcuts) && o.shortcuts[0]) || (acc && acc.label) || '';
          (inPicker ? picker : others).push({ alt, src: best.url, emojiId: o.emojiId, tooltip: alt });
        }
        continue;
      }
      const keys = Object.keys(o);
      for (let i = keys.length - 1; i >= 0; i--) stack.push([o[keys[i]], inPicker || keys[i] === 'emojis']);
    }
    return picker.concat(others.filter((e) => !seenP.has(e.emojiId)));
  }

  document.addEventListener('yc-request', () => {
    try {
      document.dispatchEvent(new CustomEvent('yc-emotes', { detail: JSON.stringify(scan()) }));
    } catch (e) { /* ignore */ }
  });
})();
