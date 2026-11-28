'use strict';

/**
 * 多語系：繁體中文 (zh-TW，原文)、English (en)、日本語 (ja)
 *
 * - 使用者設定存在 chrome.storage.local 的 ytcombo_lang：'auto'（預設，依瀏覽器介面語言）或語言代碼
 * - 缺字時依序退回 en → zh-TW → 顯示 key 本身
 * - 新增語言：在 LANGS 加一行、複製一份字典翻譯即可（tools 之外不需要改其他程式）
 * - 字串內不可出現反引號與 ${；參數用 {name} 表示
 */
const I18N = (() => {
  const KEY = 'ytcombo_lang';
  const LANGS = [
    ['zh-TW', '繁體中文'],
    ['en', 'English'],
    ['ja', '日本語'],
  ];

  const DICT = {
    // ============================== 繁體中文（原文）==============================
    'zh-TW': {
      'general': `通用`,
      'thisChannel': `本頻道`,
      'unnamed': `(未命名)`,
      'noName': `（無名稱）`,
      'common.cancel': `取消`,
      'common.save': `儲存`,

      // ---- 聊天室面板 ----
      'panel.stale': `擴充功能已更新，請重新整理此頁面`,
      'panel.title': `快速組合`,
      'panel.noChannel': `（未偵測到頻道）`,
      'panel.sectionChannelNamed': `本頻道｜{name}`,
      'panel.empty': `還沒有組合。先在聊天輸入框輸入文字、或用原生表情選擇器點選貼圖，再按上方的「＋」存成組合。`,
      'panel.noInput': `找不到聊天輸入框（尚未登入，或此聊天室無法發言）`,
      'panel.hintChannelEmote': `⚠ 內含頻道專屬貼圖：放在「通用」時，到其他頻道可能無法送出。`,
      'panel.dup': `這個組合已經存在於「{where}」，不重複儲存`,
      'panel.dupNamed': `這個組合已經存在於「{where}」（{name}），不重複儲存`,
      'panel.emptyInput': `輸入框是空的：先輸入文字，或用原生表情選擇器點選貼圖，再按「＋」`,
      'panel.scopeChannelNamed': `本頻道（{name}）`,
      'panel.saved': `已儲存組合`,
      'panel.autoCollapseTip': `選取組合後自動摺疊（只影響這個聊天室視窗；預設值在管理頁設定）`,
      'panel.namePh': `名稱（可留空）`,
      'panel.toggleTip': `展開 / 收合快速組合`,
      'panel.addTip': `把目前輸入框的內容存成新組合`,
      'panel.optionsTip': `管理組合 / 設定`,
      'panel.collapseTip': `收合`,
      'panel.comboTitle': `{name}：{text}`,

      // ---- 管理頁：共用 ----
      'opt.pageTitle': `直播聊天室快速組合｜設定`,
      'app.title': `直播聊天室快速組合`,
      'lang.label': `語言`,
      'lang.auto': `自動（跟隨瀏覽器）`,
      'tab.combos': `組合管理`,
      'tab.order': `調整頻道順序`,
      'tab.settings': `面板設定`,
      'tab.backup': `匯出 / 匯入`,

      // ---- 組合管理 ----
      'tb.scope': `範圍`,
      'tb.addCombo': `＋ 新增組合`,
      'tb.addChannel': `＋ 新增頻道`,
      'tb.channelName': `頻道名稱`,
      'tb.delChannel': `刪除此頻道與其所有組合`,
      'combos.tip': `提示：最方便的新增方式是在聊天室裡輸入文字／用原生表情選擇器點貼圖，再按面板上的「＋」。這裡主要用來整理、排序、改文字與搬移。`,
      'opt.noCombos': `這個範圍還沒有組合。`,
      'opt.dragTip': `拖曳排序`,
      'opt.up': `上移`,
      'opt.down': `下移`,
      'opt.edit': `編輯`,
      'opt.delete': `刪除`,
      'opt.confirmDelCombo': `確定刪除這個組合？`,
      'opt.promptId': `輸入頻道 ID（UC 開頭，共 24 字元）：`,
      'opt.badId': `格式不正確`,
      'opt.promptName': `頻道名稱（可留空）：`,
      'opt.confirmDelChannel': `確定刪除此頻道及其所有組合？`,

      // ---- 編輯視窗 ----
      'opt.dlgNew': `新增組合`,
      'opt.dlgEdit': `編輯組合`,
      'opt.nameLabel': `名稱（可留空）`,
      'opt.belongs': `歸屬`,
      'opt.contentLabel': `內容（單行；左側 ⠿ 可拖曳排序）`,
      'opt.emoteFallback': `(貼圖)`,
      'opt.addText': `＋ 文字 / emoji`,
      'opt.undo': `↶ 上一步`,
      'opt.undoTip': `復原上一個編輯動作`,
      'opt.emptyContent': `內容不能是空的`,
      'opt.dup': `這個範圍已經有內容完全相同的組合，不重複新增`,
      'opt.dupNamed': `這個範圍已經有內容完全相同的組合（{name}），不重複新增`,
      'opt.libEmptyGlobal': `歸屬選擇某個頻道後，這裡會列出該頻道已收集的貼圖。（通用組合不附貼圖庫）`,
      'opt.libEmpty': `尚未收集到此頻道的貼圖。頻道加入清單後，進入該頻道的直播聊天室一次即可自動收集。`,
      'opt.libTitle': `此頻道貼圖庫（{n} 個），點一下加入內容：`,

      // ---- 調整頻道順序 ----
      'order.tip': `「通用」固定在第一個；其餘頻道可以拖曳左側的 ⠿ 或按 ↑↓ 調整。這個順序會用在管理頁的「範圍」選單、組合的「歸屬」選單，也會包含在完整備份裡。`,
      'opt.orderFixedTip': `固定在第一個`,
      'opt.orderFixed': `固定在第一個・{n} 個組合`,
      'opt.nCombos': `{n} 個組合`,
      'order.none': `還沒有頻道。在聊天室存組合，或到「組合管理」按「＋ 新增頻道」。`,

      // ---- 面板設定 ----
      'set.width': `寬度`,
      'set.height': `高度`,
      'set.reset': `恢復預設大小`,
      'set.resetTip': `寬度與高度恢復為 280 × 240`,
      'set.defaultOpen': `開啟聊天室時預設展開`,
      'set.autoCollapse': `選取組合後自動摺疊面板（預設值）`,
      'set.note': `寬度、高度超過聊天室實際大小時，會自動縮小到放得下為止。聊天室面板標題列的核取方塊可暫時覆蓋「自動摺疊」，只影響該視窗。`,

      // ---- 匯出 / 匯入 ----
      'bk.allH': `完整備份（全部頻道）`,
      'bk.allNote': `包含「通用」、所有頻道的組合、頻道順序與面板設定（不含貼圖庫，進入聊天室會重新收集）。`,
      'bk.expAll': `匯出全部`,
      'bk.impMerge': `匯入（合併）`,
      'bk.impOver': `匯入（覆蓋全部）`,
      'bk.oneH': `單一頻道`,
      'bk.oneChannel': `頻道`,
      'bk.expOne': `匯出此頻道`,
      'bk.imp1Merge': `匯入單一頻道檔（合併）`,
      'bk.imp1Over': `匯入單一頻道檔（覆蓋該頻道）`,
      'bk.oneNote': `單一頻道檔只會影響檔案裡的那個頻道（或「通用」），其他頻道與頻道順序不受影響；檔案裡的頻道如果還不存在，會新增在最後面。`,
      'opt.confirmOverAll': `「覆蓋」會取代目前所有組合、頻道順序與面板設定，確定？`,
      'opt.badJson': `檔案不是有效的 JSON`,
      'opt.notChannelFile': `這不是單一頻道匯出檔。完整備份請用上面的「匯入（合併／覆蓋全部）」。`,
      'opt.isChannelFile': `這是單一頻道匯出檔，請改用「匯入單一頻道檔」。`,
      'opt.importedAllOver': `匯入完成：已取代為備份內容（共 {n} 個組合）`,
      'opt.importedAllMerge': `匯入完成：新增 {n} 個組合（內容相同的已略過）`,
      'opt.badChannelId': `檔案裡的頻道 ID 格式不正確`,
      'opt.confirmOverOne': `「覆蓋」會取代「{label}」目前所有組合（其他頻道不受影響），確定？`,
      'opt.importedOneOver': `匯入完成：「{label}」已取代為檔案內容（共 {n} 個組合）`,
      'opt.importedOneMerge': `匯入完成：「{label}」新增 {n} 個組合（內容相同的已略過）`,

      // ---- 定期自動備份 ----
      'bk.autoH': `定期自動備份`,
      'bk.enable': `啟用定期自動備份`,
      'bk.interval': `間隔`,
      'bk.every1': `每 1 小時`,
      'bk.every6': `每 6 小時`,
      'bk.every12': `每 12 小時`,
      'bk.every24': `每天`,
      'bk.every72': `每 3 天`,
      'bk.every168': `每週`,
      'bk.keep': `保留份數`,
      'bk.now': `立即備份一次`,
      'bk.show': `在資料夾中顯示最近一次備份`,
      'bk.note': `備份檔固定存到瀏覽器「下載」資料夾底下的 yt-chat-combo-backup 子資料夾（要換位置，請到瀏覽器設定修改預設下載位置）。超過保留份數時，會自動刪除最舊的備份檔。需要瀏覽器開著才會執行；電腦關機或瀏覽器沒開而錯過的，會在下次開啟後補做。備份時瀏覽器可能會短暫跳出下載提示。`,
      'bk.lastOk': `上次成功備份：{time}`,
      'bk.lastFail': `最近一次失敗（{time}）：{error}`,
      'bk.enabledNone': `已啟用，尚未備份過。`,
      'bk.disabled': `尚未啟用。`,
      'bk.failed': `備份失敗：{error}`,
      'bk.unknownError': `未知錯誤`,
      'bk.noFiles': `還沒有備份檔`,
      'bk.openFail': `無法開啟：{error}`,
    },

    // ============================== English ==============================
    en: {
      'general': `General`,
      'thisChannel': `This channel`,
      'unnamed': `(Unnamed)`,
      'noName': `(No name)`,
      'common.cancel': `Cancel`,
      'common.save': `Save`,

      'panel.stale': `Extension updated. Please reload this page.`,
      'panel.title': `Quick Combos`,
      'panel.noChannel': `(Channel not detected)`,
      'panel.sectionChannelNamed': `This channel | {name}`,
      'panel.empty': `No combos yet. Type text in the chat box, or pick stickers with YouTube's emoji picker, then press "+" above to save them as a combo.`,
      'panel.noInput': `Chat input not found (not signed in, or you can't chat here).`,
      'panel.hintChannelEmote': `⚠ Contains channel-specific stickers. If saved under "General", they may fail to send in other channels.`,
      'panel.dup': `This combo already exists in "{where}". Not saved again.`,
      'panel.dupNamed': `This combo already exists in "{where}" ({name}). Not saved again.`,
      'panel.emptyInput': `The chat box is empty. Type some text or pick stickers with the emoji picker, then press "+".`,
      'panel.scopeChannelNamed': `This channel ({name})`,
      'panel.saved': `Combo saved`,
      'panel.autoCollapseTip': `Auto-collapse after picking a combo (this chat window only; the default is set on the options page)`,
      'panel.namePh': `Name (optional)`,
      'panel.toggleTip': `Expand / collapse Quick Combos`,
      'panel.addTip': `Save the current chat input as a new combo`,
      'panel.optionsTip': `Manage combos / settings`,
      'panel.collapseTip': `Collapse`,
      'panel.comboTitle': `{name}: {text}`,

      'opt.pageTitle': `Live Chat Quick Combos | Settings`,
      'app.title': `Live Chat Quick Combos`,
      'lang.label': `Language`,
      'lang.auto': `Auto (follow browser)`,
      'tab.combos': `Combos`,
      'tab.order': `Channel order`,
      'tab.settings': `Panel settings`,
      'tab.backup': `Export / Import`,

      'tb.scope': `Scope`,
      'tb.addCombo': `+ New combo`,
      'tb.addChannel': `+ Add channel`,
      'tb.channelName': `Channel name`,
      'tb.delChannel': `Delete this channel and all its combos`,
      'combos.tip': `Tip: the easiest way to add a combo is in the live chat — type text or pick stickers with the emoji picker, then press "+" on the panel. This page is mainly for organizing, reordering, editing text and moving combos.`,
      'opt.noCombos': `No combos in this scope yet.`,
      'opt.dragTip': `Drag to reorder`,
      'opt.up': `Move up`,
      'opt.down': `Move down`,
      'opt.edit': `Edit`,
      'opt.delete': `Delete`,
      'opt.confirmDelCombo': `Delete this combo?`,
      'opt.promptId': `Enter the channel ID (starts with UC, 24 characters):`,
      'opt.badId': `Invalid format`,
      'opt.promptName': `Channel name (optional):`,
      'opt.confirmDelChannel': `Delete this channel and all its combos?`,

      'opt.dlgNew': `New combo`,
      'opt.dlgEdit': `Edit combo`,
      'opt.nameLabel': `Name (optional)`,
      'opt.belongs': `Belongs to`,
      'opt.contentLabel': `Content (single line; drag ⠿ on the left to reorder)`,
      'opt.emoteFallback': `(sticker)`,
      'opt.addText': `+ Text / emoji`,
      'opt.undo': `↶ Undo`,
      'opt.undoTip': `Undo the last edit`,
      'opt.emptyContent': `The content cannot be empty.`,
      'opt.dup': `An identical combo already exists in this scope. Not added again.`,
      'opt.dupNamed': `An identical combo ({name}) already exists in this scope. Not added again.`,
      'opt.libEmptyGlobal': `After you choose a channel under "Belongs to", its collected stickers are listed here. (General combos have no sticker library.)`,
      'opt.libEmpty': `No stickers collected for this channel yet. Once the channel is in your list, open its live chat once and they are collected automatically.`,
      'opt.libTitle': `Sticker library of this channel ({n}) — click one to add it:`,

      'order.tip': `"General" is always first. Drag ⠿ on the left of a channel or press ↑↓ to reorder. This order is used in the "Scope" menu and each combo's "Belongs to" menu, and is included in full backups.`,
      'opt.orderFixedTip': `Always first`,
      'opt.orderFixed': `Always first · {n} combos`,
      'opt.nCombos': `{n} combos`,
      'order.none': `No channels yet. Save a combo in a live chat, or press "+ Add channel" in the Combos tab.`,

      'set.width': `Width`,
      'set.height': `Height`,
      'set.reset': `Reset size`,
      'set.resetTip': `Reset width and height to 280 × 240`,
      'set.defaultOpen': `Expand the panel by default when a chat opens`,
      'set.autoCollapse': `Auto-collapse the panel after picking a combo (default)`,
      'set.note': `If the width or height is larger than the chat itself, the panel shrinks to fit. The checkbox in the panel's title bar temporarily overrides "auto-collapse" for that window only.`,

      'bk.allH': `Full backup (all channels)`,
      'bk.allNote': `Includes "General", the combos of every channel, the channel order and the panel settings (the sticker library is not included; it is collected again when you enter a chat).`,
      'bk.expAll': `Export all`,
      'bk.impMerge': `Import (merge)`,
      'bk.impOver': `Import (overwrite all)`,
      'bk.oneH': `Single channel`,
      'bk.oneChannel': `Channel`,
      'bk.expOne': `Export this channel`,
      'bk.imp1Merge': `Import single-channel file (merge)`,
      'bk.imp1Over': `Import single-channel file (overwrite that channel)`,
      'bk.oneNote': `A single-channel file only affects the channel (or "General") inside it. Other channels and the channel order are untouched. If the channel in the file does not exist yet, it is added at the end.`,
      'opt.confirmOverAll': `"Overwrite" replaces all current combos, the channel order and the panel settings. Continue?`,
      'opt.badJson': `The file is not valid JSON.`,
      'opt.notChannelFile': `This is not a single-channel export file. For a full backup, use "Import (merge / overwrite all)" above.`,
      'opt.isChannelFile': `This is a single-channel export file. Please use "Import single-channel file" instead.`,
      'opt.importedAllOver': `Import complete: replaced with the backup ({n} combos)`,
      'opt.importedAllMerge': `Import complete: {n} combos added (identical ones skipped)`,
      'opt.badChannelId': `The channel ID in the file is invalid.`,
      'opt.confirmOverOne': `"Overwrite" replaces all current combos of "{label}" (other channels are unaffected). Continue?`,
      'opt.importedOneOver': `Import complete: "{label}" replaced with the file ({n} combos)`,
      'opt.importedOneMerge': `Import complete: {n} combos added to "{label}" (identical ones skipped)`,

      'bk.autoH': `Scheduled auto backup`,
      'bk.enable': `Enable scheduled auto backup`,
      'bk.interval': `Interval`,
      'bk.every1': `Every hour`,
      'bk.every6': `Every 6 hours`,
      'bk.every12': `Every 12 hours`,
      'bk.every24': `Daily`,
      'bk.every72': `Every 3 days`,
      'bk.every168': `Weekly`,
      'bk.keep': `Copies to keep`,
      'bk.now': `Back up now`,
      'bk.show': `Show the latest backup in its folder`,
      'bk.note': `Backups are always saved to the "yt-chat-combo-backup" subfolder inside the browser's Downloads folder (to change the location, change the browser's default download location). When the number of copies is exceeded, the oldest backup file is deleted automatically. The browser must be running; backups missed while the computer was off or the browser closed are made up the next time it opens. The browser may briefly show a download notice while backing up.`,
      'bk.lastOk': `Last successful backup: {time}`,
      'bk.lastFail': `Last failure ({time}): {error}`,
      'bk.enabledNone': `Enabled, no backup yet.`,
      'bk.disabled': `Not enabled.`,
      'bk.failed': `Backup failed: {error}`,
      'bk.unknownError': `Unknown error`,
      'bk.noFiles': `No backup files yet`,
      'bk.openFail': `Could not open: {error}`,
    },

    // ============================== 日本語 ==============================
    ja: {
      'general': `共通`,
      'thisChannel': `このチャンネル`,
      'unnamed': `（名称未設定）`,
      'noName': `（名前なし）`,
      'common.cancel': `キャンセル`,
      'common.save': `保存`,

      'panel.stale': `拡張機能が更新されました。このページを再読み込みしてください`,
      'panel.title': `クイックコンボ`,
      'panel.noChannel': `（チャンネル未検出）`,
      'panel.sectionChannelNamed': `このチャンネル｜{name}`,
      'panel.empty': `コンボがまだありません。チャット欄に文字を入力するか、YouTube標準の絵文字ピッカーでスタンプを選んでから、上の「＋」で保存してください。`,
      'panel.noInput': `チャット入力欄が見つかりません（未ログイン、またはこのチャットでは発言できません）`,
      'panel.hintChannelEmote': `⚠ チャンネル専用スタンプを含みます。「共通」に保存すると、他のチャンネルでは送信できない場合があります。`,
      'panel.dup': `同じコンボが「{where}」にすでにあります。重複して保存しません`,
      'panel.dupNamed': `同じコンボが「{where}」（{name}）にすでにあります。重複して保存しません`,
      'panel.emptyInput': `入力欄が空です。文字を入力するか、絵文字ピッカーでスタンプを選んでから「＋」を押してください`,
      'panel.scopeChannelNamed': `このチャンネル（{name}）`,
      'panel.saved': `コンボを保存しました`,
      'panel.autoCollapseTip': `コンボを選んだら自動で折りたたむ（このチャットウィンドウのみ。既定値は設定ページで変更）`,
      'panel.namePh': `名前（省略可）`,
      'panel.toggleTip': `クイックコンボを開く / 閉じる`,
      'panel.addTip': `現在の入力内容を新しいコンボとして保存`,
      'panel.optionsTip': `コンボの管理 / 設定`,
      'panel.collapseTip': `閉じる`,
      'panel.comboTitle': `{name}：{text}`,

      'opt.pageTitle': `ライブチャット クイックコンボ｜設定`,
      'app.title': `ライブチャット クイックコンボ`,
      'lang.label': `言語`,
      'lang.auto': `自動（ブラウザに合わせる）`,
      'tab.combos': `コンボ管理`,
      'tab.order': `チャンネル順序`,
      'tab.settings': `パネル設定`,
      'tab.backup': `エクスポート / インポート`,

      'tb.scope': `対象`,
      'tb.addCombo': `＋ コンボを追加`,
      'tb.addChannel': `＋ チャンネルを追加`,
      'tb.channelName': `チャンネル名`,
      'tb.delChannel': `このチャンネルとすべてのコンボを削除`,
      'combos.tip': `ヒント：コンボは、ライブチャットで文字を入力したり絵文字ピッカーでスタンプを選んでから、パネルの「＋」を押すのが一番手軽です。このページでは整理・並べ替え・文字の編集・移動を行います。`,
      'opt.noCombos': `この対象にはまだコンボがありません。`,
      'opt.dragTip': `ドラッグして並べ替え`,
      'opt.up': `上へ`,
      'opt.down': `下へ`,
      'opt.edit': `編集`,
      'opt.delete': `削除`,
      'opt.confirmDelCombo': `このコンボを削除しますか？`,
      'opt.promptId': `チャンネルIDを入力（UCで始まる24文字）：`,
      'opt.badId': `形式が正しくありません`,
      'opt.promptName': `チャンネル名（省略可）：`,
      'opt.confirmDelChannel': `このチャンネルとすべてのコンボを削除しますか？`,

      'opt.dlgNew': `コンボを追加`,
      'opt.dlgEdit': `コンボを編集`,
      'opt.nameLabel': `名前（省略可）`,
      'opt.belongs': `所属`,
      'opt.contentLabel': `内容（1行。左の ⠿ をドラッグして並べ替え）`,
      'opt.emoteFallback': `（スタンプ）`,
      'opt.addText': `＋ 文字 / 絵文字`,
      'opt.undo': `↶ 元に戻す`,
      'opt.undoTip': `直前の編集を取り消す`,
      'opt.emptyContent': `内容を空にはできません`,
      'opt.dup': `この対象には同じ内容のコンボがすでにあります。重複して追加しません`,
      'opt.dupNamed': `この対象には同じ内容のコンボ（{name}）がすでにあります。重複して追加しません`,
      'opt.libEmptyGlobal': `「所属」でチャンネルを選ぶと、収集済みのスタンプがここに表示されます。（共通コンボにはスタンプライブラリがありません）`,
      'opt.libEmpty': `このチャンネルのスタンプはまだ収集されていません。チャンネルを一覧に追加したあと、そのライブチャットを一度開くと自動で収集されます。`,
      'opt.libTitle': `このチャンネルのスタンプライブラリ（{n} 個）。クリックで内容に追加：`,

      'order.tip': `「共通」は常に先頭です。ほかのチャンネルは左の ⠿ をドラッグするか ↑↓ で並べ替えます。この順序は「対象」メニューやコンボの「所属」メニューに使われ、完全バックアップにも含まれます。`,
      'opt.orderFixedTip': `常に先頭`,
      'opt.orderFixed': `常に先頭・コンボ {n} 個`,
      'opt.nCombos': `コンボ {n} 個`,
      'order.none': `チャンネルがまだありません。ライブチャットでコンボを保存するか、「コンボ管理」の「＋ チャンネルを追加」を押してください。`,

      'set.width': `幅`,
      'set.height': `高さ`,
      'set.reset': `サイズを初期値に戻す`,
      'set.resetTip': `幅と高さを 280 × 240 に戻します`,
      'set.defaultOpen': `チャットを開いたときパネルを展開しておく`,
      'set.autoCollapse': `コンボを選んだらパネルを自動で折りたたむ（既定値）`,
      'set.note': `幅や高さがチャットの実際のサイズを超える場合は、収まるまで自動で縮小されます。パネルのタイトルバーにあるチェックボックスで、そのウィンドウだけ「自動で折りたたむ」を一時的に切り替えられます。`,

      'bk.allH': `完全バックアップ（全チャンネル）`,
      'bk.allNote': `「共通」、全チャンネルのコンボ、チャンネル順序、パネル設定を含みます（スタンプライブラリは含まれません。チャットを開くと再収集されます）。`,
      'bk.expAll': `すべてエクスポート`,
      'bk.impMerge': `インポート（統合）`,
      'bk.impOver': `インポート（すべて上書き）`,
      'bk.oneH': `単一チャンネル`,
      'bk.oneChannel': `チャンネル`,
      'bk.expOne': `このチャンネルをエクスポート`,
      'bk.imp1Merge': `単一チャンネルファイルをインポート（統合）`,
      'bk.imp1Over': `単一チャンネルファイルをインポート（そのチャンネルを上書き）`,
      'bk.oneNote': `単一チャンネルファイルは、ファイル内のチャンネル（または「共通」）だけに影響します。他のチャンネルやチャンネル順序は変わりません。ファイル内のチャンネルが未登録の場合は、末尾に追加されます。`,
      'opt.confirmOverAll': `「上書き」を選ぶと、現在のコンボ・チャンネル順序・パネル設定がすべて置き換わります。よろしいですか？`,
      'opt.badJson': `ファイルが有効なJSONではありません`,
      'opt.notChannelFile': `単一チャンネルのエクスポートファイルではありません。完全バックアップは、上の「インポート（統合／すべて上書き）」を使ってください。`,
      'opt.isChannelFile': `単一チャンネルのエクスポートファイルです。「単一チャンネルファイルをインポート」を使ってください。`,
      'opt.importedAllOver': `インポート完了：バックアップの内容に置き換えました（コンボ {n} 個）`,
      'opt.importedAllMerge': `インポート完了：コンボを {n} 個追加しました（同じ内容は除外）`,
      'opt.badChannelId': `ファイル内のチャンネルIDの形式が正しくありません`,
      'opt.confirmOverOne': `「上書き」を選ぶと「{label}」の現在のコンボがすべて置き換わります（他のチャンネルは変わりません）。よろしいですか？`,
      'opt.importedOneOver': `インポート完了：「{label}」をファイルの内容に置き換えました（コンボ {n} 個）`,
      'opt.importedOneMerge': `インポート完了：「{label}」にコンボを {n} 個追加しました（同じ内容は除外）`,

      'bk.autoH': `定期自動バックアップ`,
      'bk.enable': `定期自動バックアップを有効にする`,
      'bk.interval': `間隔`,
      'bk.every1': `1 時間ごと`,
      'bk.every6': `6 時間ごと`,
      'bk.every12': `12 時間ごと`,
      'bk.every24': `毎日`,
      'bk.every72': `3 日ごと`,
      'bk.every168': `毎週`,
      'bk.keep': `保持する世代数`,
      'bk.now': `今すぐバックアップ`,
      'bk.show': `最新のバックアップをフォルダーで表示`,
      'bk.note': `バックアップファイルは、ブラウザの「ダウンロード」フォルダー内の「yt-chat-combo-backup」サブフォルダーに固定で保存されます（場所を変えるには、ブラウザの既定のダウンロード先を変更してください）。保持する世代数を超えると、最も古いバックアップファイルが自動で削除されます。実行にはブラウザが起動している必要があり、PCの電源が切れていた、またはブラウザが閉じていたために実行できなかった分は、次回起動後に実行されます。バックアップ中、ブラウザにダウンロード通知が一瞬表示されることがあります。`,
      'bk.lastOk': `前回の成功：{time}`,
      'bk.lastFail': `直近の失敗（{time}）：{error}`,
      'bk.enabledNone': `有効です。まだバックアップはありません。`,
      'bk.disabled': `まだ有効になっていません。`,
      'bk.failed': `バックアップに失敗しました：{error}`,
      'bk.unknownError': `不明なエラー`,
      'bk.noFiles': `バックアップファイルがまだありません`,
      'bk.openFail': `開けませんでした：{error}`,
    },
  };

  let setting = 'auto'; // 使用者的選擇：'auto' 或語言代碼
  let current = 'zh-TW'; // 實際使用的語言

  // 依瀏覽器介面語言判斷（Windows 上通常等於系統語言）。中文一律先用繁體；其他語言退回英文
  function detect() {
    let ui = '';
    try { ui = (chrome.i18n && chrome.i18n.getUILanguage && chrome.i18n.getUILanguage()) || ''; } catch (e) { /* ignore */ }
    if (!ui && typeof navigator !== 'undefined') ui = navigator.language || '';
    ui = String(ui).toLowerCase();
    if (ui.startsWith('ja')) return 'ja';
    if (ui.startsWith('zh')) return 'zh-TW';
    return 'en';
  }
  const resolve = (s) => (LANGS.some(([c]) => c === s) ? s : detect());

  function t(key, params) {
    let s = DICT[current] && DICT[current][key];
    if (s === undefined) s = DICT.en[key];
    if (s === undefined) s = DICT['zh-TW'][key];
    if (s === undefined) return key;
    return params ? s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? params[k] : m)) : s;
  }

  async function init() {
    const r = await chrome.storage.local.get(KEY);
    apply(r[KEY]);
  }
  function apply(s) {
    setting = s || 'auto';
    current = resolve(setting);
  }
  const save = (s) => chrome.storage.local.set({ [KEY]: s });

  return {
    KEY, LANGS, DICT, t, init, apply, save,
    get setting() { return setting; },
    get lang() { return current; },
    htmlLang: () => ({ 'zh-TW': 'zh-Hant', en: 'en', ja: 'ja' }[current] || 'en'),
  };
})();
