// ============================================================================
// 檔案名稱：法會_報到統計.gs
// 所屬模組：法會活動（event）
// 所屬層級：模組／服務層＋控制層
// 檔案版本：v1.0.0（2026-11-29）
// 用途說明：
//   第③-4 批「報到統計」（決策 BN～BQ）：依已下載的場次名冊與報到紀錄計算
//     一、場次人數：每個場次（分時段時再分每個時段）的報名、報名已到、報名未到、請假、未報名到場、實到、出席率
//     二、報名未到名單：報名了卻沒來的人（請假的人另計，不列入），附聯絡電話、義工組別，方便關懷聯絡
//     三、每人出席累計：每個人整個活動報名幾場、出席幾場（分時段時另計時段數）、出席率、全勤、未到的場次
//   「實到」的算法由承辦人選（str算法）：
//     時段：各時段分開算（一支香三支香各算各的）；場次合計＝至少報到一個時段的人
//     場次：只看場次，來過任一時段就算這場有到
//   場次取消（決策 AU）的場次：人數表照列並註明「場次取消」，不算進報名未到名單與每人累計。
//   網頁看即時統計（event.讀取報到統計）；也可寫成整理副本的「報到統計」分頁（event.寫入報到統計、
//   副本選單 event.副本寫入報到統計）。已結束的活動也可以看（統計最常在活動結束後用）。
//   權限：承辦人（自己承辦的活動）與精舍管理員（event.整理資料）。
//   ※ 本檔頂層常數只在本檔使用（依檔名載入順序，其他檔案不可在頂層引用；函式內使用沒問題）。
//
// 相依檔案：
//   平台核心（核心_錯誤、核心_日誌、核心_工具：格式化日期）
//   法會_模組定義（檢查活動權限_、檢查是對內活動_、以活動作業鎖執行_）
//   法會_報到（計算報到狀態_、讀取報到紀錄_、取得人員鍵_、obj報到格式）
//   法會_報到表（取得名冊報到人員_、取得活動時段_、取得姓名排序器_、排序報到人員_）
//   法會_報到名冊（列出名冊分頁_、取得場次基準日_）、法會_大車匯出（擷取月日_、推算月日日期_）
//   法會_副本選單（開啟副本情境_）
// ============================================================================

const obj報到統計格式 = Object.freeze({
  str分頁: '報到統計',
  obj算法: Object.freeze({ 時段: '時段', 場次: '場次' }),
  obj算法說明: Object.freeze({ 時段: '各時段分開算', 場次: '只看場次（來過任一時段就算到）' }),
  str合計: '場次合計',
  str全部未到: '全部未到',
  str標題底色: '#F3EFE6',
  str區塊底色: '#E8EFEA',
  str取消底色: '#EEEEEE',
  // 名冊中找聯絡電話的欄名（含這些字的第一欄）
  arr電話關鍵字: Object.freeze(['手機', '電話', '聯絡'])
});


// ============================================================================
// 甲、純計算（不碰檔案）
// ============================================================================

/**
 * ============================================================================
 * 函式名稱：決定統計算法_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：整理前端送來的算法；沒傳時：分時段的活動＝時段，不分時段＝場次（兩者結果相同）。
 * 參數：any算法 {*}；int時段數 {number}
 * 傳回：{string} '時段'｜'場次'
 * 錯誤：不是這兩個值 → 參數錯誤
 * ============================================================================
 */
function 決定統計算法_(any算法, int時段數) {
  const cfg = obj報到統計格式.obj算法;
  const str = String(any算法 === undefined || any算法 === null ? '' : any算法).trim();
  if (str === '') return int時段數 >= 2 ? cfg.時段 : cfg.場次;
  if (str !== cfg.時段 && str !== cfg.場次) {
    throw new 平台錯誤(obj錯誤代碼.參數錯誤, '統計的算法請選「各時段分開算」或「只看場次」。');
  }
  return int時段數 >= 2 ? str : cfg.場次;     // 不分時段的活動只有一種算法
}


/**
 * ============================================================================
 * 函式名稱：出席率文字_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：出席率＝報名已到 ÷（報名 − 請假），四捨五入到整數百分比；分母 0 時「—」。
 * 參數：int已到 {number}；int應到 {number}
 * 傳回：{string} 例如「85%」
 * ============================================================================
 */
