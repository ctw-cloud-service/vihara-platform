// ============================================================================
// 檔案名稱：event/法會報到.js
// 所屬模組：法會活動（event）
// 所屬層級：前端／法會活動頁「四、法會報到」分頁
// 檔案版本：v1.10.0（2026-11-30）
//   v1.10.0：練習（決策 BX～BZ）：自助報到區加「練習連結」（不限時間、紀錄不算數）；報到卡片加「清除練習紀錄」
//   v1.9.0：學員自助報到（決策 BS～BW）：報到卡片「學員自助報到」區——開放／更換／關閉、報到方式（時段／勾選）、
//           QR Code、列印 A4 張貼海報、複製連結
//   v1.8.0：報到統計（決策 BN～BQ）：「報到統計」卡片列出對內活動（已結束的也列），選實到算法 →
//           查看統計（場次人數、報名未到名單、每人出席累計）、寫入整理副本「報到統計」分頁；
//           活動卡片顯示副本工具版本狀態（決策 BR）
//   v1.7.0：報到表範本（決策 BL）：精舍管理員「報到表範本」卡片（新增、修改、刪除、欄位排序）；
//           承辦人在活動展開區選這場活動的範本；紙本報到表與報到表格依範本排欄
//   v1.6.2：修正直接開啟（或重新整理）「四、法會報到」時，名冊合併來源卡片的連結空白：載入分頁時一併讀取精舍設定
//   v1.6.1：活動卡片版面：「名冊合併來源」框放在開放報到按鈕右側（窄螢幕自動換到下方），一支香、共修、培訓都一樣
//   v1.6.0：「名冊合併來源」移到活動卡片上（開放報到按鈕下方），承辦人每場活動直接選要不要合併副會長回報、用齋登記，不必展開
//   v1.5.0：場次區不再列出每個場次：下載名冊改在整理副本「法會報到 → 下載場次名冊」勾選場次（一支香、共修、培訓都一樣，決策 BK）；
//           網頁只留「已下載的場次」下拉選單＋列印報到表、補登、取消場次；合併來源說明改成新版名冊欄位
//   v1.4.1：兩份合併來源都是選填：場次區只顯示精舍有設定的來源；都沒設定時只說明「名冊只用報名資料」
//   v1.4.0：名冊合併三個來源：精舍設定加「副會長回報表」（卡片改名「名冊合併來源」）；場次區的合併設定加「副會長回報：合併／不合併」
//   v1.3.0：合併用齋登記：精舍管理員設定「用齋登記表」連結（說明卡片下方）；每場活動選「合併用齋：午齋／藥石／不合併」（場次區）
//   v1.2.0：每場活動有自己的報到連結（網址帶報到碼 &code=），複製文字與 QR Code 都用這個連結；
//           同一天多場活動時，志工開哪個連結就進哪一場（報到頁依連結的報到碼分開保存登入）
//   v1.1.0：場次清單加「取消場次」「恢復場次」（某一天不舉行；權限 event.開放報到），已取消的場次標紅並說明；
//           補登表格的「已報到」「未報到」有取消欄（還原成未報到、取消參加、恢復參加）
// 用途說明：
//   法會活動頁的第四個分頁（對內活動），放在 event.js 之前載入，由 event.js 的分頁與事件呼叫：
//     · 報到碼：開放報到（產生 6 位數報到碼）、暫停報到、更換報到碼；顯示報到網址、複製、QR Code
//     · 場次名冊、報到時段、列印與補登（展開時才讀取）：
//         設定報到時段、下載場次名冊、列印紙本報到表（PDF）、補登（報到表格元件，預設報到方式「紙本」）
//   權限由後端檢查：開放／暫停／更換報到碼 event.開放報到；其餘 event.整理資料（皆須為承辦人）。
//
// 相依檔案：core/shared/config.js、api.js、ui.js；event/報到表格.js；event/event.js（頁面狀態、共用小工具）
// ============================================================================

/* global obj頁面狀態, 呼叫平台, 取得頁面網址, 取得網址精舍代號, 取得元素, 跳脫HTML, 顯示區塊訊息, 執行操作,
          取得錯誤訊息, 顯示並捲到訊息, 完成卡片操作, 組合結果訊息, 狀態標HTML, obj狀態樣式, 找活動, 載入活動資料,
          畫活動清單, 確認對話框, 建立報到表格, 產生副本工具HTML, 是否已停止 */
/* exported 載入法會報到, 畫法會報到, 處理報到按鈕, 綁定法會報到事件 */

// 本分頁的狀態
const obj報到分頁 = {
  obj場次: {},        // 活動ID → event.列出場次 的結果
  obj展開: {},        // 活動ID → true（「場次名冊…」展開中）
  obj補登: {},        // 活動ID → { str場次, obj元件 }
  obj列印: {},        // 活動ID → { str場次, str網址 }
  obj統計: {},        // 活動ID → { str算法, obj結果 }（v1.8.0 報到統計；重畫後還原）
  obj顯示自助QR: {},  // 活動ID → true（v1.9.0 學員自助報到）
  obj選場次: {},      // 活動ID → 下拉選單目前選的已下載場次（v1.5.0）
  obj顯示QR: {},      // 活動ID → true
  obj範本編輯: null   // 正在編輯的報到表範本 { str原名稱, str名稱, arr欄位 }（v1.7.0；null＝沒有在編輯）
};

// 報到表範本可選的標準欄位（與後端 法會_報到表範本.gs obj欄位定義 相同；鍵 → 顯示名稱、說明）
const arr範本可選欄位_ = [
  { str鍵: '序號', str欄名: '序號', str說明: '1、2、3…' },
  { str鍵: '姓名', str欄名: '姓名', str說明: '必要' },
  { str鍵: '法名', str欄名: '法名', str說明: '' },
  { str鍵: '學員編號', str欄名: '學員編號', str說明: '' },
  { str鍵: '性別', str欄名: '性別', str說明: '' },
  { str鍵: '報名內容', str欄名: '報名內容', str說明: '報名表場次欄的內容' },
  { str鍵: '報名登記', str欄名: '報名登記', str說明: '全部時段／報了哪幾個時段' },
  { str鍵: '義工組別', str欄名: '義工組別', str說明: '執事、組別' },
  { str鍵: '需要坐椅子', str欄名: '坐椅子', str說明: '是／否' },
  { str鍵: '來源列', str欄名: '來源', str說明: '表單報名、副會長回報、用齋登記' },
  { str鍵: '報名時間', str欄名: '報名時間', str說明: '' },
  { str鍵: '時段', str欄名: '時段', str說明: '必要；報到打勾欄' },
  { str鍵: '備註', str欄名: '備註', str說明: '提醒簡稱、坐椅子・組別、用齋' },
  { str鍵: '名冊備註', str欄名: '備註（全文）', str說明: '名冊「備註」欄全文' }
];

// QR Code 程式庫（第一次按「顯示 QR Code」時才載入）
const strQR程式庫網址_ = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
let objQR載入中_ = null;


/**
 * ============================================================================
 * 函式名稱：報到網址
 * 版本：v1.1.0（2026-11-07）　v1.1.0：可帶報到碼（活動專屬連結）
 * ----------------------------------------------------------------------------
 * 用途：報到頁網址。不給報到碼＝本精舍共用的報到頁（志工自己輸入報到碼）；
 *       給報到碼＝這場活動的專屬連結（?site=…&code=報到碼），志工開啟後只要輸入本人姓名。
 * 參數：str報到碼 {string=}
 * 傳回：{string}
 * ============================================================================
 */
function 報到網址(str報到碼) {
  const obj網址 = new URL(取得頁面網址('event/checkin.html', 取得網址精舍代號()));
  if (str報到碼) obj網址.searchParams.set('code', str報到碼);
  return obj網址.href;
}


/**
 * ============================================================================
 * 函式名稱：自助報到網址
 * 版本：v1.0.0（2026-11-30）
 * ----------------------------------------------------------------------------
 * 用途：學員自助報到頁網址（self.html?site=精舍代號&c=自助報到碼），印在現場 QR Code 上（決策 BS）。
 * 參數：str自助碼 {string}
 * 傳回：{string}
 * ============================================================================
 */
function 自助報到網址(str自助碼, bool練習) {
  const obj網址 = new URL(取得頁面網址('event/self.html', 取得網址精舍代號()));
  obj網址.searchParams.set('c', str自助碼 || '');
  if (bool練習) obj網址.searchParams.set('p', '1');     // v1.10.0：練習連結（決策 BZ）
  return obj網址.href;
}


/**
 * ============================================================================
 * 函式名稱：載入QR程式庫_（內部使用）
 * 版本：v1.0.0（2026-11-30）
 * ----------------------------------------------------------------------------
 * 用途：第一次需要 QR Code 時才載入程式庫（志工報到 QR Code 與自助報到 QR Code 共用）。
 * 傳回：{Promise<void>}
 * 例外：載入失敗（網路或擋廣告外掛）
 * ============================================================================
 */
async function 載入QR程式庫_() {
  if (window.QRCode) return;
  objQR載入中_ = objQR載入中_ || new Promise(function (fn完成, fn失敗) {
    const el程式 = document.createElement('script');
    el程式.src = strQR程式庫網址_;
    el程式.onload = fn完成;
    el程式.onerror = function () { objQR載入中_ = null; fn失敗(new Error('載入失敗')); };
    document.head.appendChild(el程式);
  });
  await objQR載入中_;
}


/**
 * ============================================================================
 * 函式名稱：載入法會報到
 * 版本：v1.1.0（2026-11-08）　v1.1.0：精舍管理員一併讀取精舍設定（名冊合併來源連結）
 * ----------------------------------------------------------------------------
 * 用途：讀取活動並重畫「法會報到」分頁（報到碼隨 event.列出活動 一起傳回）。
 * 參數：無
 * 傳回：{Promise<void>}
 * ============================================================================
 */
async function 載入法會報到() {
  await 載入活動資料();
  // v1.6.2：精舍管理員一併讀取精舍設定（副會長回報表、用齋登記表連結）；
  //         以前只有「一、活動清單」會讀，直接開這個分頁或重新整理時連結欄是空白的
  if (obj頁面狀態.bool可管理) {
    try { obj頁面狀態.obj編號設定 = await 呼叫平台('event.讀取編號設定'); } catch (err) { /* 讀不到：卡片仍可顯示，可重新貼上 */ }
  }
  畫法會報到();
  if (obj頁面狀態.obj已載入['活動清單']) 畫活動清單();
}


/**
 * ============================================================================
 * 函式名稱：報到相關活動
 * 版本：v1.0.0（2026-11-07）
 * ----------------------------------------------------------------------------
 * 用途：本分頁列出的活動：未結束的對內活動中，登入者可以開放報到或整理資料的。
 * 參數：無
 * 傳回：{Object[]}
 * ============================================================================
 */
function 報到相關活動() {
  return obj頁面狀態.arr活動.filter(function (o) {
    return o.str活動類型 === '對內' && !是否已停止(o.str活動狀態) && (o.obj可做.bool報到 || o.obj可做.bool整理);
  });
}


/**
 * ============================================================================
 * 函式名稱：畫法會報到
 * 版本：v1.0.0（2026-11-07）
 * ----------------------------------------------------------------------------
 * 用途：畫出步驟說明與每場對內活動的報到卡片；展開中的場次區、補登表格重畫後還原。
 * 參數：無
 * 傳回：無
 * ============================================================================
 */
