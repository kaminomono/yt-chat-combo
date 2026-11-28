'use strict';

// YouTube 改版時，優先檢查這個檔案。每個項目可列多個候選，依序嘗試。
const YC_SEL = {
  // 聊天輸入框（contenteditable）
  input: [
    'yt-live-chat-text-input-field-renderer div#input[contenteditable]',
    'yt-live-chat-text-input-field-renderer #input',
    '#input[contenteditable]',
  ],
  // 整個輸入區（面板會貼在它的上緣）
  inputPanel: ['#input-panel', 'yt-live-chat-message-input-renderer'],
  // 原生表情選擇器（展開時面板改固定在右下角）
  picker: ['yt-emoji-picker-renderer'],
};

function ycQuery(list, root = document) {
  for (const s of list) {
    const el = root.querySelector(s);
    if (el) return el;
  }
  return null;
}