function 出席率文字_(int已到, int應到) {
  if (!int應到 || int應到 <= 0) return '—';
  return `${Math.round(int已到 / int應到 * 100)}%`;
}


/**
 * ============================================================================
 * 函式名稱：找出聯絡電話_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：從名冊一列（obj欄值）找聯絡電話：欄名含「手機」「電話」「聯絡」的第一個有值的欄。
 * 參數：obj欄值 {Object}
 * 傳回：{string}
 * ============================================================================
 */
function 找出聯絡電話_(obj欄值) {
  const obj = obj欄值 || {};
  const arr鍵 = obj報到統計格式.arr電話關鍵字;
  const str欄 = Object.keys(obj).filter(function (k) {
    return arr鍵.some(function (s) { return k.indexOf(s) !== -1; }) && String(obj[k] || '').trim() !== '';
  })[0];
  return str欄 ? String(obj[str欄]).trim() : '';
}


/**
 * ============================================================================
 * 函式名稱：待補姓名文字_（內部使用，純邏輯）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：報到紀錄裡沒有姓名的人（刷到學員名冊查不到的編號，決策 T）在統計中顯示的名稱。
 * 參數：str學員編號 {string}
 * 傳回：{string} 例如「（待補姓名 P9999）」；沒有編號時「（待補姓名）」
 * ============================================================================
 */
function 待補姓名文字_(str學員編號) {
  const str編號 = String(str學員編號 || '').trim();
  return str編號 ? `（待補姓名 ${str編號}）` : '（待補姓名）';
}


/**
 * ============================================================================
 * 函式名稱：計算場次統計_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：
 *   一個場次的人數統計與每個人的出席情形。
 *   名冊上的人：應到時段＝報名的時段（不分時段或報名內容對不到時段時＝全部時段）；
 *               請假（取消參加）而且一個時段都沒到的人算「請假」，不算報名未到。
 *   名冊外到場的人（現場報到）與「名冊有、但沒報這個時段」卻到了的人，算「未報名到場」。
 *   時段算法：每個時段一列，再加「場次合計」（至少到一個時段）；場次算法：只有「場次合計」一列。
 * 參數：
 *   arr名冊   {Object[]} 名冊人員（含 str鍵、arr報名序、obj欄值）
 *   int時段數 {number}
 *   arr時段名 {string[]}
 *   obj狀態   {Object}   計算報到狀態_ 的結果
 *   str算法   {string}   '時段'｜'場次'
 * 傳回：{Object} {
 *   arr列: [ { str時段, int報名, int報名已到, int報名未到, int請假, int未報名到場, int實到, str出席率 } ],
 *   arr人: [ { str鍵, str姓名, str法名, str學員編號, str電話, str義工組別, bool名冊,
 *              arr應到（時段序）, arr已到（時段序）, bool請假 } ]
 * }
 * ============================================================================
 */