function 畫法會報到() {
  // 重畫會移除補登表格，先停止自動更新
  Object.keys(obj報到分頁.obj補登).forEach(function (k) { if (obj報到分頁.obj補登[k].obj元件) obj報到分頁.obj補登[k].obj元件.停止(); });

  const arr = 報到相關活動();
  取得元素('摘要_法會報到').textContent = arr.length === 0 ? '目前沒有您可以處理的對內活動' : `您可以處理 ${arr.length} 場對內活動的報到`;

  let str = `<section class="卡片" id="卡片_報到說明">
    <h3>法會報到的步驟</h3>
    <ol class="明細">
      <li><strong>下載場次名冊</strong>：開啟活動的<strong>整理副本</strong>，選單「法會報到 → 下載場次名冊」勾選要整理的場次（分時段的活動第一次下載時確認報到時段）。要不要合併副會長回報、用齋登記，在活動卡片的「<strong>名冊合併</strong>」選擇。</li>
      <li><strong>開放報到</strong>：產生 6 位數報到碼。把<strong>報到網址</strong>（或 QR Code）和報到碼交給報到志工；志工輸入報到碼與本人姓名後，可以刷碼或用表格打勾報到。</li>
      <li><strong>紙本</strong>：按「列印報到表」印出，現場人工打勾；事後按「補登」照紙本打勾（報到方式記「紙本」）。</li>
      <li>報到結束按<strong>暫停報到</strong>，報到碼立即失效；報到紀錄都保留在整理副本的「報到紀錄」分頁。</li>
    </ol>
    <p class="小字" style="margin:0.5rem 0 0">每場活動有自己的<strong>報到連結</strong>（網址含報到碼）：志工開啟後只要輸入本人姓名。同一天有多場活動時，各場的連結分開給；
      同一台裝置開哪個連結就進哪一場，可以開兩個分頁同時報到。</p>
  </section>`;
  if (obj頁面狀態.bool可管理) str += 產生用齋登記表HTML() + 產生報到表範本卡片HTML_();   // v1.7.0

  str += arr.length === 0
    ? `<p class="空白提示">${obj頁面狀態.arr活動.some(function (o) { return o.str活動類型 === '對內' && !是否已停止(o.str活動狀態); })
      ? '您沒有被指派這些對內活動的「開放報到」或「整理資料」權限。如需處理，請洽精舍管理員。'
      : '目前沒有進行中的對內活動。法會報到用在一支香、共修、培訓等「對內」活動。'}</p>`
    : `<ul class="卡片清單">${arr.map(產生報到卡片HTML).join('')}</ul>`;
  str += 產生報到統計卡片HTML_();      // v1.8.0
  取得元素('內容_法會報到').innerHTML = str;

  // 還原 QR Code、展開的場次區與補登
  arr.forEach(function (o) {
    if (obj報到分頁.obj顯示QR[o.str活動ID]) 畫QR(o.str活動ID);
    if (obj報到分頁.obj顯示自助QR[o.str活動ID]) 畫自助QR(o.str活動ID);     // v1.9.0
    if (obj報到分頁.obj展開[o.str活動ID] && obj報到分頁.obj場次[o.str活動ID]) 畫場次區(o.str活動ID);
    const obj補 = obj報到分頁.obj補登[o.str活動ID];
    if (obj補 && obj報到分頁.obj展開[o.str活動ID]) 開始補登(o.str活動ID, obj補.str場次);
  });
}


/**
 * ============================================================================
 * 函式名稱：產生卡片合併HTML_（內部使用）
 * 版本：v1.1.0（2026-11-08）　v1.1.0：改為右側小框「名冊合併來源」（說明放在滑鼠提示）
 * ----------------------------------------------------------------------------
 * 用途：活動卡片上的「名冊合併」選項（承辦人每場活動自己決定，決策 BK）：
 *         精舍有設定副會長回報表 → 副會長回報：合併／不合併
 *         精舍有設定用齋登記表   → 用齋登記：合併午齋／合併藥石／不合併
 *         兩份都沒設定           → 一行說明「只用報名資料」
 *       沒設定的來源用隱藏欄位帶目前值，儲存時不會改到。按「儲存」呼叫 event.設定合併用齋。
 * 參數：obj活動 {Object} event.列出活動 的一筆（obj報到.str合併用齋、str合併副會長回報）
 * 傳回：{string} HTML
 * ============================================================================
 */
function 產生卡片合併HTML_(obj活動) {
  const o來源 = obj頁面狀態.obj合併來源 || {};
  const obj報到 = obj活動.obj報到 || {};
  const str編號 = 跳脫HTML(obj活動.str活動ID);
  const str用齋 = obj報到.str合併用齋 || '午齋';
  const str回報 = obj報到.str合併副會長回報 || '合併';
  const str框 = 'flex:0 1 auto;max-width:100%;border:1px solid var(--色-線, #D5DCD8);border-radius:8px;padding:0.5rem 0.75rem';
  const str說明 = '下載場次名冊時合併同一天的資料：出席或用齋但沒報名的人加入名冊，不參加的人自動登記取消參加。改了之後請重新下載要用的場次。';
  if (!o來源.bool有回報表 && !o來源.bool有登記表) {
    return `<div class="合併框" style="${str框}" title="${str說明}">
      <div style="font-weight:700;font-size:0.875rem">名冊合併來源</div>
      <div class="小字">只用報名資料${obj頁面狀態.bool可管理 ? '（可在上方「名冊合併來源」卡片設定副會長回報表、用齋登記表）' : '（精舍尚未設定副會長回報表、用齋登記表）'}</div>
    </div>`;
  }
  const fn選單 = function (str名, str標籤, arr值, str目前, fn文字) {
    return `<label class="小字" style="display:inline-flex;align-items:center;gap:0.25rem">${str標籤}
      <select class="輸入" name="${str名}" style="width:auto;min-width:0;flex:none;font-size:0.875rem;padding:0.2rem 0.4rem" aria-label="${str標籤}">
        ${arr值.map(function (s) { return `<option value="${s}" ${s === str目前 ? 'selected' : ''}>${fn文字(s)}</option>`; }).join('')}
      </select></label>`;
  };
  const str回報欄 = o來源.bool有回報表
    ? fn選單('副會長回報', '副會長回報', ['合併', '不合併'], str回報, function (s) { return s; })
    : `<input type="hidden" name="副會長回報" value="${跳脫HTML(str回報)}">`;
  const str用齋欄 = o來源.bool有登記表
    ? fn選單('用齋', '用齋登記', ['午齋', '藥石', '不合併'], str用齋, function (s) { return s === '不合併' ? s : '合併' + s; })
    : `<input type="hidden" name="用齋" value="${跳脫HTML(str用齋)}">`;
  return `<form data-報到表單="用齋" data-活動="${str編號}" class="合併框 合併選項" style="${str框}" title="${str說明}">
      <div style="font-weight:700;font-size:0.875rem;margin-bottom:0.3rem">名冊合併來源</div>
      <div style="display:flex;flex-wrap:wrap;gap:0.4rem 0.6rem;align-items:center">
        ${str回報欄}${str用齋欄}
        <button type="submit" class="按鈕 小">儲存</button>
      </div>
    </form>`;
}


/**
 * ============================================================================
 * 函式名稱：產生報到卡片HTML
 * 版本：v1.0.0（2026-11-07）
 * ----------------------------------------------------------------------------
 * 用途：一場對內活動的報到卡片：狀態、報到碼與網址、開放／暫停／更換、可展開的場次區。
 * 參數：obj活動 {Object} event.列出活動 的一筆
 * 傳回：{string} HTML
 * ============================================================================
 */
function 產生報到卡片HTML(obj活動) {
  const str編號 = 跳脫HTML(obj活動.str活動ID);
  const obj報到 = obj活動.obj報到 || {};
  const bool報到中 = obj活動.str活動狀態 === '報到中';
  const bool可開放 = obj活動.obj可做.bool報到;

  let str報到 = '';
  let str提示 = '';          // v1.6.1：未開放時的說明（整列寬），按鈕與合併框並排在下一列
  if (bool報到中) {
    str報到 = `<div class="報到碼區">
      <div>報到碼 <span class="報到碼大字">${跳脫HTML(obj報到.str報到碼 || '（請洽開放報到的人）')}</span>
        <span class="小字">${obj報到.str報到碼產生時間 ? `${跳脫HTML(obj報到.str報到碼產生時間)} 產生` : ''}</span></div>
      <div class="小字">報到連結：<span class="程式碼">${跳脫HTML(報到網址((obj活動.obj報到 || {}).str報到碼))}</span></div>
      <div class="活動操作" style="margin-top:0.4rem">
        <button type="button" class="按鈕 小" data-動作="複製報到網址" data-活動="${str編號}">複製報到連結</button>
        <button type="button" class="按鈕 小" data-動作="顯示QR" data-活動="${str編號}">${obj報到分頁.obj顯示QR[obj活動.str活動ID] ? '隱藏' : '顯示'} QR Code</button>
        ${bool可開放 ? `<button type="button" class="按鈕 小" data-動作="更換報到碼" data-活動="${str編號}">更換報到碼…</button>
        <button type="button" class="按鈕 小 警示" data-動作="暫停報到" data-活動="${str編號}">暫停報到…</button>` : ''}
      </div>
      <div class="QR區" id="QR_${str編號}"></div>
    </div>`;
  } else {
    str提示 = `<p class="卡片提示">尚未開放報到。${bool可開放 ? '開放後會產生 6 位數報到碼，交給報到志工使用。' : '請洽有「開放報到」權限的承辦人或精舍管理員。'}</p>`;
    str報到 = bool可開放 ? `<div class="活動操作"><button type="button" class="按鈕 小 主要" data-動作="開放報到" data-活動="${str編號}">開放報到</button></div>` : '';
  }

  const str時段 = obj報到.str報到時段 ? `報到時段：${obj報到.str報到時段}` : '不分時段';
  return `<li class="卡片" id="報到卡_${str編號}">
    <div class="活動標題列">
      <span class="活動名稱">${跳脫HTML(obj活動.str活動名稱)}</span>
      <span class="活動代號">${str編號}</span>
      ${狀態標HTML(obj活動.str活動狀態, obj狀態樣式[obj活動.str活動狀態] || '')}
    </div>
    <div class="活動資訊"><span>${跳脫HTML(obj活動.str日期顯示 || '')}</span><span>${跳脫HTML(str時段)}</span>
      ${obj活動.str副本網址 ? `<a href="${跳脫HTML(obj活動.str副本網址)}" target="_blank" rel="noopener">開啟整理副本</a>` : ''}</div>
    ${產生副本工具HTML(obj活動)}
    ${str提示}
    <div class="報到操作列" style="display:flex;flex-wrap:wrap;gap:0.75rem 1.5rem;align-items:flex-start;justify-content:space-between">
      <div style="flex:1 1 16rem;min-width:0">${str報到}</div>
      ${obj活動.obj可做.bool整理 ? 產生卡片合併HTML_(obj活動) : ''}
    </div>
    ${產生自助報到HTML_(obj活動)}
    ${bool可開放 ? `<div class="活動操作" style="margin-top:0.5rem"><span class="小字">志工可在報到頁按「練習模式」練習（不算數）。</span>
      <button type="button" class="按鈕 小" data-動作="清除練習" data-活動="${str編號}">清除練習紀錄…</button></div>` : ''}
    ${obj活動.obj可做.bool整理 ? `<details class="展開" data-報到展開="${str編號}" ${obj報到分頁.obj展開[obj活動.str活動ID] ? 'open' : ''} style="margin-top:0.75rem">
      <summary><span class="按鈕 小">報到時段、報到表範本、列印與補登</span></summary>
      <div class="展開內容" id="場次區_${str編號}"><p class="載入中">正在讀取場次…</p></div>
    </details>` : ''}
  </li>`;
}


/**
 * ============================================================================
 * 函式名稱：載入場次區
 * 版本：v1.0.0（2026-11-07）
 * ----------------------------------------------------------------------------
 * 用途：讀取場次（含已下載的名冊、報到時段與建議）並畫出。
 * 參數：str活動ID {string}
 * 傳回：{Promise<void>}
 * ============================================================================
 */