function 計算場次統計_(arr名冊, int時段數, arr時段名, obj狀態, str算法) {
  const int數 = Math.max(int時段數, 1);
  const arr全部時段 = []; for (let j = 0; j < int數; j++) arr全部時段.push(j);
  const obj格 = (obj狀態 && obj狀態.obj格) || {};
  const obj請假 = (obj狀態 && obj狀態.obj取消參加) || {};
  const fn已到 = function (str鍵) {
    return Object.keys(obj格[str鍵] || {}).map(Number).filter(function (j) { return j >= 0 && j < int數; }).sort();
  };

  // ① 名冊上的人
  const obj名冊鍵 = {};
  const arr人 = (arr名冊 || []).map(function (o) {
    const str鍵 = o.str鍵 || 取得人員鍵_(o.str學員編號, o.str姓名);
    obj名冊鍵[str鍵] = true;
    const arr報 = (o.arr報名序 || []).filter(function (j) { return j >= 0 && j < int數; });
    const arr已到 = fn已到(str鍵);
    return {
      str鍵: str鍵, str姓名: o.str姓名 || '', str法名: o.str法名 || '', str學員編號: o.str學員編號 || '',
      str電話: 找出聯絡電話_(o.obj欄值), str義工組別: String((o.obj欄值 || {})['義工組別'] || '').trim(), bool名冊: true,
      arr應到: int數 < 2 || arr報.length === 0 ? arr全部時段.slice() : arr報,
      arr已到: arr已到,
      bool請假: !!obj請假[str鍵] && arr已到.length === 0
    };
  });
  // ② 名冊外到場的人
  Object.keys((obj狀態 && obj狀態.obj人員) || {}).filter(function (k) { return !obj名冊鍵[k]; }).forEach(function (k) {
    const arr已到 = fn已到(k);
    if (arr已到.length === 0) return;      // 報到後又取消的，不算
    const o = obj狀態.obj人員[k];
    arr人.push({
      str鍵: k, str姓名: o.str姓名 || '', str法名: o.str法名 || '', str學員編號: o.str學員編號 || '',
      str電話: '', str義工組別: '', bool名冊: false, arr應到: [], arr已到: arr已到, bool請假: false
    });
  });

  // ③ 人數
  const fn一列 = function (str時段, fn應到, fn到) {
    let int報名 = 0, int報名已到 = 0, int請假 = 0, int未報名到場 = 0;
    arr人.forEach(function (p) {
      const bool應 = fn應到(p);
      const bool到 = fn到(p);
      if (bool應) {
        int報名 += 1;
        if (bool到) int報名已到 += 1;
        else if (p.bool請假) int請假 += 1;
      } else if (bool到) {
        int未報名到場 += 1;
      }
    });
    const int報名未到 = int報名 - int報名已到 - int請假;
    return {
      str時段: str時段, int報名: int報名, int報名已到: int報名已到, int報名未到: int報名未到, int請假: int請假,
      int未報名到場: int未報名到場, int實到: int報名已到 + int未報名到場, str出席率: 出席率文字_(int報名已到, int報名 - int請假)
    };
  };
  const arr列 = [];
  if (str算法 === obj報到統計格式.obj算法.時段 && int數 >= 2) {
    arr全部時段.forEach(function (j) {
      arr列.push(fn一列(arr時段名[j] || `第${j + 1}時段`,
        function (p) { return p.arr應到.indexOf(j) !== -1; },
        function (p) { return p.arr已到.indexOf(j) !== -1; }));
    });
  }
  arr列.push(fn一列(obj報到統計格式.str合計,
    function (p) { return p.bool名冊; },
    function (p) { return p.arr已到.length > 0; }));
  return { arr列: arr列, arr人: arr人 };
}


/**
 * ============================================================================
 * 函式名稱：組合報到統計_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：
 *   全部場次的統計（純計算）：
 *     arr場次：每個場次的人數表（場次取消照列並註明）
 *     arr未到：報名未到名單（時段算法：漏掉任一報名時段就列出並寫出未到哪幾個時段；
 *              場次算法：一個時段都沒到才列出）；請假的人不列；取消的場次不列
 *     arr累計：每個人的出席累計（取消的場次不算）；排序：出席多的在前，再依姓名筆畫
 * 參數：
 *   arr場次資料 {Object[]} [ { str場次, str日期, dat日期, arr名冊, obj狀態 } ]（依日期排序）
 *   int時段數   {number}
 *   arr時段名   {string[]}
 *   str算法     {string}
 * 傳回：{Object} { arr場次, arr未到, arr累計, obj總計 }
 * ============================================================================
 */
function 組合報到統計_(arr場次資料, int時段數, arr時段名, str算法) {
  const cfg = obj報到統計格式;
  const bool分時段 = str算法 === cfg.obj算法.時段 && int時段數 >= 2;
  const obj排序器 = 取得姓名排序器_();
  const arr場次 = [];
  const arr未到 = [];
  const obj累計 = {};
  let int有效場次 = 0;

  (arr場次資料 || []).forEach(function (s) {
    const obj計 = 計算場次統計_(s.arr名冊, int時段數, arr時段名, s.obj狀態, str算法);
    const obj取消 = s.obj狀態 && s.obj狀態.obj場次取消 ? s.obj狀態.obj場次取消 : null;
    arr場次.push({
      str場次: s.str場次, str日期: s.str日期 || '', bool有名冊: (s.arr名冊 || []).length > 0,
      str場次取消: obj取消 ? `場次取消${obj取消.str原因 ? `：${obj取消.str原因}` : ''}` : '',
      arr列: obj計.arr列
    });
    if (obj取消) return;                     // 取消的場次不算未到、不算累計
    int有效場次 += 1;

    // 報名未到名單
    const arr本場未到 = obj計.arr人.filter(function (p) {
      if (!p.bool名冊 || p.bool請假) return false;
      if (bool分時段) return p.arr應到.some(function (j) { return p.arr已到.indexOf(j) === -1; });
      return p.arr已到.length === 0;
    }).sort(function (a, b) { return obj排序器.fn比較(a.str姓名, b.str姓名); });
    arr本場未到.forEach(function (p) {
      const arr漏 = p.arr應到.filter(function (j) { return p.arr已到.indexOf(j) === -1; });
      arr未到.push({
        str場次: s.str場次, str日期: s.str日期 || '', str姓名: p.str姓名 || 待補姓名文字_(p.str學員編號), str法名: p.str法名, str學員編號: p.str學員編號,
        str未到: !bool分時段 || p.arr已到.length === 0 ? cfg.str全部未到 : arr漏.map(function (j) { return arr時段名[j] || `第${j + 1}時段`; }).join('、'),
        str電話: p.str電話, str義工組別: p.str義工組別
      });
    });

    // 每人累計（同一人跨場次以人員鍵合併：有學員編號用編號，否則用姓名）
    obj計.arr人.forEach(function (p) {
      const o = obj累計[p.str鍵] || {
        str鍵: p.str鍵, str姓名: p.str姓名, str法名: p.str法名, str學員編號: p.str學員編號,
        int報名場次: 0, int出席場次: 0, int請假場次: 0, int報名時段: 0, int出席時段: 0, arr未到場次: []
      };
      if (p.str姓名) o.str姓名 = p.str姓名;
      if (p.str法名) o.str法名 = p.str法名;
      if (p.str學員編號) o.str學員編號 = p.str學員編號;
      const bool到 = p.arr已到.length > 0;
      if (p.bool名冊) {
        o.int報名場次 += 1;
        if (p.bool請假) o.int請假場次 += 1;
        else if (!bool到) o.arr未到場次.push(s.str日期 || s.str場次);
        if (!p.bool請假) o.int報名時段 += p.arr應到.length;
      }
      if (bool到) o.int出席場次 += 1;
      // 出席時段：報名的時段到了才算（時段算法的出席率用）；名冊外到場的另算在出席場次
      o.int出席時段 += p.bool名冊 ? p.arr應到.filter(function (j) { return p.arr已到.indexOf(j) !== -1; }).length : p.arr已到.length;
      obj累計[p.str鍵] = o;
    });
  });

  const arr累計 = Object.keys(obj累計).map(function (k) {
    const o = obj累計[k];
    const int應到場次 = o.int報名場次 - o.int請假場次;
    const int名冊出席 = Math.min(o.int出席場次, Math.max(int應到場次, 0));
    o.str出席率 = bool分時段 ? 出席率文字_(Math.min(o.int出席時段, o.int報名時段), o.int報名時段) : 出席率文字_(int名冊出席, int應到場次);
    o.bool全勤 = o.int報名場次 > 0 && o.arr未到場次.length === 0 && o.int請假場次 === 0
      && (!bool分時段 || o.int出席時段 >= o.int報名時段);
    o.str未到場次 = o.arr未到場次.join('、');
    if (!o.str姓名) o.str姓名 = 待補姓名文字_(o.str學員編號);     // 刷到查不到的編號（決策 T）
    return o;
  }).sort(function (a, b) {
    return (b.int出席場次 - a.int出席場次) || obj排序器.fn比較(a.str姓名, b.str姓名);
  });

  return {
    arr場次: arr場次, arr未到: arr未到, arr累計: arr累計,
    obj總計: { int場次: arr場次.length, int有效場次: int有效場次, int人數: arr累計.length, int全勤: arr累計.filter(function (o) { return o.bool全勤; }).length }
  };
}