async function 載入場次區(str活動ID) {
  const el = 取得元素(`場次區_${str活動ID}`);
  if (!el) return;
  el.innerHTML = '<p class="載入中">正在讀取場次…</p>';
  try {
    obj報到分頁.obj場次[str活動ID] = await 呼叫平台('event.列出場次', { str活動ID: str活動ID });
    畫場次區(str活動ID);
  } catch (err) {
    el.innerHTML = `<p class="訊息" role="alert">${跳脫HTML(取得錯誤訊息(err))}</p>
      <button type="button" class="按鈕 小" data-動作="重讀場次" data-活動="${跳脫HTML(str活動ID)}">重新讀取</button>`;
  }
}


/**
 * ============================================================================
 * 函式名稱：畫場次區
 * 版本：v1.2.0（2026-11-08）　v1.2.0：不列出每個場次，改為已下載場次下拉選單（下載在整理副本）；v1.1.0：取消場次／恢復場次、已取消標示
 * ----------------------------------------------------------------------------
 * 用途：報到時段（可修改）、名冊合併來源、已下載場次（列印報到表、補登、取消場次）、列印連結、補登表格位置。
 * 參數：str活動ID {string}
 * 傳回：無
 * ============================================================================
 */
function 畫場次區(str活動ID) {
  const el = 取得元素(`場次區_${str活動ID}`);
  const obj = obj報到分頁.obj場次[str活動ID];
  if (!el || !obj) return;
  const str編號 = 跳脫HTML(str活動ID);
  const obj活動 = 找活動(str活動ID) || { obj可做: {} };
  const o時段 = obj.obj時段 || {};
  const str預填 = o時段.bool已設定 ? o時段.str報到時段 : (o時段.str建議時段 || '');

  let str = `<h4 style="margin:0 0 0.4rem;font-size:0.9375rem">報到時段</h4>
    <form data-報到表單="時段" data-活動="${str編號}">
      ${o時段.bool已設定 ? '' : (o時段.str建議時段
        ? '<p class="小字" style="margin:0 0 0.3rem;color:#7A5F2B">尚未設定。以下是系統從報名內容找到的時段，可修改名稱後儲存；下載名冊時也會一併儲存。</p>'
        : '<p class="小字" style="margin:0 0 0.3rem">目前不分時段（每個場次報到一次）。一支香這類分時段報到的活動請填入時段。</p>')}
      <textarea class="輸入" name="報到時段" rows="2" style="width:100%">${跳脫HTML(str預填)}</textarea>
      <p class="小字" style="margin:0.2rem 0 0.4rem">寫法：名稱 空格 開始-結束（24 小時制），以「；」分隔；清空＝不分時段。改了之後請重新下載要用的場次。</p>
      <button type="submit" class="按鈕 小">儲存報到時段</button>
    </form>`;

  // 報到表範本（v1.7.0）：這場活動的紙本報到表與報到表格要用哪個範本
  str += 產生活動範本選擇HTML_(obj活動);

  // 場次名冊（v1.5.0）：不再列出每個場次；下載在整理副本，網頁只處理已下載的場次
  const arr已下載 = (obj.arr場次 || []).filter(function (o) { return o.str分頁名; });
  str += '<h4 style="margin:1rem 0 0.4rem;font-size:0.9375rem">場次名冊</h4>';
  str += `<p class="小字" style="margin:0 0 0.4rem">下載或重新下載名冊：開啟${obj活動.str副本網址 ? `<a href="${跳脫HTML(obj活動.str副本網址)}" target="_blank" rel="noopener">整理副本</a>` : '整理副本'}，
    選單「法會報到 → 下載場次名冊」勾選要整理的場次。下載後按 <button type="button" class="按鈕 小" data-動作="重讀場次" data-活動="${str編號}">重新讀取</button></p>`;
  if ((obj.arr欄位提醒 || []).length > 0) str += `<p class="小字" style="color:#7A5F2B">${obj.arr欄位提醒.map(跳脫HTML).join('<br>')}</p>`;
  if (arr已下載.length === 0) {
    str += '<p class="小字" style="margin:0">還沒有下載任何場次的名冊。</p>';
  } else {
    const str選 = 決定預設場次_(str活動ID, arr已下載);
    str += `<div class="工具列" style="flex-wrap:wrap;gap:0.5rem;align-items:center">
        <label class="小字">已下載的場次
          <select class="輸入" data-場次選單="${str編號}" style="width:auto;max-width:100%" aria-label="已下載的場次">
            ${arr已下載.map(function (o) {
              return `<option value="${跳脫HTML(o.str場次)}" ${o.str場次 === str選 ? 'selected' : ''}>${跳脫HTML(o.str日期)}　${跳脫HTML(o.str場次)}（${Number(o.int已下載人數)} 人${o.obj取消 ? '，已取消' : ''}）</option>`;
            }).join('')}
          </select></label>
      </div>
      <div id="場次操作_${str編號}" style="margin-top:0.4rem">${產生場次操作HTML_(str活動ID, str選)}</div>`;
  }

  const obj印 = obj報到分頁.obj列印[str活動ID];
  if (obj印) {
    str += `<p style="margin:0.6rem 0 0"><a href="${跳脫HTML(obj印.str網址)}" target="_blank" rel="noopener" style="font-weight:700">🖨 開啟 PDF 列印（A4 直式）</a>
      <span class="小字">　${跳脫HTML(obj印.str場次)}；印表機請選「實際大小／100%」</span></p>`;
  }
  str += `<div id="補登區_${str編號}" style="margin-top:1rem"></div>`;
  el.innerHTML = str;
}


/**
 * ============================================================================
 * 函式名稱：決定預設場次_（內部使用）
 * 版本：v1.0.0（2026-11-08）
 * ----------------------------------------------------------------------------
 * 用途：已下載場次下拉選單的預設值：之前選過的 → 正在補登的 → 今天或之後最近的一場 → 最後一場。
 * 參數：str活動ID {string}；arr已下載 {Object[]} event.列出場次 的 arr場次 中已下載的
 * 傳回：{string} 場次名稱
 * ============================================================================
 */
function 決定預設場次_(str活動ID, arr已下載) {
  const fn有 = function (s) { return s && arr已下載.some(function (o) { return o.str場次 === s; }); };
  if (fn有(obj報到分頁.obj選場次[str活動ID])) return obj報到分頁.obj選場次[str活動ID];
  const obj補 = obj報到分頁.obj補登[str活動ID];
  if (obj補 && fn有(obj補.str場次)) return obj補.str場次;
  const dat今天 = new Date();
  const str今天 = `${dat今天.getFullYear()}-${('0' + (dat今天.getMonth() + 1)).slice(-2)}-${('0' + dat今天.getDate()).slice(-2)}`;
  // 依日期排序後找今天或之後的第一場（舊版後端沒有 str日期值 時用清單順序）
  const arr排 = arr已下載.slice().sort(function (a, b) { return String(a.str日期值 || '').localeCompare(String(b.str日期值 || '')); });
  const o近 = arr排.filter(function (o) { return o.str日期值 && o.str日期值 >= str今天; })[0];
  return (o近 || arr排[arr排.length - 1]).str場次;
}


/**
 * ============================================================================
 * 函式名稱：產生場次操作HTML_（內部使用）
 * 版本：v1.0.0（2026-11-08）
 * ----------------------------------------------------------------------------
 * 用途：選定的已下載場次：名冊分頁與人數、取消說明，以及「列印報到表」「補登」「取消／恢復場次」按鈕。
 * 參數：str活動ID {string}；str場次 {string}
 * 傳回：{string} HTML
 * ============================================================================
 */
function 產生場次操作HTML_(str活動ID, str場次) {
  const obj = obj報到分頁.obj場次[str活動ID] || {};
  const o = (obj.arr場次 || []).filter(function (x) { return x.str場次 === str場次; })[0];
  if (!o) return '';
  const obj活動 = 找活動(str活動ID) || { obj可做: {} };
  const str編號 = 跳脫HTML(str活動ID);
  const str場 = 跳脫HTML(o.str場次);
  const str取消鈕 = obj活動.obj可做.bool報到        // 權限 event.開放報到
    ? (o.obj取消 ? `<button type="button" class="按鈕 小" data-動作="恢復場次" data-活動="${str編號}" data-場次="${str場}">恢復場次</button>`
      : `<button type="button" class="按鈕 小 警示" data-動作="取消場次" data-活動="${str編號}" data-場次="${str場}">取消場次</button>`) : '';
  return `<div class="小字">名冊分頁「${跳脫HTML(o.str分頁名)}」${Number(o.int已下載人數)} 人（報名有填 ${Number(o.int有填筆數)} 筆）</div>
    ${o.obj取消 ? `<div class="小字" style="color:var(--色-警示);font-weight:700">${跳脫HTML(o.obj取消.str說明)}</div>` : ''}
    <div class="活動操作" style="margin-top:0.3rem">
      <button type="button" class="按鈕 小" data-動作="列印報到表" data-活動="${str編號}" data-場次="${str場}">列印報到表</button>
      <button type="button" class="按鈕 小 主要" data-動作="補登" data-活動="${str編號}" data-場次="${str場}">補登</button>
      ${str取消鈕}
    </div>`;
}


/**
 * ============================================================================
 * 函式名稱：開始補登
 * 版本：v1.0.0（2026-11-07）
 * ----------------------------------------------------------------------------
 * 用途：在場次區下方放入報到表格元件（補登：任一已下載場次，報到方式可選紙本／表格）。
 * 參數：str活動ID {string}；str場次 {string}
 * 傳回：無
 * ============================================================================
 */
function 開始補登(str活動ID, str場次) {
  const el區 = 取得元素(`補登區_${str活動ID}`);
  if (!el區) return;
  const obj舊 = obj報到分頁.obj補登[str活動ID];
  if (obj舊 && obj舊.obj元件) obj舊.obj元件.停止();
  el區.innerHTML = `<div class="工具列" style="justify-content:space-between"><strong>補登：${跳脫HTML(str場次)}</strong>
    <button type="button" class="按鈕 小" data-動作="關閉補登" data-活動="${跳脫HTML(str活動ID)}">關閉補登</button></div>
    <p class="小字" style="margin:0 0 0.5rem">照紙本報到表打勾；紙本手寫的未報名者用最下方「＋ 新增未報名者」。報到時間記補登當下、備註「補登」。</p>
    <div class="補登表格"></div>`;
  const obj元件 = 建立報到表格({
    el容器: el區.querySelector('.補登表格'),
    fn呼叫: function (str動作, obj參數) { return 呼叫平台(str動作, Object.assign({ str活動ID: str活動ID }, obj參數)); },
    str場次: str場次,
    int目前時段: 0,
    arr方式: ['紙本', '表格']
  });
  obj報到分頁.obj補登[str活動ID] = { str場次: str場次, obj元件: obj元件 };
  obj元件.載入();
}


/**
 * ============================================================================
 * 函式名稱：產生自助報到HTML_（內部使用）
 * 版本：v1.0.0（2026-11-30）
 * ----------------------------------------------------------------------------
 * 用途：報到卡片的「學員自助報到」區（決策 BS～BW）。有「開放報到」權限的人可開放、更換、關閉、改報到方式；
 *       開放後可顯示 QR Code、列印 A4 張貼海報、複製連結。收件中也能先開放、先列印（開放報到後才有效）。
 * 參數：obj活動 {Object}
 * 傳回：{string} HTML（不能操作、也沒有開放時空字串）
 * ============================================================================
 */