/**
 * ============================================================================
 * 函式名稱：組合報到統計分頁內容_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：統計 → 「報到統計」分頁每一列的值（三個區塊上下排列）與要加粗、上底色的列。
 * 參數：obj統計 {Object} 組合報到統計_ 的結果；obj說明 {Object} { str標題, str算法, bool分時段, str產生時間 }
 * 傳回：{Object} { arr值（每列同欄數）, arr標題列（1 起算）, arr區塊列, arr取消列, int欄數 }
 * ============================================================================
 */
function 組合報到統計分頁內容_(obj統計, obj說明) {
  const cfg = obj報到統計格式;
  const bool分時段 = !!obj說明.bool分時段;
  const arr累計欄 = ['姓名', '法名', '學員編號', '報名場次', '出席場次', '請假場次']
    .concat(bool分時段 ? ['報名時段', '出席時段'] : []).concat(['出席率', '全勤', '未到場次']);
  const arr人數欄 = ['日期', '場次'].concat(bool分時段 ? ['時段'] : []).concat(['報名', '報名已到', '報名未到', '請假', '未報名到場', '實到', '出席率', '備註']);
  const arr未到欄 = ['日期', '場次', '姓名', '法名', '學員編號', '未到時段', '義工組別', '聯絡電話'];
  const int欄數 = Math.max(arr累計欄.length, arr人數欄.length, arr未到欄.length);
  const fn列 = function (arr) { const a = arr.slice(); while (a.length < int欄數) a.push(''); return a; };

  const arr值 = [];
  const arr標題列 = [];
  const arr區塊列 = [];
  const arr取消列 = [];
  arr值.push(fn列([`${obj說明.str標題} 報到統計`, '', '', `實到算法：${cfg.obj算法說明[obj說明.str算法] || obj說明.str算法}`, '', '', '', `產生時間：${obj說明.str產生時間 || ''}`]));
  arr值.push(fn列([`共 ${obj統計.obj總計.int場次} 個場次（有效 ${obj統計.obj總計.int有效場次}）、${obj統計.obj總計.int人數} 人、全勤 ${obj統計.obj總計.int全勤} 人。請假（取消參加）的人不算報名未到；出席率＝報名已到 ÷（報名 − 請假）。`]));
  arr值.push(fn列(['']));

  // 一、場次人數
  arr值.push(fn列(['一、場次人數'])); arr區塊列.push(arr值.length);
  arr值.push(fn列(arr人數欄));
  arr標題列.push(arr值.length);
  obj統計.arr場次.forEach(function (s) {
    s.arr列.forEach(function (r, i) {
      const arr = [i === 0 ? s.str日期 : '', i === 0 ? s.str場次 : ''];
      if (bool分時段) arr.push(r.str時段);
      arr.push(r.int報名, r.int報名已到, r.int報名未到, r.int請假, r.int未報名到場, r.int實到, r.str出席率,
        i === 0 ? [s.str場次取消, s.bool有名冊 ? '' : '沒有名冊（只有報到紀錄）'].filter(Boolean).join('；') : '');
      arr值.push(fn列(arr));
      if (s.str場次取消) arr取消列.push(arr值.length);
    });
  });
  arr值.push(fn列(['']));

  // 二、報名未到名單
  arr值.push(fn列([`二、報名未到名單（${obj統計.arr未到.length} 筆）`])); arr區塊列.push(arr值.length);
  arr值.push(fn列(arr未到欄)); arr標題列.push(arr值.length);
  if (obj統計.arr未到.length === 0) arr值.push(fn列(['（沒有報名未到的人）']));
  obj統計.arr未到.forEach(function (o) {
    arr值.push(fn列([o.str日期, o.str場次, o.str姓名, o.str法名, o.str學員編號, o.str未到, o.str義工組別, o.str電話]));
  });
  arr值.push(fn列(['']));

  // 三、每人出席累計
  arr值.push(fn列([`三、每人出席累計（${obj統計.arr累計.length} 人）`])); arr區塊列.push(arr值.length);
  arr值.push(fn列(arr累計欄)); arr標題列.push(arr值.length);
  obj統計.arr累計.forEach(function (o) {
    const arr = [o.str姓名, o.str法名, o.str學員編號, o.int報名場次, o.int出席場次, o.int請假場次];
    if (bool分時段) arr.push(o.int報名時段, o.int出席時段);
    arr.push(o.str出席率, o.bool全勤 ? '✓' : '', o.str未到場次);
    arr值.push(fn列(arr));
  });
  return { arr值: arr值, arr標題列: arr標題列, arr區塊列: arr區塊列, arr取消列: arr取消列, int欄數: int欄數 };
}