function 產生自助報到HTML_(obj活動) {
  const str編號 = 跳脫HTML(obj活動.str活動ID);
  const obj報到 = obj活動.obj報到 || {};
  const str碼 = obj報到.str自助報到碼 || '';
  const bool可開放 = obj活動.obj可做.bool報到;
  if (!bool可開放 && !str碼) return '';
  const bool報到中 = obj活動.str活動狀態 === '報到中';
  const bool分時段 = !!obj報到.str報到時段 && obj報到.str報到時段.split(/[；;\n]/).filter(function (x) { return x.trim(); }).length >= 2;
  const str方式 = obj報到.str自助報到方式 || '時段';
  const str選單 = bool分時段 && bool可開放
    ? `<label class="小字" style="display:inline-flex;align-items:center;gap:0.25rem">報到方式
        <select class="輸入" data-自助方式="${str編號}" aria-label="自助報到方式" style="width:auto;min-width:0;flex:none;font-size:0.875rem;padding:0.2rem 0.4rem">
          <option value="時段" ${str方式 === '時段' ? 'selected' : ''}>各時段分開報到</option>
          <option value="勾選" ${str方式 === '勾選' ? 'selected' : ''}>一次勾選多個時段</option>
        </select></label>`
    : (bool分時段 ? `<span class="小字">報到方式：${str方式 === '勾選' ? '一次勾選多個時段' : '各時段分開報到'}</span>` : '');

  let str內容;
  if (str碼) {
    str內容 = `<div class="活動操作" style="align-items:center;margin-top:0.35rem">
        ${str選單}
        <button type="button" class="按鈕 小" data-動作="自助QR" data-活動="${str編號}">${obj報到分頁.obj顯示自助QR[obj活動.str活動ID] ? '隱藏' : '顯示'} QR Code</button>
        <button type="button" class="按鈕 小 主要" data-動作="列印自助QR" data-活動="${str編號}">列印張貼用 QR Code</button>
        <button type="button" class="按鈕 小" data-動作="複製自助網址" data-活動="${str編號}">複製連結</button>
        <a class="按鈕 小" href="${跳脫HTML(自助報到網址(str碼, true))}" target="_blank" rel="noopener" title="承辦人試掃用：不限時間、可選任何場次，紀錄不算數">練習連結</a>
        ${bool可開放 ? `<button type="button" class="按鈕 小" data-動作="更換自助" data-活動="${str編號}">更換…</button>
        <button type="button" class="按鈕 小 警示" data-動作="關閉自助" data-活動="${str編號}">關閉…</button>` : ''}
      </div>
      ${bool報到中 ? '' : '<p class="小字" style="margin:0.35rem 0 0;color:var(--色-警示)">目前還沒開放報到：按「開放報到」後 QR Code 才有效（可以先列印）。</p>'}
      <div class="QR區" id="自助QR_${str編號}"></div>`;
  } else {
    str內容 = `<div class="活動操作" style="align-items:center;margin-top:0.35rem">
        ${str選單}
        <button type="button" class="按鈕 小" data-動作="開放自助" data-活動="${str編號}">開放自助報到</button>
      </div>`;
  }
  return `<div class="自助報到區" style="margin-top:0.75rem;padding-top:0.6rem;border-top:1px dashed var(--色-線)">
    <strong>學員自助報到</strong>
    <span class="小字">${str碼 ? '已開放：學員用自己的手機掃描現場的 QR Code，輸入姓名就能報到（記「自助」）。' : '開放後產生 QR Code，張貼在報到處；學員用自己的手機掃描、輸入姓名報到，不用經過志工。'}</span>
    ${str內容}
  </div>`;
}


/**
 * ============================================================================
 * 函式名稱：產生QR圖片_（內部使用）
 * 版本：v1.0.0（2026-11-30）
 * ----------------------------------------------------------------------------
 * 用途：把文字轉成 QR Code 圖片（PNG 資料網址），列印海報用。
 * 參數：str文字 {string}；int寬 {number}
 * 傳回：{Promise<string>} data:image/png;base64,…
 * 例外：程式庫載入失敗、瀏覽器不支援畫布
 * ============================================================================
 */
async function 產生QR圖片_(str文字, int寬) {
  await 載入QR程式庫_();
  const el暫存 = document.createElement('div');
  // eslint-disable-next-line no-new, no-undef
  new QRCode(el暫存, { text: str文字, width: int寬, height: int寬, correctLevel: QRCode.CorrectLevel.M });
  const el畫布 = el暫存.querySelector('canvas');
  if (!el畫布) throw new Error('瀏覽器不支援');
  return el畫布.toDataURL('image/png');
}


/**
 * ============================================================================
 * 函式名稱：畫自助QR
 * 版本：v1.0.0（2026-11-30）
 * ----------------------------------------------------------------------------
 * 用途：在卡片顯示自助報到的 QR Code 與連結（可直接用平板展示給學員掃描）。
 * 參數：str活動ID {string}
 * 傳回：{Promise<void>}
 * ============================================================================
 */
async function 畫自助QR(str活動ID) {
  const el = 取得元素(`自助QR_${str活動ID}`);
  const obj活動 = 找活動(str活動ID) || {};
  const str碼 = (obj活動.obj報到 || {}).str自助報到碼 || '';
  if (!el || !str碼) return;
  el.innerHTML = '<p class="載入中 小字">產生 QR Code…</p>';
  try {
    await 載入QR程式庫_();
    el.innerHTML = '';
    // eslint-disable-next-line no-new, no-undef
    new QRCode(el, { text: 自助報到網址(str碼), width: 168, height: 168 });
    const el說明 = document.createElement('p');
    el說明.className = '小字';
    el說明.textContent = `學員掃描後輸入姓名即可報到。連結：${自助報到網址(str碼)}`;
    el.appendChild(el說明);
  } catch (err) {
    el.innerHTML = `<p class="小字">無法產生 QR Code（網路或擋廣告外掛）。連結：${跳脫HTML(自助報到網址(str碼))}</p>`;
  }
}


/**
 * ============================================================================
 * 函式名稱：列印自助QR
 * 版本：v1.0.0（2026-11-30）
 * ----------------------------------------------------------------------------
 * 用途：開新視窗產生 A4 張貼海報（活動名稱、大 QR Code、三個步驟、報到方式說明），自動開啟列印。
 *       先開視窗再產生 QR Code（避免瀏覽器擋下彈出視窗）。
 * 參數：str活動ID {string}；fn錯誤 {Function} 顯示錯誤訊息
 * 傳回：{Promise<void>}
 * ============================================================================
 */
async function 列印自助QR(str活動ID, fn錯誤) {
  const obj活動 = 找活動(str活動ID) || {};
  const obj報到 = obj活動.obj報到 || {};
  const str碼 = obj報到.str自助報到碼 || '';
  if (!str碼) return;
  const win = window.open('', '_blank');
  if (!win) { fn錯誤('瀏覽器擋下了新視窗，請允許本網站開啟彈出式視窗後再按一次。'); return; }
  win.document.write('<p style="font-family:sans-serif">正在產生 QR Code…</p>');
  try {
    const strQR = await 產生QR圖片_(自助報到網址(str碼), 640);
    const bool分時段 = !!obj報到.str報到時段 && obj報到.str報到時段.split(/[；;\n]/).filter(function (x) { return x.trim(); }).length >= 2;
    const str方式 = !bool分時段 ? '' : (obj報到.str自助報到方式 === '勾選'
      ? '可以一次勾選要參加的時段。' : '每個時段開始前 30 分鐘起，各掃描報到一次。');
    const el匾額 = 取得元素('匾額文字');     // 頁首匾額（登入後寫入精舍名稱）
    const str精舍 = el匾額 && el匾額.textContent !== '法會活動' ? el匾額.textContent.trim() : '';
    win.document.open();
    win.document.write(`<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><title>${跳脫HTML(obj活動.str活動名稱)} 自助報到 QR Code</title>
      <style>
        @page { size: A4 portrait; margin: 14mm; }
        body { font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif; color: #1F2A24; text-align: center; margin: 0; }
        .精舍 { font-size: 16pt; color: #555; margin: 6mm 0 0; }
        h1 { font-size: 30pt; margin: 3mm 0 2mm; }
        h2 { font-size: 40pt; margin: 0 0 6mm; color: #2E5248; letter-spacing: 0.2em; }
        img { width: 120mm; height: 120mm; image-rendering: pixelated; }
        ol { text-align: left; display: inline-block; font-size: 18pt; line-height: 1.7; margin: 6mm 0 0; padding-left: 1.4em; }
        .說明 { font-size: 14pt; color: #444; margin: 4mm 0 0; }
        .網址 { font-size: 9pt; color: #888; margin-top: 8mm; word-break: break-all; }
        @media screen { body { padding: 10mm; } .列印鈕 { font-size: 14pt; padding: 6px 18px; margin-bottom: 8mm; } }
        @media print { .列印鈕 { display: none; } }
      </style></head><body>
      <button class="列印鈕" onclick="window.print()">列印</button>
      ${str精舍 ? `<p class="精舍">${跳脫HTML(str精舍)}</p>` : ''}
      <h1>${跳脫HTML(obj活動.str活動名稱)}</h1>
      <h2>自助報到</h2>
      <img src="${strQR}" alt="自助報到 QR Code">
      <div><ol>
        <li>用手機相機掃描上方 QR Code</li>
        <li>輸入您的姓名（同名時選法名）</li>
        <li>按「確認報到」，出現 ✓ 就完成了</li>
      </ol></div>
      ${str方式 ? `<p class="說明">${跳脫HTML(str方式)}</p>` : ''}
      <p class="說明">沒有手機或無法掃描，請到報到台由志工協助。</p>
      <p class="網址">${跳脫HTML(自助報到網址(str碼))}</p>
      <script>window.onload = function () { setTimeout(function () { window.print(); }, 300); };<\/script>
      </body></html>`);
    win.document.close();
  } catch (err) {
    win.close();
    fn錯誤('無法產生 QR Code（網路或擋廣告外掛），請改用「複製連結」。');
  }
}


/**
 * ============================================================================
 * 函式名稱：畫QR
 * 版本：v1.0.0（2026-11-07）
 * ----------------------------------------------------------------------------
 * 用途：在卡片顯示報到網址的 QR Code（志工用手機或平板掃描開啟）；程式庫載入失敗時只顯示網址。
 * 參數：str活動ID {string}
 * 傳回：{Promise<void>}
 * ============================================================================
 */
async function 畫QR(str活動ID) {
  const el = 取得元素(`QR_${str活動ID}`);
  if (!el) return;
  el.innerHTML = '<p class="載入中 小字">產生 QR Code…</p>';
  try {
    await 載入QR程式庫_();     // v1.9.0：與自助報到 QR Code 共用
    el.innerHTML = '';
    // eslint-disable-next-line no-new, no-undef
    const obj活動 = 找活動(str活動ID) || {};
    new QRCode(el, { text: 報到網址((obj活動.obj報到 || {}).str報到碼), width: 168, height: 168 });
    const el說明 = document.createElement('p');
    el說明.className = '小字';
    el說明.textContent = '掃描開啟這場活動的報到頁後，輸入本人姓名即可（報到碼已帶入）。';
    el.appendChild(el說明);
  } catch (err) {
    el.innerHTML = '<p class="小字">無法產生 QR Code（網路或擋廣告外掛），請改用複製網址。</p>';
  }
}


/**
 * ============================================================================
 * 函式名稱：處理報到按鈕
 * 版本：v1.0.0（2026-11-07）
 * ----------------------------------------------------------------------------
 * 用途：本分頁所有按鈕（由 event.js 的事件委派呼叫）。
 * 參數：el按鈕 {HTMLElement}
 * 傳回：{Promise<void>}
 * ============================================================================
 */
async function 處理報到按鈕(el按鈕) {
  const str活動ID = el按鈕.dataset.活動;
  const obj活動 = 找活動(str活動ID);
  if (!obj活動) return;
  // v1.8.0：報到統計的按鈕在「報到統計」卡片（已結束的活動沒有報到卡片）
  if (['查看統計', '寫入統計', '關閉統計'].indexOf(el按鈕.dataset.動作) !== -1) { await 處理統計按鈕_(el按鈕); return; }
  const fn位置 = function () { return 取得元素(`報到卡_${str活動ID}`); };
  const arr重載 = ['法會報到', '活動清單'];
  顯示區塊訊息(fn位置(), '');

  switch (el按鈕.dataset.動作) {
    case '開放報到':
      完成卡片操作(el按鈕, 'event.開放報到', { str活動ID: str活動ID }, arr重載, fn位置);
      break;

    case '暫停報到': {
      const bool = await 確認對話框(`暫停「${obj活動.str活動名稱}」報到？`,
        '<p>報到碼立即失效，報到志工無法再報到；報到紀錄都保留。</p><p>要再報到時按「開放報到」，會產生<strong>新的</strong>報到碼。</p>', '暫停報到');
      if (bool) 完成卡片操作(el按鈕, 'event.暫停報到', { str活動ID: str活動ID }, arr重載, fn位置);
      break;
    }

    case '更換報到碼': {
      const bool = await 確認對話框(`更換「${obj活動.str活動名稱}」的報到碼？`,
        '<p>報到碼外流時使用。換了之後，用舊報到碼登入的志工要重新輸入新的報到碼。</p>', '更換');
      if (bool) 完成卡片操作(el按鈕, 'event.更換報到碼', { str活動ID: str活動ID }, arr重載, fn位置);
      break;
    }

    case '複製報到網址': {
      const str碼 = (obj活動.obj報到 || {}).str報到碼 || '';
      const str文字 = `「${obj活動.str活動名稱}」報到\n報到連結（開啟後輸入本人姓名）：${報到網址(str碼)}\n報到碼：${str碼}`;
      try {
        await navigator.clipboard.writeText(str文字);
        顯示區塊訊息(fn位置(), '已複製這場活動的報到連結，可以貼到 LINE 給報到志工（開啟後輸入本人姓名即可）。', true);
      } catch (err) {
        顯示區塊訊息(fn位置(), `無法自動複製，請手動複製：\n${str文字}`, true);
      }
      break;
    }

    case '顯示QR':
      obj報到分頁.obj顯示QR[str活動ID] = !obj報到分頁.obj顯示QR[str活動ID];
      el按鈕.textContent = `${obj報到分頁.obj顯示QR[str活動ID] ? '隱藏' : '顯示'} QR Code`;
      if (obj報到分頁.obj顯示QR[str活動ID]) 畫QR(str活動ID);
      else 取得元素(`QR_${str活動ID}`).innerHTML = '';
      break;

    // ── v1.9.0：學員自助報到 ──
    case '開放自助': {
      const el選單 = document.querySelector(`select[data-自助方式="${CSS.escape(str活動ID)}"]`);
      完成卡片操作(el按鈕, 'event.設定自助報到', { str活動ID: str活動ID, str動作: '開放', str方式: el選單 ? el選單.value : '' }, arr重載, fn位置);
      break;
    }

    case '更換自助': {
      const bool = await 確認對話框(`更換「${obj活動.str活動名稱}」的自助報到 QR Code？`,
        '<p>QR Code 外流（例如被拍照傳出去）時使用。換了之後，<strong>已張貼的 QR Code 立即失效</strong>，要重新列印張貼。</p>', '更換');
      if (bool) 完成卡片操作(el按鈕, 'event.設定自助報到', { str活動ID: str活動ID, str動作: '更換' }, arr重載, fn位置);
      break;
    }

    case '關閉自助': {
      const bool = await 確認對話框(`關閉「${obj活動.str活動名稱}」的自助報到？`,
        '<p>已張貼的 QR Code 失效，學員不能再自助報到；報到志工照常可以報到。已有的報到紀錄都保留。</p>', '關閉');
      if (bool) 完成卡片操作(el按鈕, 'event.設定自助報到', { str活動ID: str活動ID, str動作: '關閉' }, arr重載, fn位置);
      break;
    }

    case '清除練習': {
      const bool = await 確認對話框(`清除「${obj活動.str活動名稱}」的練習紀錄？`,
        '<p>刪除志工「練習模式」與自助報到「練習連結」的紀錄（整理副本的「報到紀錄_練習」分頁）。<strong>正式報到紀錄不受影響。</strong></p>', '清除');
      if (bool) 完成卡片操作(el按鈕, 'event.清除練習報到', { str活動ID: str活動ID }, arr重載, fn位置);
      break;
    }

    case '自助QR':
      obj報到分頁.obj顯示自助QR[str活動ID] = !obj報到分頁.obj顯示自助QR[str活動ID];
      el按鈕.textContent = `${obj報到分頁.obj顯示自助QR[str活動ID] ? '隱藏' : '顯示'} QR Code`;
      if (obj報到分頁.obj顯示自助QR[str活動ID]) 畫自助QR(str活動ID);
      else 取得元素(`自助QR_${str活動ID}`).innerHTML = '';
      break;

    case '列印自助QR':
      列印自助QR(str活動ID, function (str訊息) { 顯示並捲到訊息(fn位置(), str訊息); });
      break;

    case '複製自助網址': {
      const str網址 = 自助報到網址((obj活動.obj報到 || {}).str自助報到碼 || '');
      const str文字 = `「${obj活動.str活動名稱}」自助報到\n用手機開啟後輸入姓名即可報到：${str網址}`;
      try {
        await navigator.clipboard.writeText(str文字);
        顯示區塊訊息(fn位置(), '已複製自助報到連結。', true);
      } catch (err) {
        顯示區塊訊息(fn位置(), `無法自動複製，請手動複製：\n${str文字}`, true);
      }
      break;
    }

    case '重讀場次':
      載入場次區(str活動ID);
      break;

    case '列印報到表': {
      const str場次 = el按鈕.dataset.場次;
      await 執行操作(el按鈕, async function () {
        const obj結果 = await 呼叫平台('event.列印報到表', { str活動ID: str活動ID, str場次: str場次 });
        obj報到分頁.obj列印[str活動ID] = { str場次: str場次, str網址: obj結果.str列印網址 };
        畫場次區(str活動ID);
        if (obj報到分頁.obj補登[str活動ID]) 開始補登(str活動ID, obj報到分頁.obj補登[str活動ID].str場次);
        顯示並捲到訊息(fn位置(), 組合結果訊息(obj結果), true);
      }, function (str訊息) { 顯示並捲到訊息(fn位置(), str訊息); });
      break;
    }

    case '取消場次':
    case '恢復場次': {
      // v1.1.0：某一場次不舉行（例如颱風停課）／照常舉行
      const str場次 = el按鈕.dataset.場次;
      const bool恢復 = el按鈕.dataset.動作 === '恢復場次';
      const bool確定 = await 確認對話框(bool恢復 ? `恢復場次「${str場次}」？` : `取消場次「${str場次}」？`,
        bool恢復 ? '<p>恢復後這個場次可以照常報到。</p>'
          : `<p>取消後這個場次<strong>不能再報到</strong>（刷碼、打勾、補登都會擋下）；已有的報到紀錄保留，誤按可「恢復場次」。</p>
             <p>其他場次不受影響。整場活動不辦請到「一、活動清單」按「取消活動」；個別學員請假請在報到表格「未報到」勾「取消參加」。</p>
             <label class="欄位">取消原因（選填，例如：颱風停課）<input class="輸入" id="取消場次原因" maxlength="50" autocomplete="off"></label>`,
        bool恢復 ? '恢復場次' : '取消場次');
      const el原因 = 取得元素('取消場次原因');
      const str原因 = !bool恢復 && el原因 ? el原因.value.trim() : '';
      if (!bool確定) break;
      await 執行操作(el按鈕, async function () {
        const obj結果 = await 呼叫平台('event.取消場次', { str活動ID: str活動ID, str場次: str場次, bool恢復: bool恢復, str原因: str原因 });
        obj報到分頁.obj場次[str活動ID] = await 呼叫平台('event.列出場次', { str活動ID: str活動ID });
        畫場次區(str活動ID);
        if (obj報到分頁.obj補登[str活動ID]) 開始補登(str活動ID, obj報到分頁.obj補登[str活動ID].str場次);
        顯示並捲到訊息(fn位置(), obj結果.str訊息, true);
      }, function (str訊息) { 顯示並捲到訊息(fn位置(), str訊息); });
      break;
    }

    case '補登':
      obj報到分頁.obj選場次[str活動ID] = el按鈕.dataset.場次;
      開始補登(str活動ID, el按鈕.dataset.場次);
      取得元素(`補登區_${str活動ID}`).scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;

    case '關閉補登': {
      const obj補 = obj報到分頁.obj補登[str活動ID];
      if (obj補 && obj補.obj元件) obj補.obj元件.停止();
      delete obj報到分頁.obj補登[str活動ID];
      取得元素(`補登區_${str活動ID}`).innerHTML = '';
      break;
    }

    default:
      break;
  }
}


/**
 * ============================================================================
 * 函式名稱：處理報到時段表單
 * 版本：v1.0.0（2026-11-07）
 * ----------------------------------------------------------------------------
 * 用途：儲存報到時段（event.儲存時段），成功後重讀場次與活動。
 * 參數：el表單 {HTMLFormElement}
 * 傳回：{Promise<void>}
 * ============================================================================
 */
/**
 * ============================================================================
 * 函式名稱：範本欄位顯示名_（內部使用）
 * 版本：v1.0.0（2026-11-10）
 * ----------------------------------------------------------------------------
 * 用途：範本欄位鍵 → 畫面上的名稱（標準欄用 arr範本可選欄位_ 的名稱；其他名冊欄照原名）。
 * 參數：str鍵 {string}
 * 傳回：{string}
 * ============================================================================
 */
function 範本欄位顯示名_(str鍵) {
  const o = arr範本可選欄位_.filter(function (x) { return x.str鍵 === str鍵; })[0];
  return o ? o.str欄名 : str鍵;
}


/**
 * ============================================================================
 * 函式名稱：產生報到表範本卡片HTML_（內部使用）
 * 版本：v1.0.0（2026-11-10）
 * ----------------------------------------------------------------------------
 * 用途：精舍管理員的「報到表範本」卡片（決策 BL）：列出內建與自訂範本；自訂範本可修改、刪除；
 *       「＋ 新增範本」打開編輯區（欄位可加入、上移、下移、移除）。
 * 傳回：{string} HTML
 * ============================================================================
 */
function 產生報到表範本卡片HTML_() {
  const arr = obj頁面狀態.arr報到表範本 || [];
  const str清單 = arr.map(function (o) {
    const str名 = 跳脫HTML(o.str名稱);
    return `<li class="範本列" style="display:flex;flex-wrap:wrap;gap:0.4rem 0.8rem;align-items:center;padding:0.35rem 0;border-bottom:1px solid var(--色-線)">
      <strong style="min-width:5em">${str名}</strong>
      <span class="小字" style="flex:1 1 16rem">${o.arr欄位.map(function (k) { return 跳脫HTML(範本欄位顯示名_(k)); }).join('｜')}</span>
      ${o.bool內建 ? '<span class="小字">內建</span>'
        : `<button type="button" class="按鈕 小" data-範本="編輯" data-名稱="${str名}">修改</button>
           <button type="button" class="按鈕 小 警示" data-範本="刪除" data-名稱="${str名}">刪除</button>`}
    </li>`;
  }).join('');
  return `<section class="卡片" id="卡片_報到表範本">
    <h3>報到表範本</h3>
    <p class="小字" style="margin:0 0 0.4rem">事先設定紙本報到表（和網頁報到表格）要印哪些欄、順序如何；承辦人在每場活動選一個範本套用。
      一定要有「姓名」和「時段」（打勾欄，分時段的活動會展開成每個時段一欄）；欄寬由系統自動分配。</p>
    <ul style="list-style:none;margin:0;padding:0">${str清單}</ul>
    <div id="範本編輯區" style="margin-top:0.6rem">${產生範本編輯HTML_()}</div>
  </section>`;
}