// ============================================================================
// 乙、讀取副本與寫入分頁
// ============================================================================

/**
 * ============================================================================
 * 函式名稱：收集報到統計資料_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：讀副本一次：每個已下載的場次名冊、報到紀錄；只有報到紀錄沒有名冊的場次（志工在沒下載名冊時報到）
 *       也列入。依場次日期排序。
 * 參數：obj副本 {Spreadsheet}；obj活動值 {Object}
 * 傳回：{Object} { arr場次資料, int時段數, arr時段名 }
 * ============================================================================
 */
function 收集報到統計資料_(obj副本, obj活動值) {
  const arr時段 = 取得活動時段_(obj活動值);
  const int時段數 = arr時段.length >= 2 ? arr時段.length : 1;
  const arr時段名 = int時段數 >= 2 ? arr時段.map(function (t) { return t.str名稱; }) : [obj報到格式.str單一時段名稱];
  const arr紀錄 = 讀取報到紀錄_(obj副本, arr時段名);
  const dat基準 = 取得場次基準日_(obj活動值);
  const fn日期 = function (str場次) {
    const arr月日 = 擷取月日_(str場次);
    return arr月日.length > 0 ? 推算月日日期_(arr月日[0], dat基準) : null;
  };

  const obj已列 = {};
  const arr場次資料 = 列出名冊分頁_(obj副本).map(function (o) {
    obj已列[o.str場次] = true;
    const arr名冊 = 取得名冊報到人員_(o.obj分頁, arr時段).arr人員.map(function (p) {
      return Object.assign({}, p, { str鍵: 取得人員鍵_(p.str學員編號, p.str姓名) });
    });
    const dat = fn日期(o.str場次);
    return { str場次: o.str場次, dat日期: dat, str日期: dat ? 格式化日期(dat, 'M/d') : '', arr名冊: arr名冊, obj狀態: 計算報到狀態_(arr紀錄, o.str場次) };
  });
  // 只有報到紀錄的場次
  arr紀錄.forEach(function (r) {
    const str場次 = String(r['場次'] === undefined ? '' : r['場次']).trim();
    if (str場次 === '' || obj已列[str場次]) return;
    obj已列[str場次] = true;
    const dat = fn日期(str場次);
    arr場次資料.push({ str場次: str場次, dat日期: dat, str日期: dat ? 格式化日期(dat, 'M/d') : str場次, arr名冊: [], obj狀態: 計算報到狀態_(arr紀錄, str場次) });
  });
  arr場次資料.sort(function (a, b) { return (a.dat日期 ? a.dat日期.getTime() : 0) - (b.dat日期 ? b.dat日期.getTime() : 0); });
  return { arr場次資料: arr場次資料, int時段數: int時段數, arr時段名: arr時段名 };
}


/**
 * ============================================================================
 * 函式名稱：計算活動報到統計_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：讀副本並組出統計（網頁與寫入分頁共用）。
 * 參數：obj副本 {Spreadsheet}；obj活動值 {Object}；any算法 {*}
 * 傳回：{Object} 組合報到統計_ 的結果，加上 str算法、bool分時段、arr時段名、str活動名稱
 * ============================================================================
 */
function 計算活動報到統計_(obj副本, obj活動值, any算法) {
  const obj資料 = 收集報到統計資料_(obj副本, obj活動值);
  const str算法 = 決定統計算法_(any算法, obj資料.int時段數);
  const obj統計 = 組合報到統計_(obj資料.arr場次資料, obj資料.int時段數, obj資料.arr時段名, str算法);
  return Object.assign(obj統計, {
    str算法: str算法, str算法說明: obj報到統計格式.obj算法說明[str算法],
    bool分時段: str算法 === obj報到統計格式.obj算法.時段 && obj資料.int時段數 >= 2,
    bool可選算法: obj資料.int時段數 >= 2,
    arr時段名: obj資料.arr時段名, str活動名稱: String(obj活動值['活動名稱']).trim()
  });
}