/**
 * ============================================================================
 * 函式名稱：產生範本編輯HTML_（內部使用）
 * 版本：v1.0.0（2026-11-10）
 * ----------------------------------------------------------------------------
 * 用途：範本編輯區：沒有在編輯時只有「＋ 新增範本」；編輯中顯示名稱、欄位清單（上移／下移／移除）、
 *       加入標準欄位或名冊其他欄位、印出來的樣子、儲存與取消。
 * 傳回：{string} HTML
 * ============================================================================
 */
function 產生範本編輯HTML_() {
  const obj = obj報到分頁.obj範本編輯;
  if (!obj) return '<button type="button" class="按鈕 小 主要" data-範本="新增">＋ 新增範本</button>';
  const arr可加 = arr範本可選欄位_.filter(function (o) { return obj.arr欄位.indexOf(o.str鍵) === -1; });
  const str欄位 = obj.arr欄位.length === 0 ? '<li class="小字">還沒有欄位，請從下方加入。</li>'
    : obj.arr欄位.map(function (k, i) {
      return `<li style="display:flex;align-items:center;gap:0.4rem;padding:0.15rem 0">
        <span style="min-width:1.6em;text-align:right" class="小字">${i + 1}.</span>
        <span style="flex:1">${跳脫HTML(範本欄位顯示名_(k))}${k !== 範本欄位顯示名_(k) ? ` <span class="小字">（${跳脫HTML(k)}）</span>` : ''}</span>
        <button type="button" class="按鈕 小" data-範本="上移" data-序="${i}" ${i === 0 ? 'disabled' : ''} aria-label="${跳脫HTML(k)} 上移">↑</button>
        <button type="button" class="按鈕 小" data-範本="下移" data-序="${i}" ${i === obj.arr欄位.length - 1 ? 'disabled' : ''} aria-label="${跳脫HTML(k)} 下移">↓</button>
        <button type="button" class="按鈕 小" data-範本="移除" data-序="${i}" aria-label="移除 ${跳脫HTML(k)}">✕</button>
      </li>`;
    }).join('');
  return `<div class="範本編輯" style="border:1px solid var(--色-線);border-radius:8px;padding:0.6rem 0.8rem">
    <h4 style="margin:0 0 0.4rem;font-size:0.9375rem">${obj.str原名稱 ? `修改範本「${跳脫HTML(obj.str原名稱)}」` : '新增範本'}</h4>
    <label class="欄位" style="max-width:20rem">範本名稱<input class="輸入" id="範本名稱" maxlength="20" value="${跳脫HTML(obj.str名稱)}" placeholder="例如：義工版" autocomplete="off"></label>
    <p class="小字" style="margin:0.6rem 0 0.2rem">欄位（由左到右）：</p>
    <ol style="list-style:none;margin:0;padding:0;max-width:28rem">${str欄位}</ol>
    <div class="工具列" style="flex-wrap:wrap;gap:0.4rem;align-items:center;margin-top:0.5rem">
      <select class="輸入" id="範本加入欄" style="width:auto" aria-label="加入標準欄位">
        ${arr可加.map(function (o) { return `<option value="${跳脫HTML(o.str鍵)}">${跳脫HTML(o.str欄名)}${o.str說明 ? `（${跳脫HTML(o.str說明)}）` : ''}</option>`; }).join('')}
      </select>
      <button type="button" class="按鈕 小" data-範本="加入" ${arr可加.length === 0 ? 'disabled' : ''}>加入</button>
      <input class="輸入" id="範本其他欄" style="width:12rem" maxlength="20" placeholder="名冊其他欄名，例如：班別" autocomplete="off" aria-label="名冊其他欄名">
      <button type="button" class="按鈕 小" data-範本="加入其他">加入</button>
    </div>
    <p class="小字" style="margin:0.4rem 0 0">名冊其他欄：報名表帶入的欄（班別…）或承辦人在名冊自加的欄（座位…），欄名要和名冊相同；那場名冊沒有這欄時印空白。</p>
    <p class="小字" style="margin:0.4rem 0 0">印出來：${obj.arr欄位.map(function (k) { return 跳脫HTML(k === '時段' ? '［時段打勾欄］' : 範本欄位顯示名_(k)); }).join('｜') || '（還沒有欄位）'}</p>
    <div class="活動操作" style="margin-top:0.5rem">
      <button type="button" class="按鈕 小 主要" data-範本="儲存">儲存範本</button>
      <button type="button" class="按鈕 小" data-範本="取消">取消</button>
    </div>
  </div>`;
}


/**
 * ============================================================================
 * 函式名稱：處理範本按鈕_（內部使用）
 * 版本：v1.0.0（2026-11-10）
 * ----------------------------------------------------------------------------
 * 用途：報到表範本卡片的按鈕（data-範本）：新增、修改、刪除、欄位加入／上移／下移／移除、儲存、取消。
 *       欄位調整只改畫面（obj報到分頁.obj範本編輯），按「儲存範本」才送 event.儲存報到表範本。
 * 參數：el按鈕 {HTMLElement}
 * 傳回：{Promise<void>}
 * ============================================================================
 */
async function 處理範本按鈕_(el按鈕) {
  const fn位置 = function () { return 取得元素('卡片_報到表範本'); };
  const obj = obj報到分頁.obj範本編輯;
  // 重畫前先記下名稱欄目前的文字
  const el名 = 取得元素('範本名稱');
  if (obj && el名) obj.str名稱 = el名.value;
  const fn重畫 = function () { const el = 取得元素('範本編輯區'); if (el) el.innerHTML = 產生範本編輯HTML_(); };
  const int序 = Number(el按鈕.dataset.序);
  顯示區塊訊息(fn位置(), '');

  switch (el按鈕.dataset.範本) {
    case '新增':
      obj報到分頁.obj範本編輯 = { str原名稱: '', str名稱: '', arr欄位: ['序號', '姓名', '法名', '時段', '備註'] };
      fn重畫();
      break;
    case '編輯': {
      const o = (obj頁面狀態.arr報到表範本 || []).filter(function (x) { return x.str名稱 === el按鈕.dataset.名稱; })[0];
      if (!o) return;
      obj報到分頁.obj範本編輯 = { str原名稱: o.str名稱, str名稱: o.str名稱, arr欄位: o.arr欄位.slice() };
      fn重畫();
      取得元素('範本編輯區').scrollIntoView({ block: 'nearest' });
      break;
    }
    case '上移':
    case '下移': {
      const int對 = el按鈕.dataset.範本 === '上移' ? int序 - 1 : int序 + 1;
      if (!obj || int對 < 0 || int對 >= obj.arr欄位.length) return;
      const tmp = obj.arr欄位[int序]; obj.arr欄位[int序] = obj.arr欄位[int對]; obj.arr欄位[int對] = tmp;
      fn重畫();
      break;
    }
    case '移除':
      if (obj) { obj.arr欄位.splice(int序, 1); fn重畫(); }
      break;
    case '加入': {
      const str鍵 = (取得元素('範本加入欄') || {}).value;
      if (obj && str鍵 && obj.arr欄位.indexOf(str鍵) === -1) { obj.arr欄位.push(str鍵); fn重畫(); }
      break;
    }
    case '加入其他': {
      const str欄 = ((取得元素('範本其他欄') || {}).value || '').trim();
      if (!obj) return;
      if (str欄 === '') { 顯示並捲到訊息(fn位置(), '請先輸入名冊的欄名，例如「班別」。'); return; }
      if (obj.arr欄位.indexOf(str欄) !== -1) { 顯示並捲到訊息(fn位置(), `已經有「${str欄}」欄。`); return; }
      obj.arr欄位.push(str欄);
      fn重畫();
      break;
    }
    case '取消':
      obj報到分頁.obj範本編輯 = null;
      fn重畫();
      break;
    case '儲存':
      if (!obj) return;
      await 執行操作(el按鈕, async function () {
        const obj結果 = await 呼叫平台('event.儲存報到表範本', { str原名稱: obj.str原名稱, str名稱: obj.str名稱, arr欄位: obj.arr欄位 });
        obj報到分頁.obj範本編輯 = null;
        await 載入活動資料();
        畫法會報到();
        顯示並捲到訊息(fn位置(), 組合結果訊息(obj結果), true);
      }, function (str訊息) { 顯示並捲到訊息(fn位置(), str訊息); });
      break;
    case '刪除': {
      const str名稱 = el按鈕.dataset.名稱;
      const bool = await 確認對話框(`刪除報到表範本「${str名稱}」？`,
        '<p>用這個範本的活動會改回「標準」範本。已印好的報到表不受影響。</p>', '刪除');
      if (!bool) return;
      await 執行操作(el按鈕, async function () {
        const obj結果 = await 呼叫平台('event.刪除報到表範本', { str名稱: str名稱 });
        if (obj報到分頁.obj範本編輯 && obj報到分頁.obj範本編輯.str原名稱 === str名稱) obj報到分頁.obj範本編輯 = null;
        await 載入活動資料();
        畫法會報到();
        顯示並捲到訊息(fn位置(), obj結果.str訊息, true);
      }, function (str訊息) { 顯示並捲到訊息(fn位置(), str訊息); });
      break;
    }
    default:
      break;
  }
}


/**
 * ============================================================================
 * 函式名稱：產生活動範本選擇HTML_（內部使用）
 * 版本：v1.0.0（2026-11-10）
 * ----------------------------------------------------------------------------
 * 用途：活動展開區的「報到表範本」：下拉選範本＋儲存，下面列出這個範本印哪些欄（決策 BL）。
 * 參數：obj活動 {Object}
 * 傳回：{string} HTML
 * ============================================================================
 */
function 產生活動範本選擇HTML_(obj活動) {
  const arr = obj頁面狀態.arr報到表範本 || [];
  if (arr.length === 0) return '';      // 舊版後端：沒有範本資料
  const str編號 = 跳脫HTML(obj活動.str活動ID);
  const str目前 = (obj活動.obj報到 || {}).str報到表範本 || '標準';
  const o目前 = arr.filter(function (o) { return o.str名稱 === str目前; })[0];
  return `<h4 style="margin:1rem 0 0.4rem;font-size:0.9375rem">報到表範本</h4>
    <form data-報到表單="範本" data-活動="${str編號}" class="工具列" style="flex-wrap:wrap;gap:0.5rem;align-items:center">
      <select class="輸入" name="範本" style="width:auto" aria-label="報到表範本">
        ${arr.map(function (o) { return `<option value="${跳脫HTML(o.str名稱)}" ${o.str名稱 === str目前 ? 'selected' : ''}>${跳脫HTML(o.str名稱)}</option>`; }).join('')}
        ${o目前 ? '' : `<option value="標準" selected>（原範本「${跳脫HTML(str目前)}」已不存在，改用標準）</option>`}
      </select>
      <button type="submit" class="按鈕 小">儲存</button>
    </form>
    <p class="小字" style="margin:0.3rem 0 0">印出來：${o目前 ? o目前.arr欄位.map(function (k) { return 跳脫HTML(k === '時段' ? '［時段打勾欄］' : 範本欄位顯示名_(k)); }).join('｜') : '標準範本'}。
      紙本報到表與報到表格都用這個範本；改了之後重新列印報到表就會套用。${obj頁面狀態.bool可管理 ? '範本在上方「報到表範本」卡片設定。' : ''}</p>`;
}


/**
 * 活動範本表單：送出 event.設定活動報到表範本（v1.7.0）
 */