/**
 * ============================================================================
 * 函式名稱：寫入報到統計分頁_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：把統計寫進副本「報到統計」分頁（整頁重建）：三個區塊上下排列，區塊標題與欄名列加粗上底色，
 *       取消的場次灰底。分頁放在最後，不動到其他分頁。
 * 參數：obj副本 {Spreadsheet}；obj統計 {Object} 計算活動報到統計_ 的結果
 * 傳回：{Object} { bool成功, str訊息, str分頁名, arr明細 }
 * ============================================================================
 */
function 寫入報到統計分頁_(obj副本, obj統計) {
  const cfg = obj報到統計格式;
  const obj內容 = 組合報到統計分頁內容_(obj統計, {
    str標題: obj統計.str活動名稱, str算法: obj統計.str算法, bool分時段: obj統計.bool分時段,
    str產生時間: 格式化日期(new Date(), 'yyyy/MM/dd HH:mm')
  });
  let obj分頁 = obj副本.getSheetByName(cfg.str分頁);
  if (obj分頁) { obj分頁.clear(); } else { obj分頁 = obj副本.insertSheet(cfg.str分頁, obj副本.getSheets().length); }
  obj分頁.getRange(1, 1, obj內容.arr值.length, obj內容.int欄數).setValues(obj內容.arr值);
  obj分頁.getRange(1, 1).setFontWeight('bold').setFontSize(14);
  obj內容.arr區塊列.forEach(function (int列) {
    obj分頁.getRange(int列, 1, 1, obj內容.int欄數).setFontWeight('bold').setBackground(cfg.str區塊底色);
  });
  obj內容.arr標題列.forEach(function (int列) {
    obj分頁.getRange(int列, 1, 1, obj內容.int欄數).setFontWeight('bold').setBackground(cfg.str標題底色);
  });
  obj內容.arr取消列.forEach(function (int列) {
    obj分頁.getRange(int列, 1, 1, obj內容.int欄數).setBackground(cfg.str取消底色);
  });
  obj分頁.getRange(1, 1).setNote('依「場次名冊」與「報到紀錄」產生的統計，每次產生整頁重建。要更正請在法會活動網頁補登，再重新產生。');
  const arr明細 = [
    `實到算法：${obj統計.str算法說明}`,
    `${obj統計.obj總計.int場次} 個場次（有效 ${obj統計.obj總計.int有效場次}）、報名未到 ${obj統計.arr未到.length} 筆、${obj統計.obj總計.int人數} 人（全勤 ${obj統計.obj總計.int全勤} 人）`
  ];
  return { bool成功: true, str訊息: `已產生「${cfg.str分頁}」分頁。`, str分頁名: cfg.str分頁, arr明細: arr明細 };
}


/**
 * ============================================================================
 * 函式名稱：取得統計活動_（內部使用）
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：網頁統計動作的前置：權限 event.整理資料（承辦人限自己承辦的活動）、對內活動；
 *       不限狀態（已結束、取消的活動也可以看統計）。
 * 參數：obj工作階段 {Object}；str活動ID {string}；str作業名稱 {string}
 * 傳回：{Object} { obj主控台, obj活動值 }
 * ============================================================================
 */
function 取得統計活動_(obj工作階段, str活動ID, str作業名稱) {
  const obj主控台 = 開啟法會主控台_(obj工作階段.str精舍代號);
  const obj活動值 = 取得法會活動_(obj主控台, String(str活動ID).trim()).obj值;
  檢查活動權限_(obj工作階段, obj活動值, obj法會權限.整理資料, str作業名稱);
  檢查是對內活動_(obj活動值);
  return { obj主控台: obj主控台, obj活動值: obj活動值 };
}


// ============================================================================
// 丙、動作
// ============================================================================

/**
 * ============================================================================
 * 函式名稱：讀取報到統計
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：action「event.讀取報到統計」（網頁即時統計）。
 * 參數：obj工作階段 {Object}；obj參數 {Object} { str活動ID, str算法（選填：時段／場次） }
 * 傳回：{Object} { bool成功, arr場次, arr未到, arr累計, obj總計, str算法, str算法說明, bool分時段, bool可選算法, arr時段名, str活動名稱 }
 * ============================================================================
 */