async function 處理活動範本表單_(el表單) {
  const str活動ID = el表單.dataset.活動;
  const fn位置 = function () { return 取得元素(`報到卡_${str活動ID}`); };
  const el按鈕 = el表單.querySelector('button[type=submit]');
  await 執行操作(el按鈕, async function () {
    const obj結果 = await 呼叫平台('event.設定活動報到表範本', { str活動ID: str活動ID, str範本: el表單.querySelector('[name=範本]').value });
    await 載入活動資料();
    畫法會報到();
    // 補登表格正開著時重新讀取，欄位跟著換
    if (obj報到分頁.obj補登[str活動ID]) 開始補登(str活動ID, obj報到分頁.obj補登[str活動ID].str場次);
    顯示並捲到訊息(fn位置(), obj結果.str訊息, true);
  }, function (str訊息) { 顯示並捲到訊息(fn位置(), str訊息); });
}


/**
 * ============================================================================
 * 函式名稱：產生用齋登記表HTML
 * 版本：v1.1.0（2026-11-08）　v1.1.0：改為「名冊合併來源」卡片，加副會長回報表
 * ----------------------------------------------------------------------------
 * 用途：精舍管理員設定名冊的附加來源（每個精舍一份，所有活動共用）：用齋登記表、副會長回報表。
 *       目前值來自 event.讀取編號設定。
 * 參數：無
 * 傳回：{string}
 * ============================================================================
 */
function 產生用齋登記表HTML() {
  const obj設定 = obj頁面狀態.obj編號設定 || {};
  const fn網址 = function (str編號) { return str編號 ? `https://docs.google.com/spreadsheets/d/${str編號}/edit` : ''; };
  const fn表單 = function (str表單, str編號, str說明) {
    const str網址 = fn網址(str編號);
    return `<form data-報到表單="${str表單}" class="工具列" style="flex-wrap:wrap;gap:0.5rem;margin-top:0.4rem">
      <input class="輸入" name="網址" style="flex:1;min-width:16rem" placeholder="${str說明}" value="${跳脫HTML(str網址)}">
      <button type="submit" class="按鈕 小">${str編號 ? '更新並檢查' : '設定並檢查'}</button>
      ${str編號 ? `<a class="小字" href="${跳脫HTML(str網址)}" target="_blank" rel="noopener">開啟</a>` : ''}
    </form>`;
  };
  return `<section class="卡片" id="卡片_用齋登記表">
    <h3>名冊合併來源</h3>
    <p class="小字" style="margin:0 0 0.4rem">兩份都是<strong>選填</strong>：有設定哪一份，下載對內活動的場次名冊時就合併哪一份同一天的資料；
      都不設定時名冊只用報名資料。每場活動要不要合併，由承辦人在活動卡片的「名冊合併」選擇。試算表要分享給部署平台的帳號（檢視者即可）；清空網址再按「更新並檢查」＝不再使用。</p>
    <h4 style="margin:0.6rem 0 0;font-size:0.9375rem">副會長回報表 <span class="小字">（選填）</span></h4>
    <p class="小字" style="margin:0.2rem 0 0">一場一頁；日期寫在分頁名稱（例如「11/14」）或欄名上方的標題列。出席的人加入名冊（執事寫在「義工組別」、靠背椅＝需要坐椅子）；不參加的人自動登記取消參加。</p>
    ${fn表單('副會長回報表', obj設定.str副會長回報表ID || '', '貼上副會長回報表網址（Google 試算表）')}
    <h4 style="margin:0.8rem 0 0;font-size:0.9375rem">用齋登記表 <span class="小字">（選填）</span></h4>
    <p class="小字" style="margin:0.2rem 0 0">每頁第一列寫日期與餐別（例如「11/9(一)午齋」）。義工加入名冊，組別寫在「義工組別」、備註寫「用齋：午齋×2」。</p>
    ${fn表單('用齋登記表', obj設定.str用齋登記表ID || '', '貼上用齋登記表網址（https://docs.google.com/spreadsheets/d/…）')}
  </section>`;
}


/**
 * 用齋登記表表單：送出 event.設定用齋登記表（清空＝不使用），結果顯示在卡片（v1.3.0）
 */
async function 處理用齋登記表表單(el表單) {
  const fn位置 = function () { return 取得元素('卡片_用齋登記表'); };
  const el按鈕 = el表單.querySelector('button[type=submit]');
  // v1.4.0：同一個處理函式處理兩種登記表
  const str動作 = el表單.dataset.報到表單 === '副會長回報表' ? 'event.設定副會長回報表' : 'event.設定用齋登記表';
  await 執行操作(el按鈕, async function () {
    const obj結果 = await 呼叫平台(str動作, { str網址: el表單.querySelector('[name=網址]').value });
    try { obj頁面狀態.obj編號設定 = await 呼叫平台('event.讀取編號設定'); } catch (err) { /* 卡片仍可顯示 */ }
    // v1.6.0：重讀活動清單（含 obj合併來源），活動卡片的「名冊合併」選項跟著出現或消失
    await 載入活動資料();
    畫法會報到();
    顯示並捲到訊息(fn位置(), 組合結果訊息(obj結果), true);
  }, function (str訊息) { 顯示並捲到訊息(fn位置(), str訊息); });
}


/**
 * 合併用齋表單：送出 event.設定合併用齋，重新讀取場次（v1.3.0）
 */
async function 處理合併用齋表單(el表單) {
  const str活動ID = el表單.dataset.活動;
  const fn位置 = function () { return 取得元素(`報到卡_${str活動ID}`); };
  const el按鈕 = el表單.querySelector('button[type=submit]');
  await 執行操作(el按鈕, async function () {
    const obj結果 = await 呼叫平台('event.設定合併用齋', {
      str活動ID: str活動ID, str用齋: el表單.querySelector('[name=用齋]').value,
      str副會長回報: el表單.querySelector('[name=副會長回報]').value      // v1.4.0
    });
    // v1.6.0：選項在卡片上 → 重讀活動清單後重畫，確認畫面與儲存值一致
    await 載入活動資料();
    畫法會報到();
    顯示並捲到訊息(fn位置(), obj結果.str訊息, true);
  }, function (str訊息) { 顯示並捲到訊息(fn位置(), str訊息); });
}


async function 處理報到時段表單(el表單) {
  const str活動ID = el表單.dataset.活動;
  const fn位置 = function () { return 取得元素(`報到卡_${str活動ID}`); };
  const el按鈕 = el表單.querySelector('button[type=submit]');
  await 執行操作(el按鈕, async function () {
    const obj結果 = await 呼叫平台('event.儲存時段', { str活動ID: str活動ID, str報到時段: el表單.querySelector('[name=報到時段]').value });
    await 載入活動資料();
    obj報到分頁.obj場次[str活動ID] = await 呼叫平台('event.列出場次', { str活動ID: str活動ID });
    畫法會報到();
    顯示並捲到訊息(fn位置(), 組合結果訊息(obj結果), true);
  }, function (str訊息) { 顯示並捲到訊息(fn位置(), str訊息); });
}


/* ==================== 報到統計（v1.8.0，決策 BN～BQ） ==================== */

/**
 * ============================================================================
 * 函式名稱：統計活動_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：「報到統計」卡片列出的活動：對內活動、登入者可以整理資料（後端 obj可做.bool統計），
 *       已結束、取消的也列（統計最常在活動結束後看）；進行中的排前面，再依日期新到舊。
 * 參數：無
 * 傳回：{Object[]}
 * ============================================================================
 */
function 統計活動_() {
  return obj頁面狀態.arr活動.filter(function (o) {
    return o.str活動類型 === '對內' && o.obj可做 && o.obj可做.bool統計;
  }).sort(function (a, b) {
    const int停a = 是否已停止(a.str活動狀態) ? 1 : 0, int停b = 是否已停止(b.str活動狀態) ? 1 : 0;
    return (int停a - int停b) || String(b.str活動日期 || '').localeCompare(String(a.str活動日期 || ''));
  });
}


/**
 * ============================================================================
 * 函式名稱：活動時段數_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：活動的報到時段數（主控台「報到時段」以「；」分隔；空白＝不分時段＝1）。
 *       2 個以上才讓承辦人選實到算法。
 * 參數：obj活動 {Object}
 * 傳回：{number}
 * ============================================================================
 */
function 活動時段數_(obj活動) {
  const str = String(((obj活動 || {}).obj報到 || {}).str報到時段 || '').trim();
  if (str === '') return 1;
  const int數 = str.split(/[；;\n]/).filter(function (x) { return x.trim() !== ''; }).length;
  return int數 >= 2 ? int數 : 1;
}


/**
 * ============================================================================
 * 函式名稱：產生報到統計卡片HTML_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：「報到統計」卡片：每場對內活動一列（名稱、狀態、算法選擇、查看統計、寫入整理副本），
 *       查看過的統計顯示在該列下方（重畫後還原）。
 * 參數：無
 * 傳回：{string} HTML
 * ============================================================================
 */
function 產生報到統計卡片HTML_() {
  const arr = 統計活動_();
  let str = `<section class="卡片" id="卡片_報到統計">
    <h3>報到統計</h3>
    <p class="小字" style="margin-top:0">依各場次名冊與報到紀錄（刷碼、表格、補登）統計：<strong>一、場次人數</strong>、<strong>二、報名未到名單</strong>（附電話，方便關懷）、
      <strong>三、每人出席累計</strong>。已結束的活動也可以看。請假（取消參加）的人不算報名未到；取消的場次照列但不算。</p>`;
  if (arr.length === 0) {
    return str + '<p class="空白提示">沒有您可以看統計的對內活動（需要是這場活動的承辦人，或精舍管理員）。</p></section>';
  }
  str += '<ul class="卡片清單">';
  arr.forEach(function (o) {
    const str編號 = 跳脫HTML(o.str活動ID);
    const obj存 = obj報到分頁.obj統計[o.str活動ID] || {};
    const bool分時段 = 活動時段數_(o) >= 2;
    const str算法 = obj存.str算法 || (bool分時段 ? '時段' : '場次');
    const str選單 = bool分時段
      ? `<label class="小字" style="display:inline-flex;align-items:center;gap:0.25rem">實到算法
          <select class="輸入" data-統計算法="${str編號}" aria-label="實到算法" style="width:auto;min-width:0;flex:none;font-size:0.875rem;padding:0.2rem 0.4rem">
            <option value="時段" ${str算法 === '時段' ? 'selected' : ''}>時段：各時段分開算</option>
            <option value="場次" ${str算法 === '場次' ? 'selected' : ''}>場次：來過任一時段就算到</option>
          </select></label>`
      : '<span class="小字">不分時段：每個場次來了就算到</span>';
    str += `<li class="卡片" id="統計卡_${str編號}">
      <div class="活動標題列">
        <span class="活動名稱">${跳脫HTML(o.str活動名稱)}</span>
        <span class="活動代號">${str編號}</span>
        ${狀態標HTML(o.str活動狀態, obj狀態樣式[o.str活動狀態] || '')}
      </div>
      <div class="活動資訊"><span>${跳脫HTML(o.str日期顯示 || '')}</span>
        ${o.str副本網址 ? `<a href="${跳脫HTML(o.str副本網址)}" target="_blank" rel="noopener">開啟整理副本</a>` : ''}</div>
      <div class="活動操作" style="align-items:center">
        ${str選單}
        <button type="button" class="按鈕 小 主要" data-動作="查看統計" data-活動="${str編號}">查看統計</button>
        <button type="button" class="按鈕 小" data-動作="寫入統計" data-活動="${str編號}">寫入整理副本</button>
        ${obj存.obj結果 ? `<button type="button" class="按鈕 小" data-動作="關閉統計" data-活動="${str編號}">收起</button>` : ''}
      </div>
      <div id="統計結果_${str編號}">${obj存.obj結果 ? 產生統計結果HTML_(obj存.obj結果) : ''}</div>
    </li>`;
  });
  return str + '</ul></section>';
}


/**
 * ============================================================================
 * 函式名稱：產生統計結果HTML_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：把 event.讀取報到統計 的結果畫成三個表格：
 *   一、場次人數：日期｜場次｜（時段）｜報名｜報名已到｜報名未到｜請假｜未報名到場｜實到｜出席率
 *   二、報名未到名單：依場次分組，姓名｜法名｜未到｜電話｜義工組別
 *   三、每人出席累計：姓名｜法名｜報名場次｜出席場次｜（報名時段｜出席時段）｜出席率｜全勤｜未到場次
 * 參數：obj結果 {Object}
 * 傳回：{string} HTML
 * ============================================================================
 */
function 產生統計結果HTML_(obj結果) {
  const bool分時段 = !!obj結果.bool分時段;
  const o總 = obj結果.obj總計 || {};
  const fn格 = function (v, bool數) { return `<td${bool數 ? ' class="數"' : ''}>${跳脫HTML(v === undefined || v === null ? '' : String(v))}</td>`; };
  let str = `<div class="統計結果">
    <p class="小字">實到算法：<strong>${跳脫HTML(obj結果.str算法說明 || obj結果.str算法 || '')}</strong>。
      共 ${Number(o總.int場次) || 0} 個場次（有效 ${Number(o總.int有效場次) || 0}）、${Number(o總.int人數) || 0} 人、全勤 ${Number(o總.int全勤) || 0} 人。
      出席率＝報名已到 ÷（報名 − 請假）。</p>`;

  // 一、場次人數
  str += '<h4>一、場次人數</h4>';
  const arr場次 = obj結果.arr場次 || [];
  if (arr場次.length === 0) {
    str += '<p class="空白提示">還沒有場次：請先在整理副本「法會報到 → 下載場次名冊」。</p>';
  } else {
    str += `<div class="統計捲動"><table class="重複表 統計表"><thead><tr><th>日期</th><th>場次</th>${bool分時段 ? '<th>時段</th>' : ''}
      <th class="數">報名</th><th class="數">報名已到</th><th class="數">報名未到</th><th class="數">請假</th><th class="數">未報名到場</th><th class="數">實到</th><th class="數">出席率</th></tr></thead><tbody>`;
    arr場次.forEach(function (s) {
      const arr列 = s.arr列 || [];
      const str註 = [s.str場次取消, s.bool有名冊 ? '' : '沒有名冊（只有報到紀錄）'].filter(Boolean).join('；');
      arr列.forEach(function (r, i) {
        const bool合計 = r.str時段 === '場次合計';
        str += `<tr class="${s.str場次取消 ? '取消列' : ''}${bool合計 && bool分時段 ? ' 合計列' : ''}">
          ${i === 0 ? `<td rowspan="${arr列.length}">${跳脫HTML(s.str日期)}</td><td rowspan="${arr列.length}">${跳脫HTML(s.str場次)}${str註 ? `<div class="小字 統計註">${跳脫HTML(str註)}</div>` : ''}</td>` : ''}
          ${bool分時段 ? fn格(r.str時段) : ''}
          ${fn格(r.int報名, true)}${fn格(r.int報名已到, true)}${fn格(r.int報名未到, true)}${fn格(r.int請假, true)}${fn格(r.int未報名到場, true)}${fn格(r.int實到, true)}${fn格(r.str出席率, true)}
        </tr>`;
      });
    });
    str += '</tbody></table></div>';
  }

  // 二、報名未到名單（依場次分組）
  const arr未到 = obj結果.arr未到 || [];
  str += `<h4>二、報名未到名單（${arr未到.length} 筆）</h4>`;
  if (arr未到.length === 0) {
    str += '<p class="空白提示">沒有報名未到的人。</p>';
  } else {
    str += `<div class="統計捲動"><table class="重複表 統計表"><thead><tr><th>日期</th><th>姓名</th><th>法名</th><th>未到</th><th>電話</th><th>義工組別</th></tr></thead><tbody>`;
    let str上一場 = null;
    arr未到.forEach(function (o) {
      const bool新場 = o.str場次 !== str上一場;
      str上一場 = o.str場次;
      str += `<tr${bool新場 ? ' class="分組首列"' : ''}>${fn格(bool新場 ? o.str日期 || o.str場次 : '')}${fn格(o.str姓名)}${fn格(o.str法名)}${fn格(o.str未到)}${fn格(o.str電話)}${fn格(o.str義工組別)}</tr>`;
    });
    str += '</tbody></table></div>';
  }

  // 三、每人出席累計
  const arr累計 = obj結果.arr累計 || [];
  str += `<h4>三、每人出席累計（${arr累計.length} 人）</h4>`;
  if (arr累計.length === 0) {
    str += '<p class="空白提示">還沒有名冊或報到紀錄。</p>';
  } else {
    str += `<div class="統計捲動"><table class="重複表 統計表"><thead><tr><th>姓名</th><th>法名</th><th class="數">報名場次</th><th class="數">出席場次</th>
      ${bool分時段 ? '<th class="數">報名時段</th><th class="數">出席時段</th>' : ''}<th class="數">出席率</th><th>全勤</th><th>未到場次</th></tr></thead><tbody>`;
    arr累計.forEach(function (o) {
      str += `<tr>${fn格(o.str姓名)}${fn格(o.str法名)}${fn格(o.int報名場次, true)}${fn格(o.int出席場次, true)}
        ${bool分時段 ? fn格(o.int報名時段, true) + fn格(o.int出席時段, true) : ''}${fn格(o.str出席率, true)}${fn格(o.bool全勤 ? '✓' : '')}
        ${fn格(o.int請假場次 ? [o.str未到場次, `請假 ${o.int請假場次} 場`].filter(Boolean).join('；') : o.str未到場次)}</tr>`;
    });
    str += '</tbody></table></div>';
  }
  return str + '</div>';
}


/**
 * ============================================================================
 * 函式名稱：處理統計按鈕_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：報到統計卡片的按鈕：
 *   查看統計 → event.讀取報到統計（依選的算法），結果畫在該列下方
 *   寫入統計 → event.寫入報到統計：整頁重建整理副本的「報到統計」分頁
 *   關閉統計 → 收起
 * 參數：el按鈕 {HTMLButtonElement}
 * 傳回：{Promise<void>}
 * ============================================================================
 */
async function 處理統計按鈕_(el按鈕) {
  const str活動ID = el按鈕.dataset.活動;
  const fn位置 = function () { return 取得元素(`統計卡_${str活動ID}`); };
  const el選單 = document.querySelector(`select[data-統計算法="${CSS.escape(str活動ID)}"]`);
  const str算法 = el選單 ? el選單.value : '';
  const obj存 = obj報到分頁.obj統計[str活動ID] || {};
  顯示區塊訊息(fn位置(), '');

  switch (el按鈕.dataset.動作) {
    case '查看統計':
      await 執行操作(el按鈕, async function () {
        const obj結果 = await 呼叫平台('event.讀取報到統計', { str活動ID: str活動ID, str算法: str算法 });
        obj報到分頁.obj統計[str活動ID] = { str算法: obj結果.str算法, obj結果: obj結果 };
        畫法會報到();
        const el = 取得元素(`統計結果_${str活動ID}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, function (str訊息) { 顯示並捲到訊息(fn位置(), str訊息); });
      break;

    case '寫入統計':
      await 執行操作(el按鈕, async function () {
        const obj結果 = await 呼叫平台('event.寫入報到統計', { str活動ID: str活動ID, str算法: str算法 });
        obj報到分頁.obj統計[str活動ID] = Object.assign({}, obj存, { str算法: str算法 || obj存.str算法 });
        顯示並捲到訊息(fn位置(), 組合結果訊息(obj結果) + '\n請開啟整理副本，看「報到統計」分頁。', true);
      }, function (str訊息) { 顯示並捲到訊息(fn位置(), str訊息); });
      break;

    case '關閉統計':
      delete obj報到分頁.obj統計[str活動ID];
      畫法會報到();
      break;

    default:
      break;
  }
}


/**
 * ============================================================================
 * 函式名稱：綁定法會報到事件
 * 版本：v1.0.0（2026-11-07）
 * ----------------------------------------------------------------------------
 * 用途：展開「場次名冊…」時讀取場次；報到時段表單送出。按鈕由 event.js 的委派呼叫 處理報到按鈕。
 * 參數：el清單 {HTMLElement} event.js 的「區塊清單」
 * 傳回：無
 * ============================================================================
 */
function 綁定法會報到事件(el清單) {
  el清單.addEventListener('toggle', function (e) {
    const el = e.target;
    if (!el.matches || !el.matches('details[data-報到展開]')) return;
    const str活動ID = el.dataset.報到展開;
    obj報到分頁.obj展開[str活動ID] = el.open;
    if (el.open && !obj報到分頁.obj場次[str活動ID]) 載入場次區(str活動ID);
    else if (el.open) 畫場次區(str活動ID);
    if (!el.open && obj報到分頁.obj補登[str活動ID]) {
      if (obj報到分頁.obj補登[str活動ID].obj元件) obj報到分頁.obj補登[str活動ID].obj元件.停止();
      delete obj報到分頁.obj補登[str活動ID];
    }
  }, true);
  // v1.7.0：報到表範本卡片的按鈕（data-範本，不經 event.js 的 data-動作 委派）
  el清單.addEventListener('click', function (e) {
    const el = e.target.closest ? e.target.closest('button[data-範本]') : null;
    if (!el || el.disabled) return;
    e.preventDefault();
    處理範本按鈕_(el);
  });
  // 名冊其他欄輸入框按 Enter＝加入
  el清單.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === '範本其他欄') {
      e.preventDefault();
      const el = document.querySelector('button[data-範本="加入其他"]');
      if (el) 處理範本按鈕_(el);
    }
  });
  // v1.5.0：已下載場次下拉選單 → 只更新下方的按鈕區（補登表格不受影響）
  el清單.addEventListener('change', function (e) {
    const el = e.target;
    // v1.9.0：自助報到方式：已開放時直接儲存（QR Code 不變）；還沒開放時只是開放前的選擇
    if (el.matches && el.matches('select[data-自助方式]')) {
      const str編號 = el.dataset.自助方式;
      const obj活動 = 找活動(str編號);
      if (obj活動 && (obj活動.obj報到 || {}).str自助報到碼) {
        // 不傳 el 給 完成卡片操作（它會改按鈕文字，會清掉下拉選單的選項），改自己停用、完成後還原
        el.disabled = true;
        Promise.resolve(完成卡片操作(null, 'event.設定自助報到', { str活動ID: str編號, str動作: '開放', str方式: el.value },
          ['法會報到', '活動清單'], function () { return 取得元素(`報到卡_${str編號}`); }))
          .finally(function () { if (el.isConnected) el.disabled = false; });
      }
      return;
    }
    // v1.8.0：報到統計的實到算法：記下來（重畫後保留選擇）
    if (el.matches && el.matches('select[data-統計算法]')) {
      const str編號 = el.dataset.統計算法;
      obj報到分頁.obj統計[str編號] = Object.assign({}, obj報到分頁.obj統計[str編號] || {}, { str算法: el.value });
      return;
    }
    if (!el.matches || !el.matches('select[data-場次選單]')) return;
    const str活動ID = el.dataset.場次選單;
    obj報到分頁.obj選場次[str活動ID] = el.value;
    const el操作 = 取得元素(`場次操作_${str活動ID}`);
    if (el操作) el操作.innerHTML = 產生場次操作HTML_(str活動ID, el.value);
  });
  el清單.addEventListener('submit', function (e) {
    const el表單 = e.target.closest('form[data-報到表單]');
    if (!el表單) return;
    e.preventDefault();
    if (el表單.dataset.報到表單 === '時段') 處理報到時段表單(el表單);
    if (el表單.dataset.報到表單 === '用齋') 處理合併用齋表單(el表單);
    if (el表單.dataset.報到表單 === '範本') 處理活動範本表單_(el表單);      // v1.7.0
    if (el表單.dataset.報到表單 === '用齋登記表' || el表單.dataset.報到表單 === '副會長回報表') 處理用齋登記表表單(el表單);
  });
}