function 讀取報到統計(obj工作階段, obj參數) {
  檢查必要參數(obj參數, ['str活動ID'], '報到統計');
  const obj = 取得統計活動_(obj工作階段, obj參數.str活動ID, '報到統計');
  return Object.assign({ bool成功: true }, 計算活動報到統計_(開啟活動副本_(obj.obj活動值), obj.obj活動值, obj參數.str算法));
}


/**
 * ============================================================================
 * 函式名稱：寫入報到統計
 * 版本：v1.0.0（2026-11-29）
 * ----------------------------------------------------------------------------
 * 用途：action「event.寫入報到統計」（網頁按「寫入整理副本」）：產生副本的「報到統計」分頁。
 * 參數：obj工作階段 {Object}；obj參數 {Object} { str活動ID, str算法 }
 * 傳回：{Object} { bool成功, str訊息, str分頁名, arr明細 }
 * ============================================================================
 */
function 寫入報到統計(obj工作階段, obj參數) {
  檢查必要參數(obj參數, ['str活動ID'], '產生報到統計');
  const obj = 取得統計活動_(obj工作階段, obj參數.str活動ID, '產生報到統計');
  const str活動ID = String(obj.obj活動值['活動ID']).trim();
  const obj結果 = 以活動作業鎖執行_(obj工作階段.str精舍代號, str活動ID, '產生報到統計', function () {
    const obj副本 = 開啟活動副本_(obj.obj活動值);
    return 寫入報到統計分頁_(obj副本, 計算活動報到統計_(obj副本, obj.obj活動值, obj參數.str算法));
  });
  寫入操作日誌(obj工作階段, '產生報到統計', `${str活動ID}：${obj結果.arr明細.join('；')}`);
  return obj結果;
}


/**
 * ============================================================================
 * 函式名稱：副本選單_寫入報到統計
 * 版本：v1.0.0（2026-11-29）　含 bool僅預覽（副本視窗決定要不要顯示算法選項）
 * ----------------------------------------------------------------------------
 * 用途：action「event.副本寫入報到統計」（整理副本選單「法會報到 → 產生報到統計」）。不限活動狀態。
 * 參數：obj工作階段（未使用）；obj參數 {Object} { str存取權杖, str副本ID, str算法, bool僅預覽 }
 *       bool僅預覽＝true：副本開視窗前問「這場活動能不能選算法」，不產生分頁
 * 傳回：{Object} 產生時 { bool成功, str訊息, str分頁名, arr明細 }
 *       僅預覽時 { bool成功, str活動名稱, bool可選算法, str預設算法, arr時段名, obj算法說明, int場次數 }
 * ============================================================================
 */
function 副本選單_寫入報到統計(obj工作階段, obj參數) {
  const obj = 開啟副本情境_(obj參數, obj法會權限.整理資料, '產生報到統計', null);
  檢查是對內活動_(obj.obj活動值);
  if (obj參數.bool僅預覽 === true) {
    // ① 預覽：只看時段設定與名冊數，不讀報到紀錄、不寫分頁
    const arr時段 = 取得活動時段_(obj.obj活動值);
    const int時段數 = arr時段.length >= 2 ? arr時段.length : 1;
    return {
      bool成功: true, str活動名稱: String(obj.obj活動值['活動名稱']).trim(),
      bool可選算法: int時段數 >= 2, str預設算法: 決定統計算法_('', int時段數),
      arr時段名: int時段數 >= 2 ? arr時段.map(function (t) { return t.str名稱; }) : [obj報到格式.str單一時段名稱],
      obj算法說明: obj報到統計格式.obj算法說明, int場次數: 列出名冊分頁_(obj.obj副本).length
    };
  }
  const str活動ID = String(obj.obj活動值['活動ID']).trim();
  const obj結果 = 以活動作業鎖執行_(obj.obj身分.str精舍代號, str活動ID, '產生報到統計', function () {
    return 寫入報到統計分頁_(obj.obj副本, 計算活動報到統計_(obj.obj副本, obj.obj活動值, obj參數.str算法));
  });
  寫入操作日誌(obj.obj身分, '產生報到統計', `${str活動ID}：${obj結果.arr明細.join('；')}`);
  return obj結果;
}
